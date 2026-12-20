"""Render one editable line with the original instruments and room of Crossings 07."""

import numpy as np
from melody import SR, VOICES, require, validate, lock
from phrase_map import HOME
import ensemble as engine


def contour(notes, length):
    # A glide joins two holds. The performer's pitch and breath ride on top of each hold.
    t = np.arange(round(length * SR)) / SR
    hz = np.zeros_like(t)
    force = np.zeros_like(t)
    base = notes[0]["at"]
    for j, n in enumerate(notes):
        a = n["at"] - base
        b = a + n["dur"]
        x = slice(round(a * SR), round(b * SR))
        u = np.clip((t[x] - a) / n["dur"], 0, 1)
        pts = n.get("curve")
        bend = 0
        amp = 1
        if pts:
            times, c, v = np.array(pts).T
            bend = np.interp(u, times, c)
            amp = np.interp(u, times, v)
        vib = (
            n.get("vibrato", 0)
            * np.sin(2 * np.pi * 5.1 * (t[x] - a))
            * engine.cos(u / 0.32)
        )
        hz[x] = n["hz"] * np.exp2((bend + vib) / 1200)
        force[x] = (
            n["force"]
            * amp
            * (1 if pts else np.interp(u, [0, 0.55, 1], [0.77, 1, 0.72]))
        )
        if j:
            left = round((notes[j - 1]["at"] - base + notes[j - 1]["dur"]) * SR)
            r = x.start
            if r > left:
                w = engine.cos((np.arange(r - left) + 1) / (r - left + 1))
                hz[left:r] = hz[left - 1] * (hz[r] / hz[left - 1]) ** w
                force[left:r] = force[left - 1] * (1 - w) + force[r] * w
    return np.clip(hz, 30, 2600), np.clip(force, 0, 1.5)


def voice_group(notes, voice):
    start = notes[0]["at"]
    end = notes[-1]["at"] + notes[-1]["dur"] - start
    pan = notes[0].get("pan", [-0.12, 0.23, -0.22][voice - 2])
    level = notes[0].get("vol", [0.105, 0.099, 0.11][voice - 2])
    pitch = []
    flow = []
    for n in notes:
        a = n["at"] - start
        d = n["dur"]
        v = n["force"]
        p = n["hz"] / HOME
        pitch.extend([(a, p), (a + d, p)])
        flow.extend([(a, v * 0.77), (a + d * 0.55, v), (a + d, 0.72 * v)])
    detailed = any(n.get("curve") or n.get("vibrato") for n in notes)
    hz, env = contour(notes, end) if detailed else (None, None)
    if voice == 2:
        return engine.pipe(
            pitch,
            flow,
            level,
            pan,
            frequencies=hz,
            pressure_curve=env,
            short_attack=True,
        )
    high = voice == 3
    result = engine.sing(
        end,
        pitch,
        pan,
        level,
        1.117 if high else 0.872,
        (0.22, 0.68, 0.06, 0.88, 0.29, 0.13)
        if high
        else (0.1, 0.34, 0.7, 0.39, 0.58, 0.05),
        min(1.8, end * 0.09),
        min(3, end * 0.17),
        frequencies=hz,
    )
    if env is None:
        env = np.interp(np.arange(len(result)) / SR, *np.array(flow).T)
    return result * env[:, None]


def synth(line):
    voice = line["voice"]
    seconds = line["seconds"]
    notes = line["notes"]
    require(voice in VOICES, "Select a melody instrument.")
    validate(notes, seconds)
    out = np.zeros((round(seconds * SR), 2), "f")
    with lock:
        rng = engine.rng
        engine.rng = np.random.default_rng(12681)
        try:
            group = []
            for i, n in enumerate(notes):
                group.append(n)
                if (
                    i + 1 < len(notes)
                    and n.get("join")
                    and notes[i + 1]["at"] - n["at"] - n["dur"] <= 3
                ):
                    continue
                engine.add(out, group[0]["at"], voice_group(group, voice))
                group = []
        finally:
            engine.rng = rng
    engine.IR(out, seconds=3, decay=0.7, delay=0.12, cutoff=2300, wet=0.42)
    out *= 1.19
    fade = min(len(out) // 2, 576)
    out[:fade] *= engine.cos(np.linspace(0, 1, fade))[:, None]
    out[-fade:] *= engine.cos(np.linspace(1, 0, fade))[:, None]
    require(np.isfinite(out).all() and abs(out).max() > 0, "This melody is silent.")
    return out
