"""The Other Side of the Ice. Render from workspace with .venv/bin/python crossings/02/score.py."""

from pathlib import Path
import sys

import numpy as np

import ice

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ensemble as e

SR, R = e.SR, e.R
out = e.folder(__file__)
dry = e.bus(out, "shore")
far = e.bus(out, "cliff")
rng = np.random.default_rng(22140)
e.rng = np.random.default_rng(2697)

# neutral third, harmonic seventh, 11th harmonic and inflected second
M, S, X, n = 11 / 9, 7 / 4, 11 / 8, 2 ** (110 / 1200)
f, v, d, b, h = 4 / 3, 3 / 2, 9 / 8, 8 / 9, 5 / 4


def space(at, x, distance):
    # The farther the source, the longer the first rays take to get here.
    e.add(dry, at, x, 1 - 0.852 * distance)
    e.add(far, at + 0.018 + 0.23 * distance, x, distance)
    for dt, gain in [(0.219, 0.22), (0.621, 0.16), (1.42, 0.11)]:
        e.add(dry, at + dt * distance + 0.013, x[:, ::-1], distance**1.4 * gain)


def path(start, moves, duration):
    keys = [(0, start)]
    for onset, end, note in moves:
        assert keys[-1][0] < onset < end < duration
        keys.extend([(onset, keys[-1][1]), (end, note)])
    return keys + [(duration, keys[-1][1])]


def sing(which, at, duration, gain, pan, distance, start, *moves, vowels=(0.1, 0.67, 0.16), env=None):
    attack, fade = env or (min(duration * 0.24, 1.5), min(duration * 0.32, 2.3))
    x = e.sing(duration, path(start, moves, duration), pan, gain, 1.09 if which == "high" else 0.884, vowels, attack, fade)
    if 342 <= at < 370:
        # A hand over the mouth. The voiced part withdraws behind the aspirate.
        w = np.hanning(49)
        for ch in range(2):
            body = np.convolve(x[:, ch], w / w.sum(), "same")
            x[:, ch] += (x[:, ch] - body) * (1.28 if at < 349 else 0.66)
    space(at, x, distance)


def high(*args, **kwargs):
    sing("high", *args, **kwargs)


def low(*args, **kwargs):
    sing("low", *args, **kwargs)


def pipe(at, duration, gain, pan, distance, start, *moves, pressure=(0.61, 0.85, 0.53)):
    flow = list(zip(np.linspace(0, duration, len(pressure) + 2), (0, *pressure, 0)))
    x = e.pipe(path(start, moves, duration), flow, gain, pan)
    space(at, x, distance)


def bow(at, length, pitch, gain, pan, distance, force, *contour):
    x = ice.sheet(rng, length, R * pitch, contour, pan, force)
    space(at, x * gain, distance)


def fissure(at, count, extent, gain, left, right, distance=0.12, scale=1):
    times = np.sort(rng.uniform(0, 1, count) ** 1.8)
    for i, u in enumerate(times):
        p = left * (1 - u) + right * u
        x = ice.crack(rng, rng.uniform(0.009, 0.053) * scale, rng.uniform(1230, 4980), p)
        space(at + extent * u, x * gain * rng.uniform(0.25, 0.86), distance)
        if i % 2 == 0:
            for dt in rng.uniform(0.012, 0.175, 3):
                space(at + extent * u + dt, x[::2] * gain * rng.uniform(0.06, 0.21), distance)


