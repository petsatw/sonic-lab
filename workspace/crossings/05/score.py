"""The Third Step. Eight minutes at the empty end of a bar."""

from pathlib import Path
import sys
import subprocess as sp
import json
from functools import lru_cache
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ensemble as e

SR = e.SR
R = e.R
out = e.folder(__file__)
tau = 2 * np.pi
rng = np.random.default_rng(3719)

# Relative to A3. 1 is the 110-cent upper neighbor, not the piano's 100.
diatonic = [1, 2 ** (110 / 1200), 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 16 / 9, 15 / 8]


def r(key):
    octave, degree = divmod(key, 12)
    return diatonic[degree] * 2.0**octave


def rms(x):
    return np.sqrt(np.mean(x * x))


def unit(x, dur):
    return (x / rms(x[: round(SR * dur)])).astype("f")


@lru_cache(None)
def felt(key):
    # One hammer excites a pair of slightly different strings. At the bottom
    # of the keyboard we hear a single wound string vibrating in two planes.
    gen = np.random.default_rng(key + 3902)
    f = R * r(key) * 2 ** ((gen.normal(0, 1.7) + key * 0.17) / 1200)
    t = np.arange(SR * 7) / SR
    y = np.zeros_like(t)
    split = gen.uniform(0.0018, 0.004) if f > 119 else 0.0011
    contact = gen.uniform(0.113, 0.143)
    B = 0.00018 + 0.00024 * (f / 390) ** 1.4 + 0.00006 * (93 / f) ** 2
    for k in range(1, min(32, 1 + int(4300 / f))):
        hz = k * f * np.sqrt(1 + B * (k * k - 1))
        seat = (1 - np.exp(-((hz / 94) ** 1.5))) / (1 + (hz / 1190) ** 2)
        a = (np.sin(np.pi * contact * k) / k**1.62) * seat * gen.uniform(0.73, 1.2)
        phase = tau * hz * t + gen.uniform(-1.2, 1.2)
        rate = 0.29 + 0.00069 * hz + 0.034 * (k - 1) ** 1.18
        pair = 0.64 * np.sin(phase) * np.exp(-rate * 1.72 * t) + 0.36 * np.sin(phase * (1 + split)) * np.exp(
            -rate * 0.72 * t
        )
        y += a * pair
    y = unit(y * e.cos(t / 0.012) * e.cos((7 - t) / 0.9), 0.7)
    return y


@lru_cache(None)
def tine(key):
    # A pin flicks a graduated tine anchored in a little brass comb.
    f = R * r(key) * 2 ** ((0.53 * key - 14 + 4 * np.sin(key * 17)) / 1200)
    t = np.arange(SR * 4) / SR
    y = np.zeros_like(t)
    for k, a, d in [
        (1, 1, 1),
        (1.0025, 0.28, 0.7),
        (2.03, 0.12, 0.19),
        (4.97, 0.22, 0.06),
        (6.32, 0.16, 0.11),
        (10.5, 0.07, 0.023),
    ]:
        if k * f < 15000:
            y += a * np.cos(k * tau * f * t) * np.exp(-t * (1.06 + 0.001 * f) / d)
    return unit(y * e.cos(t / 0.002) * e.cos((4 - t) / 0.42), 0.34)


def soundboard(dark):
    t = np.arange(round(0.29 * SR)) / SR
    body = sum(
        g * np.sin(tau * h * t) * np.exp(-a * t)
        for g, h, a in [(1.0, 92, 16), (0.39, 137, 23), (0.45, 315, 42), (0.3, 619, 53), (0.23, 1077, 98)]
    )
    knock = e.noise(t, (270, 120, 1), (580, 350, 0.41), (2300, 1100, 0.07))
    tick = e.noise(t, (1300, 280, 0.38), (4800, 1550, 0.8))
    y = body + knock * np.exp(-46 * t) if dark else 0.17 * body + tick * np.exp(-140 * t)
    return unit(y * e.cos(t / 0.003) * e.cos((0.29 - t) / 0.026), 0.034)


board = soundboard(True)
click = soundboard(False)
silk_hits = []


