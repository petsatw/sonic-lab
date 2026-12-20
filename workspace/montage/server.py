"""Local, nondestructive Crossings editor. All offsets are stereo frames."""

from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import json
import math
import os
import struct
import tempfile
import wave
import sys
import re
import shutil
import time
import threading
import webbrowser
import traceback
import fcntl
import numpy as np
import uuid
import http.client
from email.message import Message
import melody
import hearing
import phrase_map
from melody_render import synth

HERE = Path(__file__).resolve().parent
HOME = Path(
    os.getenv("MONTAGE_HOME")
    or (
        HERE.parent
        if (HERE.parent / "instruments/library.cjs").exists()
        else Path.home() / "Apps/sonic-labratory/workspace"
    )
).resolve()
ROOT = HOME / "runs/montage"
BASE = HOME / "runs/crossings"
SAVE = Path(os.getenv("MONTAGE_SAVE") or ROOT / "sessions")
SR, N, SCALE = 48000, 480 * 48000, 2**23
PORT = int(os.getenv("MONTAGE_PORT", "8800"))
ADDRESS = f"127.0.0.1:{PORT}"
URL = "http://" + ADDRESS
LIMIT = 3600 * SR
lock = threading.RLock()
masters, tracks, works, notes = {}, {}, {}, {}
progress = "Reading scores"
session_file = SAVE / "montage-v1.json"
# A running pre-performance editor may still own the session lock. Its revision
# check remains authoritative until this process can acquire that lock.
owner = None
guard = None


def acquire():
    global owner, guard
    if guard is None:
        guard = (SAVE / ".server.lock").open("a")
    try:
        fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
        owner = None
    except BlockingIOError:
        if PORT not in (8800, 8801) or SAVE != ROOT / "sessions":
            raise
        # Honor the revision lock while a pre-portal instance is still running.
        for upstream in range(PORT - 1, 8798, -1):
            conn = http.client.HTTPConnection("127.0.0.1", upstream, timeout=2)
            try:
                conn.request("GET", "/montage-health")
                health = json.loads(conn.getresponse().read())
                if (
                    health.get("app") == "Crossings Montage v1"
                    and health.get("home") == str(HOME)
                    and (upstream == 8800 or not health.get("perform"))
                ):
                    owner = upstream
                    return
            except (OSError, ValueError, http.client.HTTPException):
                continue
            finally:
                conn.close()
        raise


def relay(data=None):
    conn = http.client.HTTPConnection("127.0.0.1", owner, timeout=6)
    try:
        if data is None:
            conn.request("GET", "/session")
        else:
            conn.request(
                "POST",
                "/session",
                json.dumps(data).encode(),
                {"Content-Type": "application/json"},
            )
        r = conn.getresponse()
        result = json.loads(r.read())
        if r.status == 409:
            return None
        check(r.status == 200, result.get("error", "Could not read Montage session"))
        return result if data is None else result["rev"]
    finally:
        conn.close()


def take_path(key):
    check(isinstance(key, str) and re.fullmatch("[0-9a-f]{32}", key), "Invalid take ID")
    return SAVE / "takes" / (key + ".f32")


def take_audio(key):
    path = take_path(key)
    check(path.is_file(), "Missing local take")
    return np.memmap(path, dtype="<f4", mode="r").reshape(-1, 2)


def keep_take(payload):
    check(len(payload) > 4)
    size = struct.unpack_from("<I", payload)[0]
    check(0 < size <= 4 * 1024 * 1024 and 4 + size < len(payload))
    meta = json.loads(payload[4 : 4 + size])
    count = meta["frames"]
    check(integer(count, 1, N) and len(payload) == 4 + size + 8 * count)
    check(
        (meta["piece"] in works or meta["piece"] == "take" and "melody" in meta)
        and isinstance(meta["events"], list)
        and len(meta["events"]) > 0
    )
    check(all(integer(e["frame"], 0, count - 1) for e in meta["events"]))
    samples = np.frombuffer(payload, "<f4", offset=4 + size)
    check(
        np.isfinite(samples).all() and 0 < np.abs(samples).max() < 16,
        "Empty or invalid performance",
    )
    key = uuid.uuid4().hex
    dest = take_path(key)
    dest.parent.mkdir(exist_ok=True)
    dest.with_suffix(".json").write_text(json.dumps(meta, allow_nan=False))
    with dest.open("xb") as fp:
        samples.tofile(fp)
        fp.flush()
        os.fsync(fp.fileno())
    return dict(key=key)