# Far side. Baritone sings a bare fifth then leaves the projected note missing.
# The plate bends down 110 cents before the singer dares it.
bow(5, 25, 1 / 4, 0.094, 0.06, 0.72, 0.47, (0, -54), (5, 0), (9, 110), (15, 110), (19, 0))
low(16, 13, 0.137, -0.43, 0.96, 0.5, (5.3, 6.64, 0.75), (9, 9.98, f / 2), vowels=(0.05, 0.16, 0.68, 0.16), env=(3, 3.5))
fissure(31.22, 3, 1.8, 0.19, 0.65, -0.3, 0.84, 2)
low(37.5, 10.8, 0.113, -0.28, 0.8, 0.75, (2.3, 2.83, b), (6.6, 7.93, 0.75), vowels=(0.24, 0.72, 0.68, 0.28))
bow(49, 23, 3 / 8, 0.078, -0.13, 0.51, 0.61, (0, -160), (7, 0), (10, 0), (15, -205), (20, -203))
low(57, 14, 0.14, 0.32, 0.91, 1, (3.1, 4.3, b), (7.2, 7.86, 0.75), (10, 11, n / 2), vowels=(0.05, 0.55, 0.36, 0.13, 0.06))
low(77.1, 8.7, 0.082, 0.12, 0.52, n / 2, (3.8, 5.26, 0.5), env=(1.7, 3.1))
fissure(84.6, 6, 3.7, 0.10, -0.77, 0.78, 0.6)
fissure(89.05, 3, 0.63, 0.14, 0.24, -0.12, 0.07)

# At the ear. The singer initially answers every breath, then holds through
# two whole utterances. The pipe squeezes around either side of the third.
pipe(91, 4.8, 0.102, -0.51, 0.08, f, (1, 1.19, h), (1.66, 1.89, f), (2.04, 2.38, v), (3.52, 3.67, d))
high(94.37, 2.92, 0.09, 0.43, 0.18, M, (1.34, 1.75, 1), vowels=(0.13, 0.48, 0.07))
pipe(98.94, 2.81, 0.086, -0.5, 0.04, 1, (0.95, 1.14, n), (1.43, 1.64, 1), pressure=(0.52, 0.76, 0.39, 0.61))
high(101.8, 5.3, 0.105, 0.36, 0.23, v, (1.31, 1.65, S), (3.38, 3.91, v), vowels=(0.22, 0.75, 0.21))
pipe(105.13, 3.1, 0.083, -0.39, 0.055, h, (1.9, 2.26, d), pressure=(0.32, 0.81, 0.8))
fissure(109.1, 8, 2.5, 0.125, 0.2, -0.61)
high(111.15, 10.54, 0.102, 0.29, 0.32, f, (6.9, 7.22, M), (7.75, 8.56, d), vowels=(0.1, 0.59, 0.88, 0.37, 0.01))
pipe(112.12, 2.34, 0.079, -0.47, 0.04, d, (0.8, 1.25, 1))
pipe(
    116.1,
    4.63,
    0.093,
    -0.45,
    0.1,
    b,
    (0.62, 1, d),
    (1.45, 1.74, M),
    (2.43, 2.59, d),
    (2.89, 3.19, 1),
    pressure=(0.63, 0.78, 0.38, 0.68, 0.45),
)
pipe(
    124.23,
    7.41,
    0.113,
    -0.26,
    0.19,
    M,
    (2.73, 2.89, f),
    (3.3, 3.53, M),
    (4.08, 4.26, 1),
    (5.63, 6.18, b),
    pressure=(0.44, 0.8, 0.88, 0.59, 0.35, 0.69, 0.62),
)
high(128.15, 3.23, 0.076, 0.53, 0.22, 2, (1.22, 1.78, S))
high(133.1, 2.53, 0.09, 0.51, 0.26, v, (1.26, 1.48, X))
high(136.42, 5.4, 0.108, 0.4, 0.48, v, (1.77, 2.14, M), (2.63, 3.08, d), (3.21, 3.6, 1))
pipe(
    139.76,
    8.3,
    0.093,
    -0.38,
    0.64,
    M,
    (1, 1.4, v),
    (3.88, 4.53, S),
    (5.19, 5.93, 2),
    pressure=(0.41, 0.64, 0.47, 0.71, 0.78, 0.21),
)
bow(145, 21, 1 / 3, 0.071, -0.18, 0.4, 0.37, (0, 260), (4, 105), (11, 0), (18, -79))
fissure(150.29, 5, 3.5, 0.132, -0.81, 0.24, 0.51, 1.5)

