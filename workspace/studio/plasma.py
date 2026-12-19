"""Studio adapter for the versioned stereo Salt Embers 3 field."""

import shutil
import subprocess
from pathlib import Path
import numpy as np
from .audio import check
from .core import digest, encode, fields, number

LIMITS = {
    "pressure": 1,
    "body": 150,
    "motion": 150,
    "surface": 150,
    "space": 150,
    "odd": 100,
    "cluster": 100,
    "collapse": 100,
    "cinders": 100,
    "tunnel": 100,
}
ENGINE = Path(__file__).with_suffix(".cjs")


def describe():
    return dict(
        preset="Salt Embers 3",
        sample_rate=48000,
        layout=["L", "R"],
        control_frames=128,
        pitch_hz=[12, 96],
        speed=[1, 12],
        curve_limits={k: [0, v] for k, v in LIMITS.items()},
        units="pressure linear, other plasma curves percent, bend cents, speed multiplier",
        pan="stereo balance, 0 unchanged",
        phase_seed=177,
        edge_fade_s=1 / 9,
        tail="inside event, release pressure before the end for natural decay",
        runtime="node",
    )


def freeze(info):
    check(shutil.which("node"), "plasma@1 needs Node.js on PATH")
    info["node"] = subprocess.check_output(["node", "--version"], text=True).strip()
    for path in (Path(__file__), ENGINE):
        info["sources"][path.name] = digest(path.read_bytes())


def resolve(event, voice, rate, layout):
    from .numerical import curve

    check(rate == 48000 and layout == ["L", "R"], "plasma@1 requires 48 kHz stereo")
    check(
        not {"phase_rad", "stream", "decay_s", "am_hz", "depth"} & event.keys(),
        "unsupported plasma@1 controls",
    )
    lanes = event.get("plasma", {})
    fields(lanes, [], ["speed", *LIMITS])
    voice["plasma"] = dict(speed=number(lanes.get("speed", 2), 1, 12))
    for name, high in LIMITS.items():
        if name in lanes:
            voice["plasma"][name] = curve(lanes[name], 0, high)
    number(voice["frequency_hz"], 12, 96)
    for _, cents in voice["bend"]:
        number(voice["frequency_hz"] * 2 ** (cents / 1200), 12, 96)


def render(voice, sr):
    from .numerical import interp, rise

    n = voice["end"] - voice["start"]
    result = subprocess.run(
        ["node", str(ENGINE)],
        input=encode(dict(voice, frames=n)),
        capture_output=True,
        timeout=120,
    )
    check(result.returncode == 0, result.stderr.decode(errors="replace")[:500])
    check(len(result.stdout) == 8 * n, "incomplete plasma render")
    stereo = np.frombuffer(result.stdout, "<f4").reshape(n, 2).astype(float)
    gain = interp(voice["level"], n) * voice["peak_linear"]
    a, r = voice["attack"], voice["release"]
    if a:
        gain[:a] *= rise(np.arange(a) / a)
    if r:
        gain[-r:] *= rise(np.arange(r)[::-1] / r)
    balance = interp(voice["pan"], n)
    stereo[:, 0] *= gain * np.minimum(1, 1 - balance)
    stereo[:, 1] *= gain * np.minimum(1, 1 + balance)
    return stereo
