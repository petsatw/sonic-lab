"""SuperCollider NRT adapter. Emit SynthDef v2 and OSC without a Qt runtime."""

import math
import os
import shutil
import subprocess
from pathlib import Path
from struct import pack
from .audio import read, check


def binary():
    path = (
        os.getenv("SCSYNTH")
        or shutil.which("scsynth")
        or "/Applications/SuperCollider.app/Contents/Resources/scsynth"
    )
    check(
        os.access(path, os.X_OK) and Path(path).is_file(),
        "install SuperCollider or set SCSYNTH to its executable",
    )
    return str(Path(path).resolve())


def version():
    return subprocess.check_output(
        [binary(), "-v"], text=True, stderr=subprocess.STDOUT, timeout=10
    ).strip()


def pstr(s):
    return bytes([len(s)]) + s.encode()


def definition(name, e):
    constants = []
    nodes = []

    def ref(v):
        if isinstance(v, tuple):
            return pack(">ii", *v)
        if v not in constants:
            constants.append(v)
        return pack(">ii", -1, constants.index(v))

    def unit(kind, *args, op=0, outputs=1):
        nodes.append(
            pstr(kind)
            + pack(">biih", 2, len(args), outputs, op)
            + b"".join(map(ref, args))
            + b"\x02" * outputs
        )
        return len(nodes) - 1, 0

    def mul(a, b):
        return unit("BinaryOpUGen", a, b, op=2)

    if e["instrument"] == "impulse@1":
        signal = unit("Impulse", 0, 0)
    else:
        signal = unit("SinOsc", e["frequency_hz"], e["phase_rad"])
        idx = unit("Phasor", 0, 1, 0, 16777216, 0)
        n = e["end"] - e["start"]
        signal = mul(signal, unit("BinaryOpUGen", idx, n, op=8))
        # cos ramp measured from first and last sample, then held.
        for end, length in enumerate([e["attack"], e["release"]]):
            if length:
                pos = unit("BinaryOpUGen", n - 1, idx, op=1) if end else idx
                angle = unit("Clip", mul(pos, math.pi / length), 0, math.pi)
                cos = unit("UnaryOpUGen", angle, op=29)
                signal = mul(signal, unit("BinaryOpUGen", 0.5, mul(cos, -0.5), op=0))
    unit("OffsetOut", 0, mul(signal, e["peak_linear"]), outputs=0)
    return (
        b"SCgf"
        + pack(">ih", 2, 1)
        + pstr(name)
        + pack(">i", len(constants))
        + b"".join(pack(">f", x) for x in constants)
        + pack(">iii", 0, 0, len(nodes))
        + b"".join(nodes)
        + b"\0\0"
    )


def string(s):
    return s.encode() + bytes(4 - len(s) % 4)


def sized(data):
    return pack(">i", len(data)) + data


def render(plan, folder):
    sr = plan["rate"]
    messages = {
        0: [],
        plan["frames"] + 64: [string("/g_freeAll") + string(",i") + pack(">i", 0)],
        plan["frames"] + 128: [string("/c_set") + string(",ii") + pack(">ii", 0, 0)],
    }
    for i, e in enumerate(plan["voices"]):
        name = f"sonic{i}"
        data = definition(name, e)
        (folder / (name + ".scsyndef")).write_bytes(data)
        messages[0].append(
            string("/d_recv") + string(",b") + sized(data) + bytes(-len(data) % 4)
        )
        messages.setdefault(e["start"], []).append(
            string("/s_new")
            + string(",siii")
            + string(name)
            + pack(">iii", 1000 + i, 1, 0)
        )
    with (folder / "score.osc").open("wb") as f:
        for frame, bundle in sorted(messages.items()):
            stamp = round((frame + 0.125) * 2**32 / sr) if frame else 0
            f.write(
                sized(b"#bundle\0" + pack(">Q", stamp) + b"".join(map(sized, bundle)))
            )
    args = [
        binary(),
        "-D",
        "0",
        "-R",
        "0",
        "-o",
        "1",
        "-i",
        "0",
        "-z",
        "64",
        "-N",
        "score.osc",
        "_",
        "server.wav",
        str(sr),
        "WAV",
        "float",
    ]
    (folder / "options.txt").write_text(repr(args))
    with (folder / "server.log").open("w") as log:
        result = subprocess.run(
            args, cwd=folder, stdout=log, stderr=subprocess.STDOUT, timeout=90
        )
    log = (folder / "server.log").read_text()
    check(
        result.returncode == 0
        and "FAILURE" not in log
        and "exception" not in log.lower(),
        f"scsynth exit {result.returncode} {log[-500:]}",
    )
    rate, raw = read(folder / "server.wav")
    n = plan["frames"]
    check(
        rate == sr
        and raw.shape[1] == 1
        and 0 <= len(raw) - n <= 192
        and not raw[n:].any(),
        "invalid server rate, duration or nonzero terminal padding",
    )
    return raw[:n], dict(padding_frames=len(raw) - n, exit_code=result.returncode)