# Two singers close an octave into a unison. On emerging, they briefly
# exchange registers. The second attempt opens into a wide 7:4 instead.
high(
    154, 16, 0.101, -0.38, 0.61, 2, (4.65, 5.38, S), (8.7, 9.51, v), (11.82, 12.41, f), vowels=(0, 0.65, 0.28, 0.42, 0.24)
)
low(
    158.3,
    14.6,
    0.115,
    0.49,
    0.47,
    1,
    (3.3, 4.18, b),
    (6.34, 6.85, 1),
    (8.31, 9.15, d),
    vowels=(0.18, 0.37, 0.75, 0.65, 0.24),
)
high(170.13, 9, 0.104, -0.29, 0.33, M, (2.94, 3.68, d), (4.46, 5.39, 1), vowels=(0.05, 0.39, 0.61, 0.07))
low(173.03, 11, 0.097, 0.35, 0.25, d, (2, 2.36, M), (5.49, 6.25, h), (8, 8.69, f))
high(181.03, 7.56, 0.092, -0.33, 0.31, 1, (2.87, 3.34, d), (4, 4.45, f), (4.86, 5.42, v))
low(
    186,
    15,
    0.119,
    0.31,
    0.45,
    b,
    (4, 4.32, 0.75),
    (5.74, 6.45, b),
    (9.27, 10.35, 1),
    vowels=(0.03, 0.83, 0.51, 0.07),
    env=(1.6, 3),
)
high(
    190,
    14.9,
    0.118,
    -0.31,
    0.57,
    f,
    (3.84, 4.39, v),
    (6.4, 7.2, S),
    (10.26, 11.91, 2),
    vowels=(0.18, 0.73, 0.89, 0.47, 0.1),
    env=(2, 3.5),
)
fissure(203.4, 7, 2.7, 0.166, 0.71, -0.15, 0.73, 2.2)

# A single pipe loses a breath on each turn. The high notes stay airborne
# between successive breaths while the low ones come close enough to touch.
pipe(
    208,
    13,
    0.124,
    0.43,
    0.85,
    v,
    (2.3, 3.54, d),
    (4.9, 5.56, 1),
    (7.73, 8.02, M),
    (9.38, 10.13, S),
    pressure=(0.69, 0.86, 0.67, 0.33, 0.61, 0.84, 0.61),
)
pipe(
    222.7,
    8.61,
    0.109,
    0.18,
    0.53,
    X,
    (2.74, 3.33, M),
    (4.2, 4.44, d),
    (4.92, 5.3, 1),
    (6.08, 6.52, 0.75),
    pressure=(0.75, 0.58, 0.84, 0.63, 0.73),
)
pipe(
    232,
    5.13,
    0.103,
    -0.17,
    0.34,
    0.75,
    (0.88, 1.16, 1),
    (1.41, 1.69, d),
    (1.97, 2.19, M),
    (2.38, 2.66, X),
    (2.76, 3.01, M),
    (3.31, 3.72, d),
)
pipe(238, 3.2, 0.098, -0.29, 0.21, M, (0.72, 0.93, X), (1.18, 1.37, v), (1.52, 1.84, S))
pipe(241.67, 2.11, 0.112, -0.34, 0.12, v, (0.74, 1.16, X))
pipe(244.15, 1.54, 0.09, -0.39, 0.055, M)
pipe(246.09, 1.06, 0.1, -0.44, 0.03, d)
pipe(247.78, 0.96, 0.073, -0.48, 0.025, n)
fissure(248.63, 16, 4.15, 0.15, -0.51, 0.91, 0.23, 0.76)
fissure(254, 6, 2, 0.157, 0.27, -0.49, 0.48, 1.4)