def keypress(at, k, g, dur=4.8, mini=False):
    pan = 0.50 + 0.18 * np.sin(at * 0.23) if mini else 0.018 * k - 0.14
    y = tine(k) if mini else felt(k)
    z = y[: round(SR * dur)]
    tail = e.cos((dur - np.arange(len(z)) / SR) / (0.52 if dur > 2 else 0.23))
    e.add(keys, at, z, g * tail, pan)
    e.add(keys, at - 0.008, click if mini else board, g * (0.28 if mini else 0.56), pan)
    if not mini:
        e.add(keys, at + dur - 0.16, board, g * 0.11, pan)


def silk(at, k, maj, g, side=False):
    silk_hits.append((at, (R * r(k), maj, side), g))


def bridge():
    unique = list(dict.fromkeys(n for _, n, _ in silk_hits))
    raw = sp.check_output(["node", str(Path(__file__).with_name("wings.mjs"))], input=json.dumps(unique).encode())
    samples = np.frombuffer(raw, dtype="f").reshape(len(unique), SR * 8, 2)
    fade = e.cos((SR * 8 - np.arange(SR * 8)) / (SR * 0.86))[:, None]
    bank = {k: unit(w * fade, 1.6) for k, w in zip(unique, samples)}
    for at, k, g in silk_hits:
        e.add(keys, at, bank[k], 1.08 * g, 0.21 if k[-1] else -0.13)


def waltz(at, d, root, notes, v=0.88, *, third=(), pedal=1.0):
    # Downbeat is a single foot, the answering chord falls just ahead of two.
    hold = d * pedal
    keypress(at, root, 0.054 * v, hold + 0.52)
    p = at + d * rng.uniform(0.304, 0.339)
    for i, n in enumerate(notes):
        keypress(
            p + i * rng.uniform(0.023, 0.055), n, (0.036 if i == len(notes) - 1 else 0.023) * v, hold * 0.67 + 0.29
        )
    for i, n in enumerate(third):
        keypress(at + d * 0.66 + i * 0.036, n, v * (0.038 if i == len(third) - 1 else 0.021), hold * 0.45)


# Portamenti occupy the end of the old note. Each line borrows time differently.
def line(who, at, d, v, *melody, attack=None, fade=None, open=0.72, slur=1, pan=None):
    notes = [(0, melody[0])] + list(zip(melody[1::2], melody[2::2]))
    assert len(melody) % 2 == 1 and notes[-1][0] < d
    path = [(0, r(notes[0][1]))]
    for (a, old), (b, new) in zip(notes, notes[1:]):
        lag = (0.13 if who == "p" else 0.205) + abs(new - old) * (0.013 if who == "p" else 0.021)
        path.extend([(b - min(lag * slur, (b - a) * 0.58), r(old)), (b, r(new))])
    if len(path) == 1:
        path.append((d, path[0][1]))
    if pan is None:
        pan = {"p": 0.36, "h": -0.28, "l": 0.09}[who]
    if who == "p":
        x = e.pipe(
            path, [(0, 0.03), (0.41, 0.6), (d * 0.34, 0.9), (d * 0.52, 0.65), (d * 0.7, 0.83), (d, 0.01)], pan=pan
        )
    else:
        x = e.sing(
            d,
            path,
            pan=pan,
            scale=0.891 if who == "l" else 1.101,
            attack=attack or min(0.88, d * 0.18),
            fade=fade or min(1.66, d * 0.28),
            vowels=(0.04, open * 0.57, open, open * 0.43, 0.08),
        )
    # A little warmth appears on the sustained syllables. The singers
    # breathe between wide leaps, picking up a new note from underneath.
    if who != "p":
        t = np.arange(len(x)) / SR
        warmth = e.cos((t - 0.7) / 1.5) * e.cos((d - t) / 1.5)
        cents = warmth * (7.1 if who == "h" else 5.2) * np.sin(tau * (4.94 * t + 0.08 * np.sin(3 * t) + at))
        pressure = 1 + 0.063 * np.sin(1.52 * t + at)
        for (a, old), (b, new) in zip(notes, notes[1:]):
            hollow = np.exp(-(((t - b + 0.11) / 0.134) ** 2))
            pressure *= 1 - (0.17 + 0.042 * min(9, abs(new - old))) * hollow
            cents -= hollow * 10
        driven = np.cumsum(np.exp2(cents / 1200)) - 1
        x = np.column_stack([np.interp(driven, np.arange(len(t)), y) for y in x.T]) * pressure[:, None]
    e.add(voices, at, x, (0.047 if who == "p" else 0.041) * v / rms(x))


