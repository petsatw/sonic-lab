"""Offline blind pairs. A static page can download a ballot, or serve it locally."""

import json
import secrets
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from .audio import check, read, rms, write
from .core import identifier, uid, save, load, digest

PAGE = """<!doctype html>
<html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>Sonic Laboratory · Listening room</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#111c22;color:#f3eee1;font:17px/1.5 system-ui}
main{max-width:740px;margin:6vh auto;padding:24px}header{letter-spacing:.22em;font-size:12px;color:#a5dacf}
h1{font:normal clamp(32px,6vw,52px) Georgia;margin:26px 0 6px}p{color:#b6c5cc}
section{display:flex;align-items:center;gap:14px;padding:16px 0;border-top:1px solid #3a515c}
audio{width:100%}button,textarea{font:inherit;border-radius:8px;border:1px solid #55707b;padding:10px 16px;background:#23353f;color:inherit}
button{cursor:pointer}button:hover,button:focus,button[aria-pressed=true]{color:#111c22;background:#a5dacf}
textarea{width:100%;margin:10px 0 18px}footer{display:flex;gap:10px;flex-wrap:wrap}#status{display:block;margin-top:12px;color:#a5dacf}
</style><main>
<header>SONIC LABORATORY &nbsp; / &nbsp; BLIND PAIR</header>
<h1>What would you keep?</h1>
<p>Start at low volume. Switch at the same point, or replay from the beginning.</p>
<section><button onclick="play(0,0)">Replay&nbsp;A</button><audio controls preload=metadata src="A.wav"></audio></section>
<section><button onclick="play(1,0)">Replay&nbsp;B</button><audio controls preload=metadata src="B.wav"></audio></section>
<button onclick="swap()">Switch at playhead</button>
<p><label for=note>What changed, and when? Include your listening setup if useful.</label></p>
<textarea id=note rows=3 placeholder="At 0:08 …"></textarea>
<footer><button>A</button><button>B</button><button>Tie</button><button>Skip</button></footer>
<output id=status aria-live=polite></output>
</main><script>
const players=[...document.querySelectorAll('audio')], statusLine=document.querySelector('#status');
let last=0;
players.forEach((a,i)=>a.onplay=()=>{players[1-i].pause();last=i});
function play(i,t){players[1-i].pause();players[i].currentTime=t;players[i].play()}
function swap(){play(1-last,players[last].currentTime)}
document.querySelectorAll('footer button').forEach(b=>b.onclick=async()=>{
const data=JSON.stringify({comparison:'PAIR_ID',choice:b.textContent,note:document.querySelector('#note').value});
if(location.protocol==='file:'){
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
a.download='ballot-PAIR_ID.json';a.click();statusLine.textContent='Ballot downloaded. Import it with studio ballot to attach your note.';
}else{
try{const r=await fetch('/vote',{method:'POST',headers:{'Content-Type':'application/json'},body:data});
if(!r.ok)throw Error();statusLine.textContent='Saved to your local notebook.'}catch{statusLine.textContent='Could not save. Check that the local session is running.'}}
});
</script></html>"""


def compare(studio, a, b):
    pair = uid()
    order = [a, b]
    secrets.SystemRandom().shuffle(order)
    takes = [studio.inspect(k) for k in order]
    check(
        takes[0]["rate_hz"] == takes[1]["rate_hz"]
        and takes[0]["layout"] == takes[1]["layout"],
        "match rate and layout before comparing",
    )
    waves = []
    for take in takes:
        directory = Path(take["path"])
        sr, x = read(
            directory / ("mix.wav" if "mix.wav" in take["files"] else "dry.wav")
        )
        waves.append(x)
    check(waves[0].shape == waves[1].shape, "match durations before comparing")
    levels = [rms(x) for x in waves]
    active = [i for i, v in enumerate(levels) if v >= 1e-6]
    target = min(
        [0.075]
        + [
            min(8 * levels[i], 0.8 * levels[i] / float(abs(waves[i]).max()))
            for i in active
        ]
    )
    dest = studio.root / "pairs" / pair
    dest.mkdir(parents=True)
    gains = []
    files = {}
    for i, label in enumerate("AB"):
        gain = target / levels[i] if i in active else 1
        gains.append(gain)
        file = dest / (label + ".wav")
        write(file, waves[i] * gain, sr, True)
        files[file.name] = digest(file.read_bytes())
    rec = dict(
        id=pair,
        order=order,
        gains=gains,
        files=files,
        rate_hz=sr,
        warnings=[] if len(active) == 2 else ["near silence left at original gain"],
        difference_rms=rms(waves[0].astype(float) - waves[1]),
    )
    save(dest / "pair.json", rec)
    (dest / "index.html").write_text(PAGE.replace("PAIR_ID", pair))
    return dict(rec, path=str(dest / "index.html"))


def ballot(studio, data):
    folder = studio.root / "pairs" / identifier(data["comparison"])
    rec = load(folder / "pair.json")
    choice = data["choice"]
    check(
        choice in ("A", "B", "Tie", "Skip") and isinstance(data["note"], str),
        "invalid ballot",
    )
    for label in "AB":
        name = label + ".wav"
        check(
            digest((folder / name).read_bytes()) == rec["files"][name],
            "audition copy changed",
        )
    return studio.observe(
        rec["order"],
        data["note"],
        "human",
        pair=rec["id"],
        choice=choice,
        gains=rec["gains"],
        preferred=rec["order"]["AB".index(choice)] if choice in ("A", "B") else None,
    )


def serve(studio, key):
    folder = studio.root / "pairs" / identifier(key)
    check((folder / "index.html").is_file(), "unknown pair")

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path not in ("/", "/A.wav", "/B.wav"):
                return self.send_error(404)
            page = self.path == "/"
            data = (folder / ("index.html" if page else self.path[1:])).read_bytes()
            self.send_response(200)
            self.send_header(
                "Content-Type", "text/html; charset=utf-8" if page else "audio/wav"
            )
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self):
            try:
                check(
                    self.path == "/vote"
                    and self.headers.get("Content-Type") == "application/json",
                    "invalid request",
                )
                n = int(self.headers["Content-Length"])
                check(0 < n < 65536, "unexpected size")
                data = json.loads(self.rfile.read(n))
                check(data["comparison"] == key, "wrong session")
                ballot(studio, data)
            except Exception:
                return self.send_error(400)
            self.send_response(204)
            self.end_headers()

    with HTTPServer(("127.0.0.1", 0), Handler) as server:
        print(
            json.dumps(
                dict(status="listening", url=f"http://127.0.0.1:{server.server_port}/")
            ),
            flush=True,
        )
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            return dict(status="closed")
