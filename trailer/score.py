"""Render the music for Three Note Parade with NumPy and Node."""

import subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "workspace" / "crossings"))
import ensemble as band

S = band.SR
rng = np.random.default_rng(102)
mix = np.zeros((48 * S, 2))
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(["node", HERE / "players.mjs", tmp], check=True)
    takes = {
        p.stem: np.fromfile(p, "f").reshape(-1, 2) for p in Path(tmp).glob("*.f32")
    }


def hz(n):
    return 440 * 2 ** ((n - 69) / 12)


def put(beat, x, gain, pan=0):
    start = round((beat * 0.5 + 0.045) * S)
    x = x[: len(mix) - start]
    if x.ndim == 1:
        x = x[:, None]
    mix[start : start + len(x)] += (
        x * (gain / np.max(np.abs(x))) * np.sqrt([1 - pan, 1 + pan])
    )


def hit(b, name, gain, speed=1, length=0.65, pan=0):
    sample = takes[name]
    pos = np.arange(0, min(len(sample) - 1, length * speed * S), speed)
    i = pos.astype(int)
    a = sample[i] + (sample[i + 1] - sample[i]) * (pos - i)[:, None]
    put(b, a * band.cos((pos[-1] - pos) / (0.23 * speed * S))[:, None], gain, pan)


def sing(b, n, beats=0.7, voice=False, gain=0.21):
    length = 0.5 * beats + 0.115
    t = np.arange(int(length * S)) / S
    if voice:
        phase = (
            2
            * np.pi
            * hz(n)
            * np.cumsum(1 - 0.06 * np.exp(-t * 42) + 0.004 * np.sin(33 * t))
            / S
        )
        x = np.sin(phase) + 0.19 * np.sin(phase * 2) + 0.068 * np.sin(phase * 3)
        x *= band.cos(t / 0.049) * band.cos((length - t) / 0.14)
    else:
        # Tongue the original sustained pipe partway into its breath.
        f = hz(n) / band.R
        x = band.pipe(
            [(0, f * 0.97), (0.18, f * 0.99), (0.225, f), (length + 0.18, f * 1.003)],
            [(0, 0.81), (0.22, 0.99), (length + 0.18, 0.8)],
        )[-len(t) :]
        x *= (band.cos(t / 0.033) * band.cos((length - t) / 0.10))[:, None]
    put(b, x, gain, -0.09)


def pluck(b, n, length, gain, pan):
    t = np.arange(int(S * length)) / S
    phase = 2 * np.pi * hz(n) * (t - 0.0004 * np.exp(-36 * t))
    x = sum(
        np.sin(k * phase + 0.04 * k) * np.exp(-t * (1.1 * k + 1.8) / length) / k**1.42
        for k in range(1, 7)
    )
    put(b, x * band.cos(t / 0.004) * band.cos((length - t) / 0.07), gain, pan)


def bass(b, n, accent):
    hit(b, "tar" + str(accent), 0.165, hz(n) / 36, 0.48, 0.08)
    pluck(b, n, 0.56, 0.265, 0)
    pluck(b + 0.004, n + 12, 0.23, 0.085, -0.07)


# One whistle, then Cedar Pipe, Pearl Tide, Tar Mirror and Rime Rift.
for b, n in zip([0.5, 1.5, 2.5], [69, 73, 76]):
    sing(b, n, 0.88, True)
for i, n in enumerate([69, 73, 76]):
    pluck(5 + 0.58 * i, n, 0.69, 0.10, 0.27)