# The plate turns. Low voice insists on a rising outline while the other two
# pull the 11th harmonic in opposite directions. Pressure overtakes the room.
bow(248, 30, 0.25, 0.107, -0.27, 0.49, 0.81, (0, -150), (7, 90), (12, 0), (22, 0), (27, 110))
low(256, 13, 0.134, -0.44, 0.57, 0.5, (4, 4.67, 0.75), (7.88, 8.41, b), (9.47, 10.01, 1), vowels=(0.13, 0.57, 0.88, 0.31))
high(262, 15.57, 0.118, 0.29, 0.69, 2, (4.21, 5.36, S), (7.02, 7.59, v), (9.93, 10.77, X), (12.11, 12.73, M))
pipe(
    269,
    10.51,
    0.116,
    0.51,
    0.33,
    1,
    (1.72, 2.4, d),
    (3.83, 4.08, M),
    (5.45, 5.73, X),
    (7.57, 7.94, v),
    pressure=(0.54, 0.75, 0.58, 0.69, 0.61, 0.8),
)
low(273.5, 10.24, 0.126, -0.48, 0.36, 0.75, (2, 2.39, S / 2), (4.46, 5.19, 1), (6.65, 7.13, d))
bow(275, 17, 3 / 8, 0.095, 0.21, 0.38, 0.86, (0, 0), (4, 0), (7, -75), (8, 0), (10, 67), (15, 0))
fissure(282.45, 7, 2, 0.125, -0.55, 0.57, 0.41)
high(
    281.54,
    9.52,
    0.123,
    0.23,
    0.38,
    M,
    (2, 2.52, v),
    (3.77, 4.28, 2),
    (6.44, 6.99, 9 / 4),
    vowels=(0.12, 0.66, 0.84, 0.46, 0.19),
)
pipe(286, 6.38, 0.112, 0.58, 0.28, 2, (1.26, 1.45, S), (1.91, 2.31, v), (3.23, 3.41, X), (3.84, 4.15, v))
low(
    289,
    15.17,
    0.126,
    -0.36,
    0.31,
    0.75,
    (3.48, 4.8, b),
    (6.24, 6.81, 1),
    (11.38, 12.19, h),
    vowels=(0.07, 0.71, 0.87, 0.49, 0.11),
)
high(294, 10.87, 0.119, 0.17, 0.26, 5 / 2, (3.74, 4.16, 9 / 4), (6.77, 7.23, 2), vowels=(0.42, 0.78, 0.48, 0.04))
pipe(296.03, 3.42, 0.094, 0.54, 0.37, b, (0.81, 1.04, 1), (1.52, 1.64, d), (1.94, 2.12, 1))
pipe(300.66, 5.56, 0.096, 0.42, 0.31, f, (1.14, 1.41, v), (2.1, 2.31, f), (2.7, 3.18, d))
bow(302, 28, 0.25, 0.106, -0.19, 0.43, 0.79, (0, 0), (8, -119), (13, 0), (17, 0), (24, 110))
fissure(306.56, 11, 2.4, 0.173, 0.74, -0.39, 0.28, 1.34)
low(
    306,
    9.16,
    0.145,
    -0.51,
    0.36,
    f / 2,
    (1.81, 2.46, 0.75),
    (4.6, 5.22, b),
    (6.27, 6.62, 1),
    vowels=(0.31, 0.86, 0.68, 0.21),
)
pipe(
    310,
    12.5,
    0.128,
    0.48,
    0.5,
    1,
    (2.28, 2.44, d),
    (2.81, 3.14, f),
    (3.41, 3.75, v),
    (6, 6.46, f),
    (6.97, 7.41, h),
    (8.1, 8.68, f),
    (9.47, 10.01, v),
    pressure=(0.58, 0.81, 0.79, 0.48, 0.73, 0.47, 0.67, 0.93, 0.64),
)
high(
    311.61,
    14.82,
    0.146,
    0.18,
    0.49,
    v,
    (3.09, 3.51, S),
    (6.21, 6.84, 2),
    (9.91, 10.38, 2 * n),
    vowels=(0.03, 0.48, 0.78, 0.93, 0.39, 0.16),
)
low(
    316,
    12.69,
    0.155,
    -0.41,
    0.51,
    1,
    (2.62, 3.21, b),
    (4.68, 5.34, 0.75),
    (7.75, 8.96, 0.5),
    vowels=(0.27, 0.71, 0.91, 0.31),
)
bow(318, 24, 0.25, 0.143, 0.13, 0.38, 1.33, (0, 110), (7, 80), (9, 0), (12, -211), (14, 105), (17, 360))
pipe(
    325,
    9.6,
    0.146,
    0.47,
    0.45,
    S,
    (1.64, 2, 2),
    (3.74, 4.07, S),
    (4.9, 5.41, v),
    (6.56, 7.01, f),
    (7.55, 7.97, d),
    pressure=(0.33, 0.61, 0.93, 0.89, 0.68, 0.84),
)
high(328, 7.4, 0.133, 0.17, 0.55, 2 * n, (3.11, 4.22, 2), env=(1.18, 1.93))
low(329, 6.8, 0.127, -0.41, 0.59, 0.5, (1.51, 2.68, 0.75), (3.02, 3.76, 1))
fissure(331.45, 17, 2.4, 0.21, -0.71, 0.81, 0.41)
fissure(334, 9, 0.51, 0.18, 0.81, -0.71, 0.19)