def low(*args, **kw):
    line("l", *args, **kw)


def high(*args, **kw):
    line("h", *args, **kw)


def reed(*args, **kw):
    line("p", *args, **kw)


def absence():
    silk(2.09, -12, False, 0.032)
    # An unanswered voice starts inside the piano's E. Only two notes of
    # the rising sixth survive its next attempt.
    waltz(6.2, 5.98, -24, [-5, 3, 7], 0.93)
    waltz(12.18, 5.97, -16, [-4, 0, 7], 0.8)
    waltz(18.15, 6.3, -19, [-4, 3, 5], 0.93)
    silk(24.47, -5, True, 0.038, True)
    keypress(26.42, 2, 0.048, 3.93)
    low(10.9, 12.56, 0.98, -5, 3.21, 3, 5.36, 2, 7.55, 0, 8.39, -2, 10.2, 0, attack=2, open=0.58)
    low(25.83, 7.53, 0.83, -5, 2.6, -1, 3.89, -3, 5.22, -5, slur=1.33)
    waltz(30.48, 5.65, -24, [-5, 2, 3], 1)
    waltz(36.13, 5.83, -14, [-5, 2, 5], 0.8)
    waltz(41.96, 6.18, -16, [0, 3, 7], 1)
    silk(43.91, -4, True, 0.024, True)
    waltz(48.14, 5.94, -21, [-2, 2, 7], 0.75)
    low(34.2, 11.83, 1.09, -12, 2.69, -5, 4.7, -2, 5.73, -5, 7.77, -4, 9.68, -9, open=0.84)
    low(48.08, 10.58, 0.95, -9, 2.88, -2, 3.74, 0, 5.21, 2, 7.05, 1, 8.44, 0)
    silk(54.25, -7, False, 0.041)
    keypress(56.03, -4, 0.04, 3.58)
    waltz(60.3, 6.18, -17, [-7, -5, 2], 0.78)
    waltz(66.48, 6.84, -24, [-5, 4, 7], 0.98)
    low(60.7, 11.72, 0.8, -8, 3.25, -7, 4.21, -8, 5.36, -12, fade=3.13, open=0.48)
    silk(73.1, -12, True, 0.041, True)