def publish(payload):
    """One revision check for all rendered takes and the new arrangement."""
    size = struct.unpack_from("<I", payload)[0]
    check(0 < size <= 32 * 1024**2 and 4 + size <= len(payload))
    data = json.loads(payload[4 : 4 + size])
    entry = data["studioHistory"][-1]
    project = data["projects"][entry["created"]]
    pos = 4 + size
    created = []
    with lock:
        if session()["rev"] != data["rev"]:
            return None
        check(not owner, "Restart the legacy Montage server before publishing.")
        committed = False
        try:
            for take in entry["takes"]:
                check(pos + 4 <= len(payload))
                n = struct.unpack_from("<I", payload, pos)[0]
                pos += 4
                check(pos + n <= len(payload))
                key = keep_take(payload[pos : pos + n])["key"]
                created.append(take_path(key))
                pos += n
                hits = 0
                for row in project["rows"]:
                    for clip in row["clips"]:
                        if clip.get("take") == take["key"]:
                            clip["take"] = key
                            hits += 1
                check(hits, "Unused take")
                take["key"] = key
            check(pos == len(payload))
            rev = store(data)
            committed = rev is not None
            return dict(rev=rev, takes=entry["takes"]) if committed else None
        finally:
            if not committed:
                for path in created:
                    path.unlink(missing_ok=True)
                    path.with_suffix(".json").unlink(missing_ok=True)


def check(ok, reason="Invalid edit"):
    if not ok:
        raise ValueError(reason)


def read_wave(path):
    # The preceding byte is shifted out. This works with either RIFF fmt header.
    with path.open("rb") as f:
        tag, _, kind = struct.unpack("<4sI4s", f.read(12))
        check((tag, kind) == (b"RIFF", b"WAVE"), "Expected a RIFF WAV file")
        fmt = False
        while True:
            tag, n = struct.unpack("<4sI", f.read(8))
            pos = f.tell()
            if tag == b"fmt ":
                data = f.read(min(n, 40))
                code, ch, rate, _, stride, bits = struct.unpack("<HHIIHH", data[:16])
                fmt = (code == 1 or (code == 65534 and data[24:26] == b"\x01\0")) and (
                    ch,
                    rate,
                    stride,
                    bits,
                ) == (2, SR, 6, 24)
            if tag == b"data":
                check(
                    fmt and n == N * 6,
                    "Expected 480 seconds of 48 kHz, 24-bit stereo PCM",
                )
                raw = np.memmap(path, dtype="u1", mode="r")
                return np.ndarray(
                    (N, 2), dtype="<i4", buffer=raw, offset=pos - 1, strides=(6, 3)
                )
            f.seek(pos + n + (n % 2))


def read_master(p, a, b):
    return masters[p][a:b] >> 8


