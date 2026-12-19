"""The score/renderer boundary and append-only local take store."""

import hashlib
import json
import math
import platform
import re
import time
import uuid
from fractions import Fraction
from pathlib import Path
import numpy as np
from .audio import check, measure, read, write


def encode(obj):
    return json.dumps(
        obj, sort_keys=True, separators=(",", ":"), allow_nan=False
    ).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def save(path, obj):
    path.write_bytes(encode(obj) + b"\n")


def load(path):
    return json.loads(path.read_bytes())


def uid():
    return uuid.uuid4().hex


def number(v, low, high):
    check(
        type(v) in (int, float) and math.isfinite(v) and low <= v <= high,
        f"expected finite number in [{low}, {high}], got {v}",
    )
    return v


def seconds(v):
    check(
        isinstance(v, str) and re.fullmatch(r"\d{1,5}(?:\.\d{1,18})?", v),
        f"expected nonnegative decimal seconds, got {v}",
    )
    return Fraction(v)


def identifier(v):
    check(isinstance(v, str) and re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", v), "invalid ID")
    return v


def fields(obj, required, optional=()):
    check(isinstance(obj, dict), "expected object")
    missing = set(required) - obj.keys()
    extra = obj.keys() - set(required) - set(optional)
    check(
        not missing and not extra,
        f"missing {sorted(missing)}, unsupported {sorted(extra)}",
    )


def describe(backend):
    check(backend in ("numpy", "supercollider"), "choose numpy or supercollider")
    server = backend == "supercollider"
    if server:
        from . import sc

    if not server:
        from . import plasma

    files = ["core.py", "audio.py", "tuning.py", "sc.py" if server else "numerical.py"]
    return dict(
        backend=backend,
        version=sc.version() if server else np.__version__,
        python=platform.python_version(),
        machine=platform.machine(),
        numpy=np.__version__,
        sources={f: digest(Path(__file__).with_name(f).read_bytes()) for f in files},
        instruments=["sine@1", "impulse@1"]
        + ([] if server else ["reed@1", "reed@2", "bank@1", "air@1", "plasma@1"]),
        instrument_details={} if server else {"plasma@1": plasma.describe()},
        layouts=[["M"]] if server else [["M"], ["L", "R"]],
        rates_hz=[48000, 96000],
        timing="nearest frame, ties even",
        precision="float32" if server else "float64",
        controls=[
            "frequency_hz",
            "phase_rad",
            "peak_linear",
            "fade_in_s",
            "fade_out_s",
        ]
        + (
            []
            if server
            else [
                "partials",
                "bend",
                "level",
                "pan",
                "am_hz",
                "depth",
                "air",
                "decay_s",
                "stream",
                "bus",
                "plasma",
            ]
        ),
        curves=None
        if server
        else dict(
            basis="normalized first to last sample",
            interpolation="linear",
            bend="cents",
            level="linear gain",
            pan="equal power -1 left to 1 right",
        ),
    )


def plan(performance, backend="numpy", rate=48000, seed=177):
    p = performance
    fields(
        p,
        ["schema", "id", "duration_s", "events"],
        ["layout", "mix", "score", "experiment"],
    )
    identifier(p["id"])
    check(p["schema"] == "performance/1", "unsupported schema")
    check(
        type(rate) is int and rate in (48000, 96000), "rate must be 48000 or 96000 Hz"
    )
    check(type(seed) is int and 0 <= seed < 2**63, "invalid seed")
    duration = seconds(p["duration_s"])
    frames = round(rate * duration)
    check(0 < frames <= rate * 180, "duration outside 1 frame to 180 s budget")
    check(isinstance(p["events"], list) and len(p["events"]) <= 512, "512 event budget")
    info = describe(backend)
    if backend == "supercollider":
        check(frames <= 2**24, "SuperCollider frame counter limit exceeded")
    if backend == "numpy":
        info["sources"]["plasma.py"] = digest(
            Path(__file__).with_name("plasma.py").read_bytes()
        )
    if "source" in p.get("score", {}):
        for name in ("piece.py", "studies.py"):
            info["sources"][name] = digest(Path(__file__).with_name(name).read_bytes())
    layout = p.get("layout", ["M"])
    check(layout in info["layouts"], "unsupported channel layout")
    voices = []
    ids = set()
    for e in p["events"]:
        fields(
            e,
            ["id", "start_s", "duration_s", "instrument", "peak_linear"],
            [
                "frequency_hz",
                "phase_rad",
                "fade_in_s",
                "fade_out_s",
                "pitch",
                "partials",
                "bend",
                "level",
                "pan",
                "am_hz",
                "depth",
                "air",
                "decay_s",
                "bus",
                "stream",
                "plasma",
            ],
        )
        name = identifier(e["id"])
        check(name not in ids, "duplicate event ID")
        ids.add(name)
        inst = e["instrument"]
        check(inst in info["instruments"], f"unsupported instrument {inst}")
        check(
            "plasma" not in e or inst == "plasma@1", "plasma controls require plasma@1"
        )
        if inst == "plasma@1" and "node" not in info:
            from .plasma import freeze

            freeze(info)
        a = seconds(e["start_s"])
        b = a + seconds(e["duration_s"])
        start, end = round(rate * a), round(rate * b)
        check(
            start < end and b <= duration,
            "event outside duration or collapsed to zero frames",
        )
        attack, release = [
            round(rate * seconds(e.get(k, "0"))) for k in ("fade_in_s", "fade_out_s")
        ]
        check(attack + release <= end - start, "fades exceed gesture")
        v = dict(
            id=name,
            instrument=inst,
            start=start,
            end=end,
            attack=attack,
            release=release,
            peak_linear=number(e["peak_linear"], 0, 1),
        )
        if inst not in ("air@1", "impulse@1"):
            v.update(
                frequency_hz=number(e.get("frequency_hz"), 0.01, rate / 2 - 0.01),
                phase_rad=number(e.get("phase_rad", 0), -math.tau, math.tau),
            )
        else:
            check(
                not {"pitch", "frequency_hz", "phase_rad"} & e.keys(),
                "unpitched instrument",
            )
        if inst == "impulse@1":
            check(not (attack or release), "impulse has no fades")
        if backend == "supercollider":
            check(
                not (
                    set(e)
                    - {
                        "id",
                        "instrument",
                        "peak_linear",
                        "start_s",
                        "duration_s",
                        "frequency_hz",
                        "phase_rad",
                        "fade_in_s",
                        "fade_out_s",
                        "pitch",
                    }
                ),
                "unsupported SuperCollider controls",
            )
        else:
            from .numerical import resolve

            resolve(e, v, rate, layout)
        from .tuning import validate

        validate(e)
        voices.append(v)
    mix = p.get("mix", {})
    if backend == "numpy":
        from .numerical import routing

        mix = routing(mix, voices, frames, rate, layout)
    else:
        check(not mix, "routing requires numpy")
    data = dict(
        schema="plan/1",
        serialization="sorted-compact-json/1",
        input_sha256=digest(encode(p)),
        engine=info,
        voices=voices,
        rate=rate,
        seed=seed,
        layout=layout,
        frames=frames,
        tail="inside duration",
        format="WAV float32",
        mix=mix,
        audio_bytes=frames * len(layout) * 4,
    )
    return dict(data, plan_id=digest(encode(data)))


def hashes(folder):
    return {f.name: digest(f.read_bytes()) for f in folder.iterdir() if f.is_file()}


class Studio:
    def __init__(self, root="runs"):
        self.root = Path(root).resolve()

    def list(self):
        return [
            p.parent.name for p in sorted((self.root / "takes").glob("*/receipt.json"))
        ]

    def inspect(self, key):
        path = self.root / "takes" / identifier(key)
        rec = load(path / "receipt.json")
        check(rec["id"] == key and rec["status"] == "verified", "bad receipt")
        for name, h in rec["files"].items():
            check(
                Path(name).name == name
                and (path / name).is_file()
                and digest((path / name).read_bytes()) == h,
                f"integrity failure {name}",
            )
        return dict(rec, path=str(path))

    def artifact(self, key, name="dry.wav"):
        rec = self.inspect(key)
        check(name in rec["files"], "unknown artifact")
        return Path(rec["path"]) / name

    def run(self, p, backend="numpy", rate=48000, seed=177, parent=None):
        spec = plan(p, backend, rate, seed)
        attempt = uid()
        path = self.root / ".pending" / attempt
        path.mkdir(parents=True)
        start = time.monotonic()
        try:
            save(path / "performance.json", p)
            save(path / "plan.json", spec)
            for f in spec["engine"]["sources"]:
                (path / f).write_bytes(Path(__file__).with_name(f).read_bytes())
            if backend == "supercollider":
                from . import sc

                x, details = sc.render(spec, path)
            else:
                from .numerical import render

                x, details = render(spec, path)
            write(path / "dry.wav", x, rate)
            actual, x = read(path / "dry.wav")
            check(
                actual == rate and x.shape == (spec["frames"], len(spec["layout"])),
                "wrong dimensions",
            )
            if (path / "mix.wav").exists():
                mix_rate, x = read(path / "mix.wav")
                check(
                    actual == mix_rate
                    and x.shape == (spec["frames"], len(spec["layout"])),
                    "bad wet mix",
                )
            metrics = measure(x)
            peak = metrics["peak_linear"]
            warnings = []
            if peak < 1e-6:
                warnings.append("near silence")
            if peak > 0.9:
                warnings.append("high peak, review before delivery")
            gain = (
                min(
                    0.075 / max(metrics["rms_linear"], 1e-12), 0.8 / max(peak, 1e-12), 8
                )
                if peak >= 1e-6
                else 1
            )
            write(path / "listen.wav", x * gain, rate, True)
            rec = dict(
                schema="take/1",
                id=attempt,
                plan_id=spec["plan_id"],
                performance=p["id"],
                parent=parent,
                status="verified",
                backend=backend,
                rate_hz=rate,
                layout=spec["layout"],
                metrics=metrics,
                warnings=warnings,
                elapsed_s=time.monotonic() - start,
                details=details,
                listen_gain=gain,
                files=hashes(path),
            )
            save(path / "receipt.json", rec)
            dest = self.root / "takes" / attempt
            dest.parent.mkdir(exist_ok=True)
            path.rename(dest)
            return dict(rec, path=str(dest))
        except BaseException as err:
            save(
                path / "error.json",
                dict(
                    status="failed", error=repr(err), elapsed_s=time.monotonic() - start
                ),
            )
            (self.root / "failed").mkdir(exist_ok=True)
            path.rename(self.root / "failed" / attempt)
            raise

    def replay(self, key, out=None):
        folder = Path(self.inspect(key)["path"])
        spec = load(folder / "plan.json")
        p = load(folder / "performance.json")
        return Studio(out or self.root).run(
            p, spec["engine"]["backend"], spec["rate"], spec["seed"], key
        )

    def observe(self, keys, note, observer="human", **context):
        for k in keys:
            self.inspect(k)
        rec = dict(
            id=uid(),
            takes=keys,
            note=note,
            observer=observer,
            context=context,
            time=time.time(),
        )
        dest = self.root / "notes"
        dest.mkdir(exist_ok=True, parents=True)
        save(dest / (rec["id"] + ".json"), rec)
        return rec