def promenade():
    # The pipe is light-footed, insisting on a major sixth. The contralto
    # takes several bars to agree and finally overshoots the interval.
    bars = [
        (-24, [4, 7, 11]),
        (-19, [-3, 4, 5]),
        (-22, [-3, 2, 5]),
        (-17, [-5, 2, 7]),
        (-20, [0, 4, 7]),
        (-15, [0, 4, 9]),
        (-19, [-3, 4, 9]),
        (-24, [2, 7, 11]),
        (-22, [2, 5, 9]),
        (-17, [-1, 5, 7]),
        (-20, [0, 4, 7]),
        (-15, [0, 4, 11]),
        (-19, [-3, 4, 9]),
        (-19, [-4, 3, 8]),
        (-17, [-5, 2, 5]),
        (-24, [-5, 3, 7]),
    ]
    for i, (k, ch) in enumerate(bars):
        at = 77 + 4.56 * i
        if i in (2, 3, 5, 6, 10, 12, 14):
            silk(at, k + 12, i in (3, 6, 12, 14), 0.034, i % 2 == 0)
            keypress(at + 1.44, ch[-1], 0.033, 3.86)
        else:
            waltz(at, 4.56, k, ch, 0.74 + 0.14 * np.cos(i * 0.87), pedal=0.83)
    reed(75.73, 9.12, 1.12, 0, 1.45, 9, 2.98, 7, 4.14, 4, 4.88, 2, 5.18, 4, 6.31, 5, 7.46, 4)
    high(83.01, 8.37, 0.84, 9, 2.28, 11, 3.85, 14, 5.21, 12, 6.61, 11, open=0.42)
    reed(90.36, 6.87, 0.89, 7, 1.3, 11, 2.36, 9, 2.96, 7, 4.22, 4)
    reed(97.47, 7.6, 0.9, 4, 1.23, 2, 2.21, 0, 3.56, -3, 4.09, 0, 5.6, 4)
    high(99.6, 12.4, 1.07, 4, 2.15, 12, 4.65, 11, 5.36, 9, 7.1, 7, 8.56, 11, 9.87, 14, open=0.8)
    reed(108.3, 8.3, 0.79, 4, 1.04, 7, 2.29, 5, 3.82, 2, 4.44, -3, 5.9, 2)
    high(114.77, 5.11, 0.86, 14, 1.83, 11, 3.18, 7, attack=0.37)
    reed(118.29, 6.96, 0.89, 11, 1.72, 7, 2.9, 4, 4.1, 5, 4.63, 4, 5.26, 2)
    high(122.33, 10.6, 1.1, 7, 2.26, 16, 4.94, 14, 6.93, 11, 8.56, 12, open=0.66)
    reed(129.62, 11.4, 0.96, 0, 1.51, -3, 2.09, 0, 3.45, 4, 5.2, 9, 7.5, 8, 9.37, 5, slur=1.34)
    high(138.27, 11.13, 0.78, 12, 1.44, 10, 3.55, 7, 5.03, 11, 6.73, 12, fade=3.91, open=0.34)


def wall():
    # Withhold the hammers. The bridge takes over the feet and the voices
    # pull in opposite directions through two descending bass tetrachords.
    for i, k in enumerate([-12, -14, -16, -17, -7, -9, -11, -12]):
        at = 151 + 9 * i
        silk(at, k, i not in (0, 4), 0.048)
        silk(at + 2.91, k + 7, i in (1, 2, 3, 5, 6), 0.027, True)
    low(150.15, 13.61, 0.92, -12, 3.47, -4, 5.9, -5, 9.72, -2, 11.01, -10, open=0.49)
    high(156.28, 13.17, 0.92, 15, 3.87, 14, 7.25, 12, 9.07, 10, 11.72, 8, attack=2.1)
    low(166.35, 15.11, 1.13, -10, 4, -9, 5.67, -5, 8.8, 0, 11.1, -1, 12.64, -5, slur=1.4)
    high(172.43, 12.11, 0.92, 3, 3.9, 5, 6.55, 7, 8.93, 11)
    low(184.26, 11.55, 1.04, -5, 3.09, -7, 5.65, -4, 7.13, -7, 8.1, -12)
    high(187.13, 14.91, 1.16, 12, 3.43, 13, 5, 12, 8.82, 7, 10.66, 15, 12.72, 14, open=0.87)
    low(197.33, 13.64, 0.93, -9, 2.77, -2, 6.18, 0, 8.44, -4, 10.7, -7)
    high(205.49, 15.27, 1.22, 5, 3.2, 13, 4.51, 17, 7.33, 13, 10.17, 12, fade=4.07, open=0.83)
    low(211.6, 11.19, 0.995, -7, 3.32, -8, 5.98, -5, 8.33, -12, fade=2.3)
    keypress(222.81, -24, 0.057, 6.3)
    keypress(225.84, 4, 0.05, 5.1)


