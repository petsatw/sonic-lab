"""Produce one local listening session and a machine-readable index of its takes."""

from pathlib import Path

import numpy as np

from .audio import check, read
from .core import save, uid
from .export import export
from .listen import compare
from .piece import compile_score, scale_study, score
from .studies import study


def build_session(studio):
    directory = studio.root / "sessions" / uid()
    directory.mkdir(parents=True)
    results = {}
    pairs = {}
    for n in range(1, 8):
        name = f"E{n:02}"
        results[name] = study(studio, name, "supercollider" if n == 1 else "numpy")
        ids = results[name]["takes"]
        pairs[name] = compare(studio, ids[0], ids[2] if n == 1 else ids[-1])
    scale = [studio.run(p)["id"] for p in scale_study()]
    pairs["scale"] = compare(studio, *scale)
    deliveries = {}
    endings = []
    parent = None
    mixes = []
    for variant in ("home", "open"):
        source = score(variant)
        take = studio.run(compile_score(source), parent=parent)
        parent = take["id"]
        deliveries[variant] = export(studio, parent, directory / variant)
        section = studio.run(compile_score(source, "return"), parent=parent)
        endings.append(section["id"])
        mix = read(Path(take["path"]) / "mix.wav")[1]
        excerpt = read(Path(section["path"]) / "mix.wav")[1]
        check(
            np.array_equal(mix[58 * 48000 :], excerpt), "section differs from full mix"
        )
        mixes.append(mix)
    changed = np.flatnonzero(np.any(mixes[0] != mixes[1], axis=1))
    check(changed.size and changed[0] >= 6945 * 480, "unexpected ending edit")
    pairs["endings"] = compare(studio, *endings)
    index = dict(
        studies=results,
        pairs=pairs,
        exports=deliveries,
        scale=scale,
        endings=endings,
        first_changed_frame=int(changed[0]),
        last_changed_frame=int(changed[-1]),
        seed=177,
        rate_hz=48000,
    )
    save(directory / "session.json", index)
    page = directory / "index.html"
    page.write_text(listening_page(index))
    return dict(path=str(page), manifest=str(directory / "session.json"))


def listening_page(index):
    studies = []
    for name, result in index["studies"].items():
        starts = " · ".join(f"{t:g}s" for t in result["starts_s"])
        studies.append(f"""<article><div><b>{name}</b> {result["question"]}
        <small>Reel starts at {starts}</small></div>
        <audio controls preload="none" src="../../studies/{result["id"]}/reel.wav"></audio>
        <a href="../../pairs/{index["pairs"][name]["id"]}/index.html">Blind pair</a></article>""")
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Still Water, Two Moons · Sonic Laboratory</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#102329;color:#f9f2df;font:17px/1.55 system-ui}}
main{{width:min(100% - 40px,960px);margin:7vh auto}}header,b,a{{color:#9cddcc}}
header{{font-size:.78rem;letter-spacing:.2em}}h1,h2{{font:normal 2rem Georgia;margin:1em 0 .4em}}
h1{{font-size:clamp(2.5rem,7vw,4.8rem);margin-top:.4em}}small,p{{color:#c1d1d2}}
small{{display:block}}a{{text-underline-offset:.25em}}article{{display:grid;align-items:center;
grid-template-columns:1.5fr 1fr auto;gap:20px;padding:20px 0;border-top:1px solid #36515b}}
audio{{width:100%}}.cta{{background:#9cddcc;color:#102329;text-decoration:none;
padding:12px 20px;border-radius:6px;display:inline-block;font-weight:600}}
@media(max-width:740px){{article{{grid-template-columns:1fr;gap:10px}}}}
</style></head><body><main><header>SONIC LABORATORY &nbsp; / &nbsp; 01</header>
<h1>Still Water, Two Moons</h1>
<p>Start at low volume. Listen to the two 21-second endings first. At 11.45 seconds the
last long note enters. Which ending makes the silence after it feel earned?</p>
<a class="cta" href="../../pairs/{index["pairs"]["endings"]["id"]}/index.html">Compare endings</a>
<h2>Full performances</h2>
<p>0:00 Exposed voice &nbsp; · &nbsp; 0:18 Glass &nbsp; · &nbsp; 0:40 New tuning &nbsp; · &nbsp; 0:58 Return</p>
<article><div>Home<small>79 seconds · Stereo · 48 kHz</small></div>
<audio controls preload="none" src="home/master-24.wav"></audio><a href="home/master-24.wav" download>Save WAV</a></article>
<article><div>Open<small>79 seconds · Stereo · 48 kHz</small></div>
<audio controls preload="none" src="open/master-24.wav"></audio><a href="open/master-24.wav" download>Save WAV</a></article>
<h2>Inside the sound</h2>
<p>Each reel keeps the original levels. Separate blind pairs match the average level where possible.
The phase cancellation in E02 is intentionally quiet. Keep the volume steady.</p>
{"".join(studies)}
<p><a href="../../pairs/{index["pairs"]["scale"]["id"]}/index.html">Compare the two eight-second scales</a>
&ensp; Does changing one step redirect the descent?</p>
</main><script>
const players = document.querySelectorAll('audio');
players.forEach(player => player.onplay = () => players.forEach(other => {{
if (other !== player) other.pause()
}}))
</script></body></html>"""
