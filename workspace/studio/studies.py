"""Controlled studies. All public measurements come from decoded WAVs."""

import numpy as np
from .audio import check, read, write
from .core import uid, save, plan
from .tuning import hz, rank


def tone(name, f, start="0", duration="4", **kw):
    return dict(
        dict(
            id=name,
            instrument="sine@1",
            start_s=str(start),
            duration_s=str(duration),
            frequency_hz=f,
            peak_linear=0.075,
            phase_rad=0,
            fade_in_s="0.05",
            fade_out_s="0.05",
        ),
        **kw,
    )


def performance(name, duration, events, **kw):
    return dict(
        schema="performance/1", id=name, duration_s=str(duration), events=events, **kw
    )


def pair(delta):
    return performance(f"E01-d{delta}", 4, [tone("a", 220), tone("b", 220 + delta)])


def spectrum(y):
    return 2 * abs(np.fft.rfft(y)) / len(y)


def beating(x, sr, delta):
    check(x.shape == (4 * sr, 1), "wrong E01 duration or channels")
    y = x[sr // 2 : 7 * sr // 2, 0].astype(float)
    spec = spectrum(y)
    bins = np.flatnonzero(spec > 0.01)
    check(set(bins) == {660, 660 + 3 * delta}, "unexpected frequency")
    check(max(abs(spec[bins] - (0.075 if delta else 0.15))) <= 0.001, "wrong amplitude")
    power = spectrum(y * y)[1:31] / 2
    pulse = (np.argmax(power) + 1) / 3 if max(power) >= 1e-5 else 0
    check(pulse == delta, "unexpected pulse")
    return dict(
        frequencies_hz=(bins / 3).tolist(),
        amplitudes=spec[bins].tolist(),
        pulse_hz=float(pulse),
        max_non_dc_power_through_10hz=float(max(power)),
    )


HARMONIC = [[1, 1], [2, 0.48], [3, 0.32], [4, 0.18]]
GLASS = [[1, 1], [2.03, 0.48], [3.11, 0.32], [4.27, 0.18]]
RATIOS = ["1", "9/8", "3/2", "5/4", "1"]
QUESTIONS = {
    "E01": "At which offset do two pitches replace one pulse?",
    "E02": "How much sound remains after a phase reversal?",
    "E03": "Which attack suggests a bow?",
    "E04": "Does stretching upper partials move the pitch center?",
    "E05": "When does the pulse become a texture?",
    "E06": "Does the final 220 Hz still sound like a return?",
    "E07": "Does the aligned pair or the 6.6 Hz clash carry the phrase?",
}


def phrase(inst="reed@1", tritave=False):
    events = []
    for i, (onset, length, ratio, k) in enumerate(
        zip(
            [0.2, 1.8, 2.9, 5.3, 6.8],
            [1.45, 0.95, 2.25, 1.35, 2.9],
            RATIOS,
            [0, 1, 5, 3, 0],
        )
    ):
        pitch = (
            dict(base_hz=220, period=3, divisions=13, step=k)
            if tritave
            else dict(base_hz=220, ratio=ratio)
        )
        events.append(
            tone(
                f"g{i}",
                hz(pitch),
                onset,
                length,
                instrument=inst,
                pitch=pitch,
                fade_in_s="0.125",
                fade_out_s="0.26",
                bend=[[0, -22], [0.12, 0], [0.65, 3], [1, -11]],
                level=[[0, 0.72], [0.38, 1], [1, 0.62]],
            )
        )
    return performance(
        "phrase-" + inst.replace("@", "-") + ("-13" if tritave else "-ratio"),
        10,
        events,
    )


def variants(name):
    if name == "E01":
        return [pair(d) for d in (0, 1, 2, 5)]
    if name == "E02":
        return [
            performance(f"phase{i}", 4, [tone("a", 220), tone("b", 220, phase_rad=x)])
            for i, x in enumerate([0, np.pi / 2, np.pi])
        ]
    if name == "E03":
        return [
            performance(
                f"attack{ms}",
                1.2,
                [tone("a", 220, duration=1.2, fade_in_s=str(ms / 1000))],
            )
            for ms in (5, 40, 180)
        ]
    if name == "E04":
        return [
            performance(
                f"bank{i}", 4, [tone("a", 220, instrument="bank@1", partials=bank)]
            )
            for i, bank in enumerate([HARMONIC, GLASS])
        ]
    if name == "E05":
        return [
            performance(f"am{m}", 4, [tone("a", 440, depth=0.5, am_hz=m)])
            for m in (2, 8, 40)
        ]
    if name == "E06":
        return [phrase("reed@2", flag) for flag in (False, True)]
    if name == "E07":
        cases = []
        for ratio in ("203/100", "2"):
            events = []
            for i, base in enumerate([220, 264, 220]):
                for j, r in enumerate(["1", ratio]):
                    pitch = dict(base_hz=base, ratio=r)
                    events.append(
                        tone(
                            f"g{i}-{j}",
                            hz(pitch),
                            i * 2,
                            1.9,
                            instrument="bank@1",
                            pitch=pitch,
                            partials=GLASS,
                            peak_linear=0.055,
                        )
                    )
            cases.append(performance("dyad" + ratio.split("/")[0], 6, events))
        return cases
    raise ValueError("unknown study, expected E01 to E07")


def analyze(name, i, p, x, rate):
    y = x[:, 0].astype(float)
    steady = y[rate // 2 : 7 * rate // 2]
    if name == "E01":
        return beating(x, rate, (0, 1, 2, 5)[i])
    if name == "E02":
        return dict(
            steady_peak=float(abs(steady).max()),
            residual_rms=float(np.mean(steady**2) ** 0.5),
        )
    if name == "E03":
        # Hilbert envelope from the positive frequencies of the decoded signal.
        z = np.fft.fft(y)
        z[1 : len(y) // 2] *= 2
        z[len(y) // 2 + 1 :] = 0
        env = abs(np.fft.ifft(z)) / 0.075
        lo, hi = [np.flatnonzero(env >= t)[0] for t in (0.1, 0.9)]
        early = y[: rate // 20]
        power = spectrum(early * np.hanning(len(early))) ** 2
        return dict(
            rise_ms=float(1000 * (hi - lo) / rate),
            first_50ms_sum_spectral_power=float(power.sum()),
            above_1khz=float(power[51:].sum()),
        )
    if name in ("E04", "E05"):
        power = spectrum(steady * np.hanning(len(steady))) * 2
        peaks = (
            np.flatnonzero(
                (power[1:-1] > power[2:])
                & (power[1:-1] > power[:-2])
                & (power[1:-1] > 0.005)
            )
            + 1
        )
        return dict(
            peaks_hz=(peaks / 3).tolist(),
            amplitudes=power[peaks].tolist(),
            rms_matched_amplitudes=(
                power[peaks] * 0.075 / np.sqrt(np.mean(y * y))
            ).tolist(),
        )
    if name == "E06":
        f = [e["frequency_hz"] for e in p["events"]]
        return dict(
            resolved_hz=f,
            cents_from_control=[
                float(1200 * np.log2(a / b["frequency_hz"]))
                for a, b in zip(f, phrase()["events"])
            ],
            rms=float(np.mean(y * y) ** 0.5),
        )
    return dict(
        predicted_gap_hz=abs(2.03 * 220 - p["events"][1]["frequency_hz"]),
        model=rank(GLASS),
        rms=float(np.mean(y * y) ** 0.5),
    )


def study(studio, name, backend="numpy", rate=48000, seed=177, dry=False):
    cases = variants(name)
    for i, p in enumerate(cases):
        p["experiment"] = dict(
            id=name,
            question=QUESTIONS[name],
            control=cases[0]["id"],
            index=i,
            budget=len(cases),
            seed_policy="shared",
            comparison="raw and separate RMS audition",
        )
    specs = [plan(p, backend, rate, seed) for p in cases]
    if dry:
        return dict(status="planned", plans=specs)
    result = dict(
        id=uid(),
        experiment=name,
        question=QUESTIONS[name],
        takes=[],
        measurements=[],
        starts_s=[],
        seed=seed,
        rate_hz=rate,
    )
    directory = studio.root / "studies" / result["id"]
    parts = []
    cursor = 0
    for i, p in enumerate(cases):
        t = studio.run(p, backend, rate, seed)
        x = read(studio.artifact(t["id"]))[1]
        result["takes"].append(t["id"])
        result["measurements"].append(analyze(name, i, p, x, rate))
        if i:
            parts.append(np.zeros((rate, x.shape[1])))
            cursor += rate
        result["starts_s"].append(cursor / rate)
        parts.append(x)
        cursor += len(x)
    directory.mkdir(parents=True)
    write(directory / "reel.wav", np.concatenate(parts), rate, True)
    save(directory / "study.json", result)
    return dict(result, status="verified", path=str(directory))