def escapement():
    # The barrel goes faster at each turn. The last turn breaks off on a
    # pickup, leaving a lone bright note ringing on the wrong side of the bar.
    bar = 229.13
    pattern = [
        [(0, 0), (0.91, 9)],
        [(0, 7), (0.97, 4)],
        [(0, 2), (1.06, 6)],
        [(0, 7), (0.93, 11)],
        [(0, 12), (1.03, 16)],
        [(0, 14), (0.96, 9)],
        [(0, 7), (0.92, 11), (1.46, 9)],
        [(0, 7)],
    ]
    for turn, period in enumerate([0.93, 0.776, 0.615, 0.498, 0.436, 0.377]):
        for i, phrase in enumerate(pattern):
            for j, (beat, k) in enumerate(phrase):
                if turn in (2, 3, 4, 5):
                    k = {9: 8, 6: 5, 4: 3, 16: 15, 11: 10}.get(k, k)
                if turn == 3 and i % 2 == 0:
                    k += 12
                if turn == 5:
                    k = {10: 11, 8: 9, 3: 4, 15: 16}.get(k, k)
                if turn == 5 and i > 4:
                    continue
                at = bar + period * beat + rng.uniform(-0.013, 0.013)
                g = (0.023 if j == 0 else 0.018) * [0.82, 0.79, 0.77, 0.63, 0.56, 0.51][turn]
                keypress(at, k + 24, g, 3.6, True)
            if turn in (1, 3, 4, 5) and i in (3, 6):
                keypress(bar + period * 1.59, 26, 0.013, 2, True)
            bar += period * 3 * rng.uniform(0.967, 1.033)
    silk(232.17, -12, True, 0.023)
    reed(237.1, 13.37, 0.91, 4, 2.16, 7, 4.52, 6, 6.55, 2, 8.74, 4, 10.27, 0, slur=1.32)
    silk(245.62, -5, True, 0.03, True)
    reed(253.8, 7.2, 0.93, 11, 1.63, 12, 2.59, 11, 3.47, 7, 4.19, 9, 5.05, 4)
    silk(256.18, -7, True, 0.035)
    reed(262.88, 9.68, 1.07, 4, 2.22, 12, 4.42, 11, 5.91, 8, 7.41, 7)
    keypress(269.4, -24, 0.063, 6.7)
    keypress(271.61, 3, 0.046, 5.7)
    keypress(271.76, 7, 0.04, 5.4)


def collision():
    # The waltz is still slowing down, and the comb is accelerating through it.
    for i, (root, ch) in enumerate(
        [
            (-16, [0, 3, 7]),
            (-19, [-4, 3, 5]),
            (-17, [2, 5, 7]),
            (-24, [-5, 3, 11]),
            (-16, [0, 3, 8]),
            (-14, [2, 5, 10]),
            (-15, [0, 4, 7]),
            (-17, [-5, 2, 7]),
        ]
    ):
        at = 275.4 + i * 5.43
        waltz(at, 5.43, root, ch, 0.88 + 0.27 * i / 7)
        if i in (1, 4, 6):
            silk(at + 1.61, root + 12, i != 1, 0.027, i == 6)
    low(273.09, 10.94, 0.91, -5, 2.61, -9, 4.46, -4, 6.43, -5, 7.61, -7, 9.07, -4)
    high(278.62, 11.14, 0.91, 7, 2.75, 5, 4.12, 3, 7.31, 11, 9.16, 7)
    reed(284.15, 8.74, 0.76, 5, 1.83, 2, 2.66, -1, 3.76, 2, 5.28, 0, 6.49, 7)
    low(286.63, 13.19, 1.01, -8, 3.4, -5, 5.21, -9, 7.43, -12, 9.41, -4, 11.12, -5)
    high(291.73, 11.07, 1.08, 3, 2.18, 7, 4.03, 11, 5.56, 12, 7.63, 15, 8.94, 14)
    reed(298.54, 7.41, 0.79, 0, 1.14, 3, 2.28, 5, 3.98, 10, 5.06, 8, 5.87, 7)
    low(301.88, 13.42, 1.02, -7, 2.34, -10, 5.27, -8, 7.44, -3, 8.83, -5, 10.97, -1)
    high(305.27, 14.95, 1.16, 5, 2.46, 4, 4.05, 7, 6.16, 16, 9.19, 14, 10.99, 11, 12.37, 12, open=0.91)
    reed(311.46, 10.18, 0.88, 7, 1.44, 4, 2.85, 2, 4.29, 5, 5.53, 7, 7.06, 9, 8.14, 7)
    # Arrival on the flat second instead of the promised tonic.
    waltz(318.85, 7.07, -23, [-7, 1, 8], 1.13)
    silk(321.21, -11, True, 0.033)
    low(317.84, 11.03, 1.15, -5, 1.6, -4, 4.06, -7, 6.58, -11, 8.83, -12)
    high(321.62, 13.31, 1.14, 8, 2.02, 13, 5.81, 12, fade=5.35, open=0.54)
    keypress(326.12, -24, 0.072, 6.9)
    keypress(328.38, 7, 0.045, 6.84)
    silk(334.31, -12, False, 0.04, True)


