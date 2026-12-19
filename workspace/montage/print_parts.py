"""Reprint each score with isolated sends. Keep the published masters read only."""

import sys
import json
import subprocess as sp
import tempfile
from pathlib import Path
import numpy as np
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
SCORES = ROOT / "crossings"
BASE = ROOT / "runs" / "crossings"
OUT = ROOT / "runs" / "montage"
EXTRAS = {
    "01": "Calabash|Seed rattles|Water",
    "02": "Bowed sheet|Ice cracks",
    "03": "Reed organ",
    "04": "Flock|Wing hinge|Bass membrane",
    "05": "Felt piano|Music box",
    "06": "Fiddle|Understrings",
    "07": "Tape returns|Oxide Atlas|Wax Archive",
    "08": "Night Loom|North Harp|Night Pass",
    "09": "Bronze bells|Pipe organ",
    "10": "Thumb keys|Gut strings|Bass string|Pressure drum|Shells|Wood|Suspended dance",
    "11": "Swifts|Brass|Bellows organ|Sirens|Traffic|Breath|Clock|Glass|Mechanisms",
    "12": "Piano|Slide guitar|Rotary organ|Calliope|Brass bells|Morse key|Radio|Dial collage",
}


def names(p):
    return [
        "Periapsis",
        "Silk Moth",
        "Cedar pipe",
        "Upper voice",
        "Lower voice",
    ] + EXTRAS[p].split("|")


def role(p, caller):
    fn = caller.f_code.co_name
    params = caller.f_locals
    if fn in ("put", "place", "space"):
        caller = caller.f_back
        fn = caller.f_code.co_name
        params = caller.f_locals
    if fn in ("pipe", "cedar"):
        return 2
    if p == "01":
        if fn == "human":
            return 3 if params["high"] else 4
        return dict(moth=1, beat=5, sift=6, wake=7)[fn]
    if p == "02":
        if fn == "sing":
            return 3 if params["which"] == "high" else 4
        return dict(bow=5, fissure=6)[fn]
    if p == "03":
        if fn == "say":
            return 3 if params["high"] else 4
        return dict(lay=5, wing=1, fabric=0)[fn]
    if p == "04":
        if fn == "say":
            return dict(p=2, u=3, b=4)[params["kind"]]
        return dict(thread=1, flight=5, chirrup=5, wing=6, vane=7)[fn]
    if p == "05":
        if fn == "line":
            return dict(p=2, h=3, l=4)[params["who"]]
        if fn == "keypress":
            return 6 if params["mini"] else 5
        return dict(bridge=1)[fn]
    if p == "06":
        if fn == "sing":
            return 3 if params["upper"] else 4
        return dict(bow=5, score=6)[fn]
    if p == "07":
        if fn == "phrase":
            return dict(p=2, h=3, l=4)[params["part"]]
        if fn == "roll":
            return 6 if params["id"] == "16" else 7
        return dict(moth=1, copy=5)[fn]
    if p == "08":
        assert fn == "voice"
        return 3 if params["upper"] else 4
    if p == "09":
        if fn == "phrase":
            return dict(cedar=2, high=3, low=4)[params["voice"]]
        return dict(bell=5, organ=6)[fn]
    if p == "10":
        if fn == "say":
            return dict(pipe=2, upper=3, lower=4)[params["part"]]
        return dict(
            key=5, pluck=6, bass=7, hand=8, shell=9, tap=10, sleeve=11, phantom=5
        )[fn]
    if p == "11":
        if fn == "respire":
            return 3 if params["up"] else 4
        if fn == "wind":
            return dict(reed=7, horn=6, siren=8)[params["kind"]]
        return dict(
            bird=5,
            rotor=8,
            transit=9,
            breathe=10,
            one_second=11,
            clink=12,
            pull=13,
            rattle=13,
        )[fn]
    if fn in ("cuts", "chirrup", "choir", "drift"):
        return -1
    if fn == "cantor":
        return 3 if params["high"] else 4
    if fn == "organ":
        return 8 if params["reed"] else 7
    return dict(
        beacon=2,
        piano=5,
        slide=6,
        wheel=8,
        bell=9,
        code=10,
        airwaves=11,
        knob=11,
        search=11,
    )[fn]


