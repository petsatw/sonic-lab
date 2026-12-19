"""One sample clock per voice. Stateless stem routing and finite echo sends."""

import numpy as np
from .audio import check, write
from .core import number, identifier, fields, digest

REEDS = {
    "reed@1": [[1, 1], [2, 0.32], [3, 0.17], [4, 0.07]],
    "reed@2": [
        [1, 0.78],
        [1.00909, 0.38],
        [1.407, 0.16],
        [2.03, 0.21],
        [3.11, 0.10],
        [4.27, 0.06],
    ],
}


def curve(points, lo, hi):
    check(
        isinstance(points, list) and 2 <= len(points) <= 2048, "expected curve points"
    )
    prev = -1
    for point in points:
        check(
            isinstance(point, list) and len(point) == 2,
            "curve expects [fraction,value]",
        )
        pos, value = point
        check(number(pos, 0, 1) > prev, "ambiguous curve ordering")
        number(value, lo, hi)
        prev = pos
    check(points[0][0] == 0 and prev == 1, "span gesture from 0 to 1")
    return points


def resolve(e, v, rate, layout):
    inst = v["instrument"]
    v["bus"] = identifier(e.get("bus", "main"))
    v["stream"] = identifier(e.get("stream", v["id"]))
    check("pan" not in e or len(layout) == 2, "pan requires stereo")
    v["pan"] = curve(e.get("pan", [[0, 0], [1, 0]]), -1, 1)
    v["level"] = curve(e.get("level", [[0, 1], [1, 1]]), 0, 2)
    v["decay_s"] = number(e["decay_s"], 0.001, 180) if "decay_s" in e else None
    check(("am_hz" in e) == ("depth" in e), "AM needs rate and depth")
    v["am_hz"] = number(e.get("am_hz", 0), 0, rate / 4)
    v["depth"] = number(e.get("depth", 0), 0, 1)
    check("air" not in e or inst in REEDS, "air mix belongs to reed revisions")
    v["air"] = number(e.get("air", 0.09 if inst in REEDS else 0), 0, 1)
    check("partials" not in e or inst == "bank@1", "use bank@1 for custom partials")
    if inst in ("impulse@1", "air@1"):
        check("bend" not in e, "cannot bend an unpitched excitation")
        if inst == "impulse@1":
            check(
                not {"am_hz", "level", "decay_s"} & e.keys(),
                "unsupported impulse controls",
            )
        return
    v["bend"] = curve(e.get("bend", [[0, 0], [1, 0]]), -4800, 4800)
    if inst == "plasma@1":
        from .plasma import resolve as resolve_plasma

        return resolve_plasma(e, v, rate, layout)
    partials = e.get("partials") if inst == "bank@1" else REEDS.get(inst, [[1, 1]])
    check(
        isinstance(partials, list) and 1 <= len(partials) <= 128,
        "need 1 to 128 partials",
    )
    fmax = v["frequency_hz"] * 2 ** (max(x[1] for x in v["bend"]) / 1200)
    for ratio, gain in partials:
        number(gain, 0, 2)
        check(
            fmax * number(ratio, 0.001, 1000) + v["am_hz"] < rate / 2,
            "partial or AM sideband at or above Nyquist",
        )
    v["partials"] = partials


def routing(mix, voices, frames, rate, layout):
    fields(mix, [], ["gains", "sends", "taps"])
    buses = sorted({v["bus"] for v in voices})
    check(len(buses) <= 12, "12 bus budget")
    gains = mix.get("gains", {})
    sends = mix.get("sends", {})
    taps = mix.get("taps", [])
    check(set(gains) <= set(buses) and set(sends) <= set(buses), "unknown bus")
    check(
        len(taps) <= 48 and bool(taps) == bool(sends),
        "sends and 1 to 48 taps must be paired",
    )
    for name in buses:
        if name in gains:
            curve(gains[name], 0, 2)
        if name in sends:
            number(sends[name], 0, 1)
    delays = []
    for delay, gain, swap in taps:
        check(
            type(swap) is bool and (not swap or len(layout) == 2),
            "swap requires stereo",
        )
        delays.append(
            [round(rate * number(delay, 1 / rate, 8)), number(gain, -1, 1), swap]
        )
    if delays:
        stop = max(v["end"] for v in voices if v["bus"] in sends)
        check(
            stop + max(t[0] for t in delays) <= frames,
            "extend duration to include effect tail",
        )
    return dict(buses=buses, gains=gains, sends=sends, taps_frames=delays)


def rise(t):
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(t, 0, 1))


def interp(points, n):
    return np.interp(np.linspace(0, 1, n), *zip(*points))


def oscillator(v, sr, seed, channels):
    n = v["end"] - v["start"]
    if v["instrument"] == "plasma@1":
        from .plasma import render as render_plasma

        return render_plasma(v, sr)
    t = np.arange(n) / sr
    inst = v["instrument"]
    y = np.zeros(n)
    if inst == "impulse@1":
        y[0] = 1
    elif inst != "air@1":
        hz = v["frequency_hz"] * np.exp2(interp(v["bend"], n) / 1200)
        # Exclusive phase integral keeps the initial phase independent of pitch.
        phase = np.r_[0, np.cumsum(hz[:-1])] * (2 * np.pi / sr)
        for ratio, gain in v["partials"]:
            y += gain * np.sin(ratio * phase + v["phase_rad"])
    if inst == "air@1" or v["air"]:
        key = int(digest(f"{seed}/{v['stream']}".encode())[:16], 16)
        rng = np.random.default_rng(key)
        window = np.hanning(13)
        noise = np.convolve(
            rng.normal(size=n + 12), window / np.linalg.norm(window), "valid"
        )
        y += noise * (1 if inst == "air@1" else v["air"])
    if v["attack"]:
        y *= rise(t * sr / v["attack"])
    if v["release"]:
        y *= rise(t[::-1] * sr / v["release"])
    if v["decay_s"]:
        y *= np.exp(-t / v["decay_s"])
    if v["depth"]:
        y *= 1 + v["depth"] * np.sin(2 * np.pi * v["am_hz"] * t)
    y *= v["peak_linear"] * interp(v["level"], n)
    if channels == 1:
        return y[:, None]
    pos = (interp(v["pan"], n) + 1) * np.pi / 4
    return y[:, None] * np.column_stack([np.cos(pos), np.sin(pos)])


def render(spec, folder):
    sr = spec["rate"]
    mix = spec["mix"]
    dry = np.zeros((spec["frames"], len(spec["layout"])))
    send = np.zeros_like(dry) if mix["sends"] else None
    for name in mix["buses"]:
        bus = np.zeros_like(dry)
        for v in spec["voices"]:
            if v["bus"] == name:
                bus[v["start"] : v["end"]] += oscillator(
                    v, sr, spec["seed"], dry.shape[1]
                )
        if name in mix["gains"]:
            bus *= interp(mix["gains"][name], len(bus))[:, None]
        if name in mix["sends"]:
            send += bus * mix["sends"][name]
        dry += bus
        write(folder / f"stem-{name}.wav", bus, sr)
    if send is not None:
        wet = np.zeros_like(dry)
        for delay, gain, swap in mix["taps_frames"]:
            source = send[:-delay]
            wet[delay:] += gain * (source[:, ::-1] if swap else source)
        write(folder / "return.wav", wet, sr)
        write(folder / "mix.wav", dry + wet, sr)
    return dry, dict(exit_code=0, latency_frames=0, buses=mix["buses"])