# A close throat still shapes the old intervals after the sheet is gone.
low(342, 5, 0.057, 0.1, 0.012, 0.75, vowels=(0.01, 0.12, 0.19, 0.09, 0.02), env=(1.6, 2.2))
low(349.92, 7.1, 0.072, 0.12, 0.018, 0.75, (2.98, 3.41, f / 2), (4.54, 5.07, 0.75), vowels=(0.08, 0.37, 0.14, 0.08))
low(359.34, 11.2, 0.087, 0.16, 0.11, 0.5, (2.89, 4.01, 0.75), (6.71, 7.43, b), vowels=(0.02, 0.27, 0.59, 0.22, 0.01))
fissure(370.42, 3, 0.88, 0.066, -0.4, 0.16, 0.05, 0.43)

# The pipe answers underneath. The comfortable open fifth slips to a
# harmonic seventh and the lower singer steps past it into the light.
pipe(374.49, 7.11, 0.093, -0.24, 0.23, 0.75, (2.98, 3.55, b), (4.47, 5.17, 1), pressure=(0.21, 0.65, 0.68, 0.35))
low(380, 8.63, 0.103, 0.26, 0.25, 1, (2.91, 3.44, d), (5.13, 5.91, h))
pipe(384.76, 8.13, 0.101, -0.29, 0.37, 0.75, (3.76, 4.21, f / 2), (5.1, 5.71, 0.75), pressure=(0.61, 0.77, 0.46, 0.59))
low(391, 13, 0.103, 0.31, 0.37, d, (4.14, 4.77, 1), (7.01, 7.48, b), (9.77, 10.54, 0.75), vowels=(0.12, 0.41, 0.79, 0.15))
pipe(396.6, 12.19, 0.097, -0.34, 0.57, 2, (3.1, 3.67, S), (5.68, 6.54, v), (9.36, 9.94, h))
low(
    405.12,
    12.02,
    0.117,
    0.41,
    0.66,
    0.75,
    (3.12, 3.74, 1),
    (5.52, 6.14, d),
    (8.11, 8.89, f),
    vowels=(0.13, 0.37, 0.65, 0.82, 0.14),
)
pipe(411.8, 8.9, 0.087, -0.37, 0.78, S, (2.11, 2.89, 2), (3.41, 3.95, 2 * n), pressure=(0.53, 0.67, 0.81, 0.33, 0.21))
fissure(417, 7, 5.62, 0.11, 0.47, -0.56, 0.62, 1.16)

# The low metal's first bend three octaves up. For the first time the
# soprano finishes a thought entirely alone.
high(424.27, 10.6, 0.119, -0.21, 0.76, v, (3.11, 4.18, S), (5.93, 6.72, 2), vowels=(0.15, 0.46, 0.84, 0.32, 0.06))
high(438.7, 8.2, 0.092, -0.09, 0.27, 2, (3.1, 4.38, 2 * n), vowels=(0.25, 0.44, 0.21, 0.02), env=(2.17, 2.53))
high(450.32, 13.39, 0.087, 0.04, 0.09, 2 * n, (4.6, 6.81, 2), vowels=(0.02, 0.31, 0.46, 0.13, 0.01), env=(2.64, 5.74))