fall = [(0, 69), (0.57, 73), (1, 76), (1.58, 74), (2, 73), (2.55, 71), (3, 69)]
jump = [(0, 69), (0.57, 73), (1, 76), (2, 73), (2.57, 76), (3, 81)]
answer = [(0, 78), (0.57, 76), (1, 73), (2, 71), (2.57, 73), (3, 69)]
skip = [(0, 74), (0.55, 78), (1, 81), (1.6, 78), (2, 76), (3, 74)]
solo = [(0, 71), (0.55, 74), (1, 78), (2, 76), (2.55, 74), (3, 71), (3.55, 68)]
phrases = {
    2: [(0, 69), (1, 73), (2, 76)],
    3: answer,
    5: jump,
    7: skip,
    9: solo,
    10: fall,
    11: jump,
    12: skip,
    13: solo,
    14: jump,
    15: jump,
    16: fall,
    17: solo,
    18: jump,
    19: answer,
    20: skip,
    21: solo,
    22: [(0, 69), (1, 73), (2, 76), (2.55, 80), (3, 81)],
}
roots = [
    45,
    45,
    45,
    45,
    45,
    45,
    45,
    38,
    40,
    40,
    45,
    45,
    38,
    40,
    45,
    45,
    45,
    40,
    45,
    42,
    38,
    40,
    45,
    45,
]
for bar, phrase in phrases.items():
    for i, (offset, n) in enumerate(phrase):
        beat = 4 * bar + offset
        dur = (phrase[i + 1][0] if i < len(phrase) - 1 else 4) - offset
        sing(
            beat,
            n,
            dur * (0.84 if i == len(phrase) - 1 else 0.65),
            gain=0.20 if i % 2 else 0.235,
        )
        if bar >= 16 and (i % 2 == 0 or bar == 22):
            pluck(beat + 0.018, n - 12, 0.53, 0.11, 0.35)
        if (bar in [11, 14, 15, 18, 20, 22] and i == len(phrase) - 1) or (
            bar == 22 and i < 3
        ):
            put(beat, band.glass(hz(n) / band.R, 1, 1.36), 0.105, 0.32)

for bar in range(4, 23):
    b = 4 * bar
    root = roots[bar]
    rate = hz(root) / 110
    sparse = bar in (10, 11, 12, 13)
    if bar == 8:
        hit(b, "ice1", 0.30, 1, 1.5)
        hit(b + 1.56, "ice0", 0.22, 1.8, 0.52, -0.4)
        hit(b + 2, "ice1", 0.26, 1.5, 0.7, 0.39)
        continue
    if bar in (4, 5, 16, 18, 20, 22):
        hit(b + 0.44, "roll", 0.19 if bar == 4 else 0.112, 1.25, 1.34, -0.3)
    for j in range(4):
        if bar == 22 and j >= 3:
            break
        if j % 2 == 0:
            hit(b + j, "felt" if j == 0 else "rubber", 0.155, 1.25 * rate, 0.48)
            if bar >= 6:
                bass(b + j, root + (7 if j else 0), int(j == 0))
        else:
            hit(b + j, "wood", 0.115 if sparse else 0.173, 1.25 * rate, 0.34, 0.27)
            if bar >= 9 and not sparse:
                hit(b + j, "ice" + str(j // 2), 0.135, 2.35, 0.265, -0.31)
            if bar >= 7:
                for k, step in enumerate([0, 3 if root == 42 else 4, 7]):
                    pluck(b + j + 0.018 * k, root + 24 + step, 0.29, 0.049, 0.49)
        if bar >= 16 or bar in (4, 6, 9):
            hit(b + j + 0.57, "steel", 0.058, 2.5, 0.19, (-1) ** j * 0.46)
    if bar in (6, 9, 17, 19, 21):
        bass(b + 3.54, roots[bar + 1] - 1, 0)
    if bar >= 18 and bar != 22:
        for off, step in [(0, 7), (0.58, 9), (1, 12), (2, 16), (3, 12), (3.6, 7)]:
            pluck(b + off, root + 12 + step, 0.39, 0.094, -0.48)
bass(91, 45, 1)
hit(91, "steel", 0.16, 1.25, 1.94)
hit(91, "roll", 0.093, 1.55, 1.2, 0.42)
for i, n in enumerate([69, 73, 76, 81]):
    put(91 + i * 0.135, band.glass(hz(n) / band.R, 1, 1.88), 0.113, 0.24)
pluck(94, 81, 0.39, 0.085, 0.08)
room = mix.copy()
for i, dt in enumerate([0.041, 0.079, 0.125, 0.173, 0.243, 0.327, 0.419, 0.651]):
    delay = round(S * dt)
    room[delay:] += mix[:-delay, :: -1 if i % 2 else 1] * (0.105 * 0.79**i)
room[-S:] *= band.cos(np.arange(S)[::-1] / S)[:, None]
out = 0.86 * np.tanh(1.85 * room)
with wave.open(sys.argv[1], "wb") as f:
    f.setparams((2, 2, S, 0, "NONE", "NONE"))
    f.writeframes((out * 32767).astype("<i2").tobytes())