def floor():
    # The hands try to condense the singers' duet to a single octave.
    for at, k, g, d in [
        (342, -12, 46, 5.8),
        (344.13, -4, 48, 3.7),
        (347.95, -5, 51, 4.3),
        (349.63, -9, 33, 3.6),
        (349.73, 0, 32, 3.8),
        (353.45, -16, 57, 5.1),
        (355.28, 7, 46, 4.1),
        (355.42, 12, 32, 3.6),
        (359.34, -19, 51, 3.9),
        (361.19, 5, 47, 2.5),
        (361.83, 3, 38, 1.75),
        (364.61, -17, 53, 5.96),
        (366.68, 1, 52, 4.56),
        (371.2, 0, 43, 4.5),
        (373.21, -5, 29, 3.9),
        (378, -24, 61, 6.6),
        (380.2, -5, 42, 5.6),
        (380.25, 4, 35, 4.7),
    ]:
        keypress(at, k, g * 0.001, d)
    silk(385.31, -12, True, 0.038)
    low(367.39, 13.41, 0.68, -12, 3.74, -9, 6.28, -10, 8.19, -5, 10.72, -8, attack=2.49, open=0.32)
    low(383.06, 6.09, 0.79, -8, 2.07, -5, 3.62, -3, open=0.47)


def three():
    # Third beats are passed from hand to hand before the whole company can
    # stand on one. A major sixth opens where the minor sixth used to be.
    dance = [
        (-24, [-5, 4, 7], [2, 9]),
        (-19, [-3, 4, 5], [0, 4]),
        (-22, [-3, 2, 5], [7]),
        (-17, [2, 5, 7], [-1, 4]),
        (-15, [0, 4, 9], [7, 11]),
        (-19, [0, 4, 9], [5, 12]),
        (-16, [0, 3, 8], [0, 7]),
        (-17, [-1, 5, 7], [2, 11]),
        (-24, [4, 7, 11], [0, 12]),
        (-19, [-3, 4, 9], [0, 7]),
        (-19, [-4, 5, 8], [3, 7]),
        (-24, [-5, 2, 7], [0, 4]),
    ]
    times = [390.1, 395.44, 400.83, 406.07, 411.29, 416.35, 421.46, 426.85, 432.16, 437.69, 443.43, 449.85, 457.59]
    for i, (k, ch, third) in enumerate(dance):
        at = times[i]
        d = times[i + 1] - at
        amp = 0.77 + 0.28 * np.sin(i * np.pi / 11)
        if i in (1, 3, 5, 9):
            silk(at + 2 * d / 3, k + 12, True, 0.036, True)
            third = []
        waltz(at, d, k, ch, amp, third=third)
    high(388.01, 10.87, 0.91, 7, 2.29, 16, 4.37, 14, 5.86, 11, 7.32, 9, 8.31, 7, attack=1.64)
    low(394.86, 12.89, 0.97, -3, 3.88, -5, 5.96, -7, 7.54, -10, 9.53, -8)
    high(401.47, 13.28, 1.02, 9, 3.61, 7, 5.09, 11, 6.36, 14, 8.09, 12, 10.21, 16)
    reed(409.3, 8.48, 0.86, 4, 1.85, 2, 2.93, 0, 4.61, -3, 6.02, 0, 7.11, 4)
    low(414.01, 10.86, 0.91, -8, 2.69, -7, 4.26, -3, 6.57, -5, 7.77, -4)
    high(418.33, 11.51, 1.01, 12, 2.71, 16, 3.67, 15, 5.19, 12, 8.71, 11)
    reed(424.35, 8.88, 0.93, 3, 2.52, 5, 3.94, 4, 5.42, 2, 6.71, 7)
    low(427.44, 11.83, 0.99, -5, 2.55, -8, 4.66, -12, 6.42, -3, 7.91, -5, 9.29, -8)
    high(431.26, 13.05, 1.03, 7, 2.73, 16, 5.91, 14, 7.49, 12, 9.73, 9, 11.74, 8)
    reed(438.78, 10.43, 0.89, 4, 2.54, 5, 4.01, 4, 5.57, 0, 7.66, 3)
    high(445.11, 14.13, 0.89, 5, 2.87, 13, 5.22, 12, fade=5.5, open=0.48)
    low(448.01, 11.02, 0.7, -7, 2.19, -5, 5.09, -12, fade=4.09, open=0.43)
    silk(457.7, -12, True, 0.038)
    # The final third beat is a tiny A above the empty room.
    silk(460.08, -5, False, 0.026, True)
    keypress(462.82, 24, 0.012, 3.82, True)
    silk(466.42, -12, True, 0.027, True)