def load():
    ROOT.mkdir(parents=True, exist_ok=True)
    SAVE.mkdir(exist_ok=True)
    manifest_file = BASE / "catalog.json"
    src = json.loads(manifest_file.read_text()) if manifest_file.exists() else []
    for m in src if isinstance(src, list) else src["works"]:
        p = str(m["id"]).zfill(2)
        check(re.fullmatch("[0-9]{2}", p))
        try:
            masters[p] = read_wave(BASE / p / "mix.wav")
            amp = m.get("amp", [])
            if not len(amp):
                path = BASE / p / "track.json"
                if path.exists():
                    amp = json.loads(path.read_text()).get("amp", [])
            if len(amp):
                v = np.asarray(amp, float).reshape(len(amp), -1).max(axis=1)
                v = v[np.arange(9600) * len(v) // 9600]
            else:
                v = np.concatenate(
                    [
                        np.abs(read_master(p, a, a + SR * 10))
                        .reshape(-1, 4800)
                        .max(axis=1)
                        for a in range(0, N, SR * 10)
                    ]
                )
            master = dict(
                name="Stereo master",
                master=True,
                peak=float(v.max()),
                peaks=(np.sqrt(np.maximum(v, 0) / max(float(v.max()), 1e-12)) * 255)
                .astype("u1")
                .tobytes()
                .hex(),
            )
            with lock:
                works[p] = dict(
                    id=p,
                    hash=m["hash"],
                    title=m["title"],
                    scenes=m.get("scenes", []),
                    master=master,
                    parts=[master],
                    length=N,
                    verified=False,
                )
        except Exception as e:
            notes[p] = str(e)
            print(p, "Unavailable", e, flush=True)


def manifest(p):
    folder = ROOT / p
    meta = json.loads((folder / "parts.json").read_text())
    check(meta["hash"] == works[p]["hash"], "Prepared for a different master")
    parts = list(meta["parts"])
    while parts and parts[-1]["name"].strip().lower() in (
        "full mix",
        "master",
        "mix",
        "stereo master",
    ):
        parts.pop()
    check(parts, "No instrument files")
    files = [folder / f"{i}.pcm" for i in range(len(parts))]
    check(all(x.stat().st_size == N * 8 for x in files), "Incomplete PCM")
    for part in parts:
        check(len(bytes.fromhex(part["peaks"])) == 9600, "Unexpected waveform length")
    return parts, files


def verify_parts(p):
    parts, files = manifest(p)
    maps = [np.memmap(x, dtype="<i4", mode="r", shape=(N, 2)) for x in files]
    for a in range(0, N, SR * 4):
        b = a + SR * 4
        out = np.zeros((b - a, 2), "i8")
        for samples in maps:
            out += samples[a:b]
        check(
            np.array_equal(out, read_master(p, a, b)),
            f"Instrument sum differs from master in block at {a / SR:g}s",
        )
    with lock:
        tracks[p] = maps
        works[p] = {**works[p], "parts": parts, "verified": True}
        notes.pop(p, None)
    print(p, len(parts), "tracks verified sample for sample", flush=True)


def refresh():
    global progress
    for p in sorted(works, key=lambda key: key != "07"):
        if p in tracks or p in notes or not (ROOT / p / "parts.json").is_file():
            continue
        progress = "Checking " + p
        try:
            verify_parts(p)
        except Exception as e:
            notes[p] = str(e)
            print(p, "Stereo only.", e, flush=True)


def state():
    with lock:
        return dict(
            ready=list(tracks), total=len(works), status=progress, issues=notes.copy()
        )


def listening():
    marks = []
    path = BASE / "listening.jsonl"
    if path.exists():
        for line in path.read_text().splitlines():
            try:
                m = json.loads(line)
                m["piece"] = str(m["piece"]).zfill(2)
                if m["piece"] in works and 0 <= float(m["at"]) <= 480:
                    marks.append(m)
            except (KeyError, ValueError, TypeError):
                pass
    return marks


def catalog():
    with lock:
        return dict(works=list(works.values()), marks=listening(), **state())


def integer(v, lo=0, hi=LIMIT):
    return type(v) is int and lo <= v <= hi


def level(v):
    return type(v) in (float, int) and -80 <= v <= 24


def validate(pr, require_audio=True):
    n = pr["length"]
    check(integer(n) and isinstance(pr["rows"], list) and len(pr["rows"]) <= 180)
    count = 0
    for r in pr["rows"]:
        check(level(r["gain"]) and type(r["mute"]) is bool and type(r["solo"]) is bool)
        count += len(r["clips"])
        check(count <= 6000)
        last = 0
        for c in r["clips"]:
            p, i = c["p"], c["i"]
            check((p in works or "take" in c and p == "take") and integer(i, -1, 500))
            if require_audio and i != -1 and "take" not in c:
                check(
                    i < len(tracks.get(p, [])),
                    f"Waiting for verified instruments in piece {p}. Check the preparation status.",
                )
            check(
                level(c["gain"])
                and integer(c["len"], 1, N)
                and integer(c["at"], last, n - c["len"])
            )
            if "take" in c:
                path = take_path(c["take"])
                check(
                    path.exists()
                    and integer(c["start"], 0, path.stat().st_size // 8 - c["len"]),
                    "Missing or incomplete take",
                )
            last = c["at"] + c["len"]
            check(integer(c["in"], 0, N - c["len"]) and integer(c["span"], c["len"], N))
            check(integer(c["offset"], 0, c["span"] - c["len"]))
            # A split can retain just the first part of a longer fade. Its
            # original duration still determines the slope after the other edge changes.
            check(all(integer(c[k], 0, N) for k in ("head", "tail")))
    for m in pr.get("markers", []):
        check(integer(m["at"], 0, n))


def render(pr, start, size):
    out = np.zeros((size, 2), np.float64)
    solo = any(r["solo"] for r in pr["rows"])
    for r in pr["rows"]:
        if r["mute"] or (solo and not r["solo"]):
            continue
        for c in r["clips"]:
            lo = max(start, c["at"])
            hi = min(start + size, c["at"] + c["len"])
            if hi <= lo:
                continue
            a = c["in"] + lo - c["at"]
            b = a + hi - lo
            p, i = c["p"], c["i"]
            if "take" in c:
                k = c["start"] + lo - c["at"]
                x = take_audio(c["take"])[k : k + hi - lo].astype(float) * SCALE
            else:
                x = read_master(p, a, b) if i == -1 else tracks[p][i][a:b]
            gain = 10 ** ((r["gain"] + c["gain"]) / 20)
            if c["head"] or c["tail"]:
                u = np.arange(lo, hi) - c["at"] + c["offset"]
                for d, t in ((u, c["head"]), (c["span"] - 1 - u, c["tail"])):
                    if t:
                        gain = (
                            gain
                            * (0.5 - 0.5 * np.cos(np.pi * np.minimum(1, d / t)))[
                                :, None
                            ]
                        )
            out[lo - start : hi - start] += x * gain
    return out


def packed(x):
    return (
        np.rint(x)
        .clip(-SCALE, SCALE - 1)
        .astype("<i4")
        .view("u1")
        .reshape(-1, 4)[:, :3]
        .tobytes()
    )


def session():
    if owner:
        acquire()
        if owner:
            return relay()
    return (
        json.loads(session_file.read_text())
        if session_file.exists()
        else dict(rev=0, projects={})
    )


def store(data):
    with lock:
        current = session()
        if current["rev"] != data["rev"]:
            return None
        check(isinstance(data["projects"], dict))
        for key, pr in data["projects"].items():
            check(re.fullmatch("[a-zA-Z0-9-]{8,80}", key))
            validate(pr, False)
        for key, item in data.get("passages", {}).items():
            check(
                re.fullmatch("[a-zA-Z0-9-]{8,80}", key) and key not in data["projects"]
            )
            check(integer(item["a"]) and integer(item["b"], item["a"] + 1))
            check(item["b"] - item["a"] == item["project"]["length"])
            check(isinstance(item["note"], str) and len(item["note"]) <= 2000)
            check(isinstance(item["title"], str) and 0 < len(item["title"]) <= 120)
            validate(item["project"], False)
        for key, value in data.get("favorites", {}).items():
            check(key in works and type(value) is bool)
        if owner:
            return relay(data)
        data["rev"] += 1
        tmp = session_file.with_suffix(".tmp")
        with tmp.open("w") as f:
            json.dump(data, f, separators=(",", ":"), allow_nan=False)
            f.flush()
            os.fsync(f.fileno())
        if session_file.exists():
            shutil.copy2(session_file, SAVE / "previous.json")
        tmp.replace(session_file)
        return data["rev"]


assets = {
    "/": ("index.html", "text/html"),
    "/style.css": ("style.css", "text/css"),
}
models = {
    "/model-" + k + ".mjs": HOME / "instruments" / family / "voices" / (k + ".js")
    for k, family in (("11", "tension"), ("16", "tension"), ("06", "vessels"))
}
for name in (
    "melody.mjs",
    "notes.mjs",
    "app.mjs",
    "transport.mjs",
    "edit.mjs",
    "voicing.mjs",
    "live.mjs",
    "models.mjs",
    "perform.mjs",
    "worklet.mjs",
    "patches.mjs",
):
    assets["/" + name] = (name, "text/javascript")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def headers_for(self, mime, n, code=200, peak=None):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(n))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        if peak is not None:
            self.send_header("X-Peak", str(peak))
        self.end_headers()

    def send(self, obj, code=200):
        data = json.dumps(obj, allow_nan=False).encode()
        self.headers_for("application/json", len(data), code)
        self.wfile.write(data)

    def do_GET(self):
        try:
            if (
                self.headers.get("Host") != ADDRESS
                or self.headers.get("Origin", URL) != URL
            ):
                return self.send(dict(error="Use " + URL), 403)
            if self.command == "POST" and self.path in ("/take", "/publish"):
                check(self.headers.get_content_type() == "application/octet-stream")
                n = int(self.headers["Content-Length"])
                check(4 < n <= 8 * N + 4 * 1024 * 1024 + 4)
                payload = self.rfile.read(n)
                if self.path == "/publish":
                    saved = publish(payload)
                    if saved is None:
                        return self.send(
                            dict(error="Session changed. Inspect again."), 409
                        )
                    return self.send(saved)
                return self.send(keep_take(payload))
            if self.command == "POST":
                check(self.headers.get_content_type() == "application/json")
                n = int(self.headers["Content-Length"])
                check(0 < n <= 32 * 1024**2, "Session is too large")
                return self.post(json.loads(self.rfile.read(n)))
            if self.path == "/montage-health":
                return self.send(
                    dict(
                        app="Crossings Montage v1",
                        home=str(HOME),
                        perform=True,
                        melody=True,
                        studioCommands=True,
                        partialFades=True,
                        library=owner is None,
                    )
                )
            if self.path == "/phrases":
                return self.send(
                    dict(
                        tonic=phrase_map.HOME,
                        voices=melody.VOICES,
                        notes=phrase_map.phrases(),
                    )
                )
            if self.path == "/melodies":
                return self.send(melody.inbox(SAVE))
            if self.path == "/instruments/models.mjs":
                # Standalone Montage. The portal serves the same module directly.
                import subprocess

                data = (
                    subprocess.check_output(
                        ["node", "-p", "require('./instruments/library.cjs').core"],
                        cwd=HOME,
                    )
                    + b"\nexport {voices,defaults}"
                )
                self.headers_for("text/javascript", len(data))
                return self.wfile.write(data)
            if self.path in models:
                data = (
                    "let voice;const register=v=>{voice=v};\n"
                    + models[self.path].read_text()
                    + "\nexport default voice;"
                ).encode()
                self.headers_for("text/javascript", len(data))
                return self.wfile.write(data)
            if self.path == "/status":
                return self.send(state())
            if self.path == "/marks":
                return self.send(listening())
            if self.path == "/catalog":
                return self.send(catalog())
            if self.path == "/revision":
                with lock:
                    return self.send(dict(rev=session()["rev"]))
            if self.path == "/session":
                with lock:
                    data = session()
                return self.send(data)
            if self.path not in assets:
                return self.send(dict(error="Unknown path"), 404)
            name, mime = assets[self.path]
            data = (HERE / name).read_bytes()
            self.headers_for(mime + "; charset=utf-8", len(data))
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except (ValueError, KeyError, TypeError, AttributeError, IndexError) as e:
            self.send(dict(error=str(e)), 400)
        except Exception as e:
            traceback.print_exc()
            self.send(dict(error=str(e)), 500)

    do_POST = do_GET

    def post(self, d):
        if self.path == "/validate-line":
            melody.validate(d["notes"], d["seconds"])
            return self.send(dict(ok=True))
        if self.path == "/analysis":
            start, size = d["start"], d["size"]
            check(integer(size, 4096, SR * 30), "Analyze 4096 frames to 30 seconds.")

            def audio(pr):
                validate(pr)
                check(integer(start, 0, pr["length"] - size))
                return render(pr, start, size) / SCALE

            return self.send(
                hearing.analyze(
                    audio(d["project"]), audio(d["other"]) if "other" in d else None
                )
            )
        if self.path == "/melody":
            x = synth(d)
            self.headers_for("application/octet-stream", x.nbytes)
            return self.wfile.write(x.astype("<f4", copy=False).tobytes())
        if self.path == "/melody-source":
            f = take_path(d["key"]).with_suffix(".json")
            check(f.exists(), "Missing take")
            return self.send(json.loads(f.read_text()).get("melody"))
        if self.path == "/melody-draft":
            return self.send(
                melody.deliver(
                    SAVE,
                    d["notes"],
                    d["name"],
                    d["voice"],
                    d["at"],
                    d["piece"],
                    "Montage",
                    seconds=d.get("seconds"),
                    track=d.get("trackId"),
                    patch=d.get("patch"),
                )
            )
        if self.path == "/session":
            rev = store(d)
            if rev is None:
                return self.send(
                    dict(
                        error="A different tab saved changes. Export your work before reloading."
                    ),
                    409,
                )
            return self.send(dict(rev=rev))
        check(self.path in ("/listen", "/export", "/backing"))
        pr, start, size = d["project"], d["start"], d["size"]
        validate(pr)
        check(integer(size, 1, pr["length"]) and integer(start, 0, pr["length"] - size))
        if self.path == "/backing":
            check(size <= SR * 480)
            self.headers_for("application/octet-stream", size * 8)
            for j in range(0, size, SR * 4):
                y = render(pr, start + j, min(SR * 4, size - j)) / SCALE
                self.wfile.write(y.astype("<f4").tobytes())
            return
        if self.path == "/listen":
            check(size <= SR * 4)
            y = render(pr, start, size) / SCALE
            peak = float(np.max(np.abs(y)))
            data = y.clip(-1, 1).astype("<f4").tobytes()
            self.headers_for("application/octet-stream", len(data), peak=peak)
            return self.wfile.write(data)

        def blocks():
            for a in range(start, start + size, SR * 4):
                yield render(pr, a, min(SR * 4, start + size - a))

        ratio = 1.0
        for y in blocks():
            ratio = max(ratio, float(y.max()) / (SCALE - 1), -float(y.min()) / SCALE)
        db = d.get("gainDb", 0)
        check(type(db) in (float, int) and -80 <= db <= 0)
        if ratio * 10 ** (db / 20) > 1:
            db = -math.ceil(200 * math.log10(ratio) + 1) / 10
            if d.get("reduce") is not True:
                return self.send(dict(error="Export would clip", db=db), 422)
        with tempfile.TemporaryFile() as f:
            with wave.open(f, "wb") as w:
                w.setparams((2, 3, SR, size, "NONE", ""))
                for y in blocks():
                    w.writeframesraw(packed(y * 10 ** (db / 20)))
            self.headers_for("audio/wav", f.tell())
            f.seek(0)
            shutil.copyfileobj(f, self.wfile)


def prepare():
    global progress
    while True:
        refresh()
        if len(tracks) == len(works):
            progress = "All instruments verified"
            return
        progress = "Stereo available for the rest"
        time.sleep(4)


class EngineRequest(Handler):
    """Length-delimited requests on inherited pipes. No second listening address."""

    def __init__(self, pipe, request):
        self.rfile = self.wfile = pipe
        self.path = request["path"]
        self.command = request["method"]
        self.headers = Message()
        for k, v in request["headers"].items():
            self.headers[k] = v
        self.do_GET()

    def headers_for(self, mime, n, code=200, peak=None):
        header = json.dumps([code, mime, n, peak]).encode() + b"\n"
        self.wfile.write(header)
        self.wfile.flush()


def serve_pipe(fd):
    import socket

    with socket.socket(fileno=fd) as channel, channel.makefile("rwb") as stream:
        while line := stream.readline(16384):
            EngineRequest(stream, json.loads(line))
            stream.flush()


if __name__ == "__main__":
    channels = int(os.getenv("SONIC_CHANNELS", "0"))
    load()
    acquire()
    threading.Thread(target=prepare, daemon=True).start()
    if channels:
        for fd in range(3, 3 + channels):
            threading.Thread(target=serve_pipe, args=(fd,), daemon=True).start()
        print("Montage engine ready", flush=True)
        sys.stdin.buffer.read()
    else:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
        print("Montage is running at", URL, "· Press Control C to stop", flush=True)
        if sys.platform == "darwin" and os.getenv("MONTAGE_OPEN", "1") == "1":
            threading.Timer(0.4, lambda: webbrowser.open(URL)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