def mix():
    reflections = e.bus(out, "rays")
    reflections[:] = far
    e.IR(far, seconds=13, decay=3.01, delay=0.187, cutoff=1630, wet=1.27, width=0.39, seed=2002)
    e.IR(dry, seconds=2.2, decay=0.39, delay=0.025, cutoff=5100, wet=0.21, width=0.68, seed=131)
    orbit, silk = e.bed("orbit"), e.bed("silk")
    # The two fabrics breathe independently. Let the luminous upper edge of
    # Silk Moth run backwards above its original at the crossing of registers.
    op = [
        (0, 0.44),
        (16, 0.5),
        (28, 0.27),
        (35, 0.13),
        (50, 0.49),
        (63, 0.32),
        (73, 0.18),
        (86, 0.34),
        (90, 0.08),
        (104, 0.15),
        (122, 0.27),
        (150, 0.37),
        (164, 0.24),
        (180, 0.13),
        (201, 0.51),
        (217, 0.42),
        (240, 0.22),
        (249, 0.12),
        (267, 0.44),
        (298, 0.34),
        (317, 0.48),
        (335, 0.61),
        (335.4, 0.02),
        (347, 0.02),
        (373, 0.17),
        (396, 0.39),
        (416, 0.21),
        (443, 0.34),
        (458, 0.46),
        (480, 0.31),
    ]
    sp = [
        (0, 1.38),
        (27, 0.95),
        (36, 0.57),
        (54, 1.61),
        (69, 0.84),
        (86, 1.77),
        (96, 0.65),
        (121, 1.24),
        (145, 1.66),
        (173, 0.68),
        (191, 1.41),
        (209, 2.3),
        (216, 1.4),
        (241, 0.57),
        (249, 0.17),
        (265, 1.6),
        (294, 1.04),
        (329, 1.75),
        (335, 1.4),
        (335.4, 0.08),
        (349, 0.11),
        (374, 1.76),
        (399, 1.07),
        (422, 1.88),
        (452, 0.81),
        (471, 1.73),
        (480, 1),
    ]
    for j in range(0, len(dry), 5 * SR):
        k = j + 5 * SR
        t = np.arange(j, k) / SR
        a = dry[j:k]
        a += 0.74 * far[j:k] - 0.45 * reflections[j:k]
        a *= (1 - ice.rise((t - 335.03) / 0.23) * ice.rise((341 - t) / 0.7))[:, None]
        a += orbit[j:k] * np.interp(t, *zip(*op))[:, None]
        a += silk[j:k] * np.interp(t, *zip(*sp))[:, None]
        a += (
            silk[len(silk) - k : len(silk) - j][::-1, ::-1]
            * (ice.rise((t - 148) / 31) * ice.rise((204 - t) / 19) * 1.91)[:, None]
        )
        a *= (ice.rise(t / 5) * ice.rise((479.73 - t) / 12))[:, None]
    e.print_mix(out, dry)
    del reflections
    (out / "rays.raw").unlink()


mix()

e.info(
    out,
    "The Other Side of the Ice",
    "A low sheet of metal bends up and back. The same motion travels through a vast room until you hear it three octaves higher, a few inches from your ear.",
    ["Bowed thunder sheet", "Ice fractures"],
    [
        (
            0,
            "The far shore",
            "Baritone solo",
            "The plate bends first. The baritone leaves whole stretches of water between calls.",
        ),
        (
            84.6,
            "At the ear",
            "Cedar pipe and soprano",
            "Small cracks cross the stereo field. The singer starts answering each breath, then holds one note as the pipe speaks twice.",
        ),
        (
            145,
            "Trading places",
            "Soprano and baritone",
            "Listen for the moment the lower singer climbs above the upper one. Silk Moth runs both ways underneath.",
        ),
        (
            208,
            "Less air",
            "Cedar pipe solo",
            "Each breath gets shorter as the pipe comes closer. A flurry of cracks takes over.",
        ),
        (
            248,
            "The plate turns",
            "Baritone, soprano and cedar pipe",
            "The baritone climbs as the soprano falls. The pipe squeezes between them until the whole room cuts out.",
        ),
        (
            342,
            "Hand over mouth",
            "Baritone solo",
            "The first voice returns close enough to hear the air rubbing through the vowel.",
        ),
        (
            374.49,
            "From below",
            "Cedar pipe and baritone",
            "This time the pipe gets underneath the baritone. Its last high note hangs just above home.",
        ),
        (
            424.27,
            "An inch away",
            "Soprano solo",
            "The opening bend returns in the high voice. The long downward step releases it into Periapsis and Silk Moth.",
        ),
    ],
)
