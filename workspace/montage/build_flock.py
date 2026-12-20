"""Extract the five dry voices, original random draws and room from Crossings 04."""
import importlib.util
import inspect
import json
import sys
import struct
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "instruments/expeditions/flock"
sys.path.insert(0, str(ROOT / "crossings"))
import ensemble as e

# Offline build only. Never run the mix writer or touch the original prints.
e.folder = lambda _: None
e.add = lambda *args: None
spec = importlib.util.spec_from_file_location("sky", ROOT / "crossings/04/score.py")
sky = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sky)
sky.cast = sky.sky = None
sky.score()
sky.plumage()  # The wings consume part of the composer's original random stream.
groups = []
randoms = []
bank = []
offset = 0


def append(x):
    global offset
    entry = [offset, len(x)]
    offset += len(x)
    bank.append(np.asarray(x, "<f4"))
    return entry


def capture(fn, kind):
    def record(*args):
        args = inspect.signature(fn).bind(*args)
        args.apply_defaults()
        p = args.arguments
        t, src = p["start"], p["source"]
        ident = kind[0] + str(1 + sum(x["kind"] == kind for x in groups))
        if kind == "flight":
            d = p["d"]
            n = max(4, round(d * p["rate"]))
            # Standard draws, before scaling. Keep each row attached to its
            # own grain even when the other flights are resized or deleted.
            u, z = sky.dice.random, sky.dice.normal
            draws = [[u(), z(), z(), u(), u(), u(), u(), z(), u()] for _ in range(n)]
            fields = dict(rate=p["rate"], size=p["size"], bend=p["bend"], focus=p["focus"])
        else:
            n = len(p["notes"])
            d = p["spacing"] * (n - 1) * 1.14
            draws = sky.dice.random((n, 2))
            fields = {}
        block = np.ravel(draws).tolist()
        span = [len(randoms), len(block)]
        randoms.extend(block)
        groups.append(dict(id=ident, kind=kind, at=t, d=d, source=src, side=p["side"],
                           power=p["power"], ratios=p.get("ratios", p.get("notes")),
                           draws=span, **fields))
    return record


cores = {k: dict(root=float(f), audio=append(x)) for k, (f, x) in sky.seeds.items()}
sky.flight = capture(sky.flight, "flight")
sky.chirrup = capture(sky.chirrup, "call")
sky.murmur()
assert len(groups) == 60

# Same band-limited stereo impulse as ensemble.IR. Use the
# causal response, truncated at the original 4.8 s room length.
rng = np.random.default_rng(162)
t = np.arange(round(4.8 * e.SR)) / e.SR
hop = 2 ** (len(t) - 1).bit_length()
hz = np.fft.rfftfreq(2 * hop, 1 / e.SR)
room = []
for channel in range(2):
    ir = rng.standard_normal(len(t)) * np.exp(-t / 1.26) * e.cos((t - .092) / .065)
    ir /= np.linalg.norm(ir)
    impulse = np.fft.irfft(np.fft.rfft(ir, 2 * hop) * .7 / (1 + (hz / 4180) ** 2))
    room.append(append(impulse[:len(t)]))

(DEST / "draws.json").write_text(json.dumps(randoms,separators=(",",":"))+"\n")

# A lossless mono float WAV bank, read as native 48 kHz samples in the player.
raw = np.concatenate(bank).astype("<f4").tobytes()
header = struct.pack("<4sI4s4sIHHIIHH4sI", b"RIFF", 36+len(raw), b"WAVE", b"fmt ", 16,
                     3, 1, e.SR, 4*e.SR, 4, 32, b"data", len(raw))
(DEST / "bank.wav").write_bytes(header + raw)
(DEST / "score.json").write_text(json.dumps(dict(tonic=e.R, cores=cores, groups=groups, room=room), indent=1)+"\n")
print(len(groups), "groups,", offset, "samples")