def run(p, k):
    directory = OUT / p
    directory.mkdir(exist_ok=True, parents=True)
    src = SCORES / p / "score.py"
    sys.path[:0] = [str(SCORES), str(src.parent)]
    import ensemble as e

    source = src.read_text()

    def change(old, new):
        nonlocal source
        if source.count(old) != 1:
            raise ValueError((old, source.count(old)))
        source = source.replace(old, new)

    add = e.add

    def route(bus, *args, **kwargs):
        idx = role(p, sys._getframe(1))
        if (
            k < 0
            or idx in (-1, k)
            or (p == "07" and k == 5 and idx in (2, 3, 4))
            or (
                p == "10"
                and k == 11
                and 5 <= idx <= 10
                and sys._getframe(1).f_code.co_name != "phantom"
            )
        ):
            add(bus, *args, **kwargs)

    e.add = route
    ir = e.IR

    def skip_empty(bus, *args, **kwargs):
        if not np.any(bus):
            return bus
        return ir(bus, *args, **kwargs)

    e.IR = skip_empty
    silent = np.broadcast_to(np.zeros((1, 2), "f"), (e.N, 2))

    def bed(n):
        if k < 0 or k == int(n == "silk") or (p == "01" and n == "silk"):
            return np.memmap(BASE / (n + ".raw"), "<f4", mode="r", shape=silent.shape)
        return silent

    e.bed = bed
    if p == "07" and k == 5:
        change("e.IR(scraps,", "deck[:]=0\ne.IR(scraps,")
    if p == "10" and k == 11:
        change("    save()", "    mix[:]=0\n    save()")
    if p in ("06", "08"):
        # JS performances are printed once with the complete original seed order.
        change(
            'subprocess.run(["node", '
            + ("source" if p == "06" else 'Path(__file__).with_name("lights.mjs")')
            + "], check=True)",
            "pass",
        )
        if p == "08":
            change(
                "        audio = np.memmap(",
                """        if stem not in ('near','hills') and selected not in (-1,dict(orbit=0,silk=1,loom=5,harp=6,**{'pass':7})[stem]):continue
        audio = np.memmap(""",
            )
        elif k not in [-1, 1]:
            change('silk = read("silk.f32")', "silk = silent")
    # Fix nonlinear shared gain at the original signal, preserving the contribution
    # of each player to the existing mix. Freeze the time alignments as well.
    seq = {}

    def freeze(key, x):
        i = seq.get(key, 0)
        seq[key] = i + 1
        target = directory / f"{key}-{i}.npy"
        if k < 0:
            np.save(target, x)
        return np.load(target, mmap_mode="r")

    def saturate(z):
        return z * freeze(
            "gain", np.divide(np.tanh(z), z, out=np.ones_like(z), where=z != 0)
        )

    if p == "10":
        change("np.tanh(y*.96)", "saturate(y*.96)")
    if p == "11":
        change("np.tanh(mix*(1.18/.77))", "saturate(mix*(1.18/.77))")
    if p == "12":
        change("np.tanh(mono*drive*7.1)", "saturate(mono*drive*7.1)")
        change("np.tanh(x*1.47)", "saturate(x*1.47)")
        change(
            "        dest[first:first+2*hop]+=",
            '        k0=int(freeze("offset",k0))\n        dest[first:first+2*hop]+=',
        )
        change(
            "        fn(dst)",
            """        if fn==crossing:
            if selected<0:
                before=dst[:327*SR].copy()
                fn(dst)
                freeze("collage",dst[:327*SR]-before)
            elif selected==12:dst[:327*SR]+=freeze("collage",None)
        else:fn(dst)""",
        )

    def capture(_, mix):
        dest = directory / ("full.f32" if k < 0 else f"{k}.f32")
        tmp = dest.with_suffix(".part")
        assert mix.shape == silent.shape and np.isfinite(mix).all()
        mix.tofile(tmp)
        tmp.replace(dest)

    e.print_mix = capture
    e.info = lambda *args: None
    with tempfile.TemporaryDirectory(dir=directory) as work:
        work = Path(work)
        for name in (
            "orbit.raw",
            "silk.raw",
            "loom.raw",
            "pass.raw",
            "harp.raw",
            "silk.f32",
        ):
            if (directory / name).exists():
                (work / name).symlink_to(directory / name)
        e.folder = lambda _: work
        env = dict(
            __name__="__main__",
            __file__=str(src),
            selected=k,
            silent=silent,
            saturate=saturate,
            freeze=freeze,
        )
        exec(compile(source, str(src), "exec"), env)


def prepare(p):
    folder = OUT / p
    folder.mkdir(exist_ok=True, parents=True)
    if p in ("06", "08"):
        script = SCORES / p / ("silk.mjs" if p == "06" else "lights.mjs")
        # Run in an isolated output directory. Resolve the original JS model URLs.
        code = (
            script.read_text()
            .replace("new URL('.',import.meta.url)", json.dumps(str(script.parent)))
            .replace(
                "fileURLToPath(" + json.dumps(str(script.parent)) + ")",
                json.dumps(str(script.parent)),
            )
        )
        code = code.replace(f"../../runs/crossings/{p}/", str(folder) + "/")
        assert str(folder) in code
        sp.run(["node", "--input-type=module", "-"], input=code.encode(), check=True)

    def job(k):
        log = folder / (str(k) + ".log")
        with log.open("w") as f:
            rc = sp.call([sys.executable, __file__, p, str(k)], stdout=f, stderr=f)
        if rc:
            raise RuntimeError(log.read_text()[-1200:])
        print(p, k, flush=True)

    job(-1)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(job, range(len(names(p)))))


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[2].lstrip("-").isdigit():
        run(sys.argv[1], int(sys.argv[2]))
    else:
        for p in sys.argv[1:]:
            try:
                prepare(p)
            except Exception as err:
                print("ERROR", p, err, flush=True)