def render():
    global keys, voices
    keys = e.bus(out, "keys")
    voices = e.bus(out, "voices")
    absence()
    promenade()
    wall()
    escapement()
    collision()
    floor()
    three()
    bridge()
    print("Instruments ready", flush=True)
    e.IR(keys, seconds=5, decay=1.21, delay=0.036, cutoff=4150, wet=0.55, width=0.58, seed=320)
    e.IR(voices, seconds=6, decay=1.42, delay=0.063, cutoff=3400, wet=0.76, width=0.42, seed=713)
    orbit = e.bed("orbit")
    room = [
        (0, 0.5),
        (9, 0.43),
        (26, 0.31),
        (48, 0.41),
        (67, 0.29),
        (75, 0.47),
        (102, 0.23),
        (124, 0.32),
        (146, 0.4),
        (153, 0.5),
        (176, 0.28),
        (198, 0.25),
        (216, 0.4),
        (226, 0.29),
        (240, 0.1),
        (285, 0.31),
        (311, 0.39),
        (327, 0.28),
        (340, 0.48),
        (346, 0.12),
        (371, 0.17),
        (389, 0.36),
        (415, 0.26),
        (437, 0.38),
        (455, 0.29),
        (463, 0.55),
        (471, 0.52),
        (479, 0.12),
        (480, 0),
    ]
    for i in range(0, 480, 10):
        j = slice(i * SR, (i + 10) * SR)
        t = np.arange(i * SR, (i + 10) * SR) / SR
        keys[j] += voices[j] + orbit[j] * np.interp(t, *zip(*room))[:, None]
        keys[j] *= (e.cos(t / 3) * e.cos((480 - t) / 6.3) * 1.19)[:, None]
    e.print_mix(out, keys)


if __name__ == "__main__":
    render()
    e.info(
        out,
        "The Third Step",
        "A pianist remembers only the first two steps of a waltz. A rising sixth keeps changing from minor to major as the dancers try to find the missing beat.",
        ["Felt upright piano", "Wind-up music box"],
        [
            (
                0,
                "One, two",
                "Baritone and piano",
                "A low key, a chord, then room for someone to step in. The baritone sings across the gap.",
            ),
            (
                73,
                "The promenade",
                "Cedar pipe and upper singer",
                "The pipe takes the leap a little higher. The singer waits, tries the old interval and then matches the pipe.",
            ),
            (
                150,
                "Through a thin wall",
                "Both singers",
                "The piano falls silent. Listen for the plucked pairs under the voices as they climb past each other.",
            ),
            (
                229,
                "The small hours",
                "Music box and cedar pipe",
                "A little brass comb picks out the dance. Try keeping time with the pipe as the spring races ahead.",
            ),
            (
                273,
                "Losing count",
                "Both singers, pipe, piano and music box",
                "Two tempos pull apart. The three voices crowd in, then hang a half step above home.",
            ),
            (
                342,
                "What the floor remembers",
                "Piano, then baritone",
                "The left hand tries the rising sixth alone. The low voice comes back under a single suspended key.",
            ),
            (
                390,
                "Three",
                "Both singers, then cedar pipe",
                "The piano lands on three. Silk Moth takes the next third beat. Listen for the toy getting one last turn.",
            ),
        ],
    )
