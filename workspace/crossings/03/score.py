"""The Fixed Star. An inverted pedal in the middle of the compass."""

from pathlib import Path
import sys
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ensemble as e

SR, R = e.SR, e.R
out = e.folder(__file__)
rng = np.random.default_rng(112731)
tau = np.pi * 2

# A3 is home. We tune C and F off E, the note that the reeds, singers
# and pipe keep passing to one another. The flat second belongs to the ear.
A, Bb, B, C, Cs, D, Ds = 1, 2 ** (110 / 1200), 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32
E, F, Fs, G, Gs = 3 / 2, 8 / 5, 5 / 3, 16 / 9, 15 / 8
g = G / 2
star = E


def ease(t):
    u = np.clip(t, 0, 1)
    return u * u * (3 - 2 * u)


def curve(t, knots):
    tt, vals = np.asarray(knots).T
    return np.interp(t, tt, vals)


def bellows():
    # Each stroke travels through a common reservoir. The hands can take
    # the top rank almost out of the sound without releasing a single key.
    keys = [(-1, 0.68)]
    while keys[-1][0] < 480:
        x = keys[-1][0]
        span = rng.uniform(2.4, 5.1)
        keys.extend(
            [
                (x + 0.19 * span, rng.uniform(0.86, 1.07)),
                (x + 0.45 * span, rng.uniform(0.83, 1.01)),
                (x + 0.87 * span, rng.uniform(0.18, 0.55)),
                (x + span, rng.uniform(0.42, 0.69)),
            ]
        )
    tt = np.arange(-1, 481, 0.025)
    p = curve(tt, keys)
    window = np.hanning(31)
    return tt, np.convolve(p, window / window.sum(), "same")


wind = bellows()


def key(bus, at, end, note, level, side, opened, attack, pedal=False):
    sr = SR // 4
    t = np.arange(round((end - at) * sr)) / sr
    dur = end - at
    tone = note * R
    t0 = t + at
    release = min(dur * 0.38, (1.16 if pedal else 0.79) * rng.uniform(0.72, 1.19))
    gate = ease(t / min(0.42 * dur, attack)) * ease((dur - t) / release)
    air = np.interp(t0, *wind)
    # The metal tongues disagree most at the beginning of a stroke.
    sag = -np.exp(-t / 0.24) * 6 + (air - 0.86) * (3 if pedal else -6)
    sag += 1.2 * np.sin(t * 0.92 + side * 5)
    phi = np.cumsum((tau * tone / sr) * np.exp2(sag / 1200))
    drift = rng.uniform(0.13, 0.29) + 0.00057 * tone
    phi2 = phi + tau * (drift * t + 0.093 * np.sin(1.4 * t + at)) + rng.uniform(0, tau)
    wave = np.zeros_like(t)
    twin = np.zeros_like(t)
    for k, weight in enumerate(
        [1, 0.26, 0.39, 0.082, 0.18, 0.039, 0.065, 0.018, 0.033, 0.016, 0.018]
        if pedal
        else [
            1,
            0.52,
            0.68,
            0.34,
            0.43,
            0.21,
            0.24,
            0.14,
            0.12,
            0.098,
            0.09,
            0.064,
            0.058,
            0.044,
            0.034,
            0.03,
            0.022,
        ],
        1,
    ):
        hz = k * tone
        if hz > 4100:
            break
        if not pedal:
            color = (
                0.56
                + 0.69 * np.exp(-(((hz - 840) / 340) ** 2))
                + 0.39 * np.exp(-(((hz - 1450) / 440) ** 2))
            )
            weight *= color * (0.25 + 0.75 * opened if k > 2 else 1)
        offset = np.arctan((hz - 740) / 360)
        shape = weight if k <= 2 else weight * (air * gate) ** 0.83
        wave += shape * np.sin(k * phi + offset)
        if not pedal:
            twin += shape * np.sin(k * phi2 + offset)
    # Air and the damped wooden knock of a pallet opening.
    noise = rng.normal(size=len(t))
    breath = np.convolve(
        noise, [0.17, 0.36, 0.26, 0.04, -0.22, -0.25, -0.18, -0.11, -0.07], "same"
    )
    knock = np.exp(-t / 0.042) * ease(t / 0.005)
    tap = (
        0.036
        * knock
        * (0.63 * np.sin(173 * tau * t) + 0.47 * np.sin(418 * tau * t) + breath)
    )
    sound = gate * air * (wave + 0.027 * breath) + tap

    def lay(x, pan, amp):
        y = np.empty(4 * len(t), np.float32)
        nxt = np.roll(x, -1)
        for k in range(4):
            y[k::4] = x + (nxt - x) * (k * 0.25)
        e.add(bus, at, y, amp, pan)

    lay(sound, side, level)
    if not pedal:
        lay(gate * air * twin, -side * 0.68, level * (0.38 + 0.24 * opened))


def organ(bus):
    def chord(at, end, root, notes, power=1, opened=0.6, attack=1.34):
        # Pedals sound two octaves under the register in the score.
        if root:
            key(
                bus,
                at,
                end,
                root / 4,
                0.043 * power,
                -0.04,
                opened,
                attack * 1.42,
                True,
            )
        for i, note in enumerate(notes):
            key(
                bus,
                at + rng.uniform(0.02, 0.31),
                end + rng.uniform(-0.22, 0.13),
                note,
                0.028 * power * (1 - 0.09 * i),
                (-1) ** i * rng.uniform(0.23, 0.58),
                opened,
                attack * rng.uniform(0.57, 1.23),
            )

    # The fifth arrives before either member of the third. The long E
    # manual is held through the bass change. One key, no restrike.
    chord(6, 24, A, [A], 0.94, 0.25, 3.1)
    key(bus, 10.3, 37.2, E, 0.03, 0.42, 0.42, 4.2)
    chord(22, 34.6, None, [Cs, g], 0.73, 0.4)
    chord(34.1, 43.2, D, [D, A], 1, 0.63)
    chord(41.9, 52.5, A, [Cs, E / 2], 0.78, 0.32)
    chord(51.6, 61.5, G, [g, D], 1.07, 0.51)
    chord(60.5, 78.1, F, [C, A], 1.16, 0.85, 2.05)
    key(bus, 64, 89, E, 0.035, 0.28, 0.78, 1.83)
    chord(77.2, 84.5, None, [B], 0.75, 0.72)
    # Lydian. Short inhalations high up, from the windchest.
    chord(84, 101.8, F, [A, C], 0.98, 0.7)
    chord(94, 99.5, None, [2 * B], 0.56, 0.31, 0.55)
    chord(101, 110, G, [g, B], 0.9, 0.58)
    chord(109.6, 117.1, C, [C, E], 0.96, 0.66)
    chord(116.7, 125, F, [A, C], 1.02, 0.74)
    chord(125, 131.9, None, [B, D], 0.76, 0.6, 0.6)
    chord(132, 146, F, [F / 2, C, E], 0.88, 0.63)
    chord(145.5, 151.7, G, [B, D], 0.94, 0.77, 0.9)
    chord(151.4, 160, A, [C, g], 0.93, 0.42, 0.9)
    chord(159.2, 165, G, [B, D], 0.86, 0.56, 0.81)
    # The players withdraw. The bellows sing the missing cadence.
    chord(164.2, 183.7, C, [C, g], 1.22, 0.89, 2.3)
    key(bus, 163.1, 184.3, star, 0.039, 0.39, 0.69, 1.1)
    chord(169.3, 172.6, None, [2 * D], 0.72, 0.69, 0.74)
    chord(172.1, 178.6, None, [2 * C], 0.86, 0.72, 0.64)
    chord(178.1, 183.6, None, [B], 0.92, 0.48, 1.52)
    chord(183.2, 196.7, C, [C], 0.92, 0.44, 2.2)
    chord(196.4, 205, A, [A, C], 0.83, 0.53)
    chord(204, 213.4, D, [D, F / 2], 0.9, 0.41)
    chord(213, 224.8, G, [g, D], 0.92, 0.61)
    chord(224.1, 231, C, [C, B], 1, 0.72)
    chord(230.3, 240, B, [B, Fs / 2], 0.78, 0.44)
    chord(239, 251.8, E, [E / 2, B], 1.13, 0.7, 2.6)

    # The fixed star is suddenly a minor ninth. The organ breathes through
    # a diminished chord until the pedal drops the remaining semitone.
    chord(254, 262, None, [A], 0.84, 0.25, 2.6)
    chord(261.2, 278.6, Ds, [A, C], 0.89, 0.88, 2.9)
    key(bus, 267.2, 278.1, Ds, 0.014, -0.47, 0.46, 3.5)
    chord(278, 291.3, D, [D, Fs / 2, A], 1.17, 0.75, 2.4)

    # A ground of changing lengths. On the second circuit the low notes
    # remember the pattern, but the upper stops have turned to the minor.
    chord(290.8, 301.3, D, [A, Fs], 0.87, 0.53)
    chord(300.9, 307.5, Fs, [A, Cs], 0.99, 0.58)
    chord(307, 317, B, [B, D], 1.12, 0.85, 1)
    chord(316.6, 324.6, E, [B, Gs / 2], 0.98, 0.79)
    chord(323.9, 331, D, [A, F], 0.97, 0.71)
    chord(330.4, 337, F, [A, C], 1.15, 0.98, 1.18)
    chord(336.6, 343.1, B, [B, F / 2], 0.91, 0.85, 0.78)
    chord(342.6, 350, E, [Gs / 2, D], 1.17, 0.91, 1.32)
    chord(349.6, 354.4, F, [A, C], 1.2, 0.94, 0.65)
    chord(354.1, 360, D, [A, F / 2], 0.99, 0.86, 0.76)
    chord(359.4, 366.8, E, [D, B, Gs / 2], 1.27, 1, 0.92)
    chord(366.7, 380.6, A, [A, C, E], 1.16, 0.82, 2.14)
    chord(378.7, 387.3, None, [B, D], 0.69, 0.48, 2.56)
    chord(386, 396.7, F, [C, E], 0.82, 0.5, 1.45)
    chord(395.3, 398.1, None, [A, B], 0.62, 0.38, 0.34)
    chord(399.6, 402.2, None, [A, C], 0.7, 0.32, 0.56)
    chord(403.5, 416.1, A, [Cs, E], 0.88, 0.46, 1.87)
    chord(414.6, 425.4, G, [g, D], 0.79, 0.42, 1.75)
    chord(424.4, 438.1, F, [F / 2, A, E], 0.83, 0.41, 2.8)
    chord(438, 449.2, D, [D, A], 0.82, 0.34, 2.33)
    chord(448, 469.8, A, [E / 2], 0.8, 0.26, 4.1)
    key(bus, 455, 467, Cs, 0.016, 0.19, 0.28, 4.5)


def dialogue(bus):
    def line(length, turns, legato):
        result = [(0, turns[0])]
        prev = turns[0]
        for arrival, pitch, *width in turns[1:]:
            d = min(
                (arrival - result[-1][0]) * 0.53,
                width[0]
                if width
                else legato * (0.46 if abs(np.log2(prev / pitch)) > 0.22 else 1),
            )
            result.extend([(arrival - d, prev), (arrival, pitch)])
            prev = pitch
        assert result[-1][0] < length
        return result + [(length, prev)]

    def say(high, start, length, turns, level, mouth, attack, fade, pan):
        vowels = [int(x) / 10 for x in mouth]
        w = e.sing(
            length,
            line(length, turns, 0.46 if high else 0.53),
            pan,
            0.094 * level,
            1.096 if high else 0.887,
            vowels,
            attack,
            fade,
        )
        e.add(bus, start, w)

    def high(
        start, length, turns, level=1, mouth="02651", attack=1.41, fade=1.9, pan=0.38
    ):
        say(True, start, length, turns, level, mouth, attack, fade, pan)

    def low(
        start, length, turns, level=1, mouth="14630", attack=1.26, fade=1.78, pan=-0.33
    ):
        say(False, start, length, turns, level, mouth, attack, fade, pan)

    def pipe(start, length, turns, level=1, breath="29573", pan=-0.43):
        flow = list(
            zip(np.linspace(0, length, len(breath)), [int(x) * 0.098 for x in breath])
        )
        w = e.pipe(line(length, turns, 0.195), flow, 0.104 * level, pan)
        e.add(bus, start, w)

    # Alone with the pump. The first three attempts to rise past the
    # fifth all sink back down, the fourth goes on into a different key.
    low(
        14.3,
        12.5,
        [E / 2, (4.8, g), (6.05, A), (9.7, E / 2)],
        1.04,
        "0167621",
        2.7,
        2.6,
        -0.18,
    )
    low(28, 6.8, [Cs / 2, (2.1, E / 2), (4.9, D / 2)], 0.93, "2652", 0.76, 1.72, -0.26)
    low(
        35.6,
        12.7,
        [D / 2, (3.3, A), (5.1, Bb), (8.9, A, 0.93)],
        1.07,
        "0369730",
        1.62,
        2.4,
        -0.24,
    )
    low(50.2, 4.8, [E / 2, (2.17, g)], 0.77, "0251", 0.65, 1.26, -0.21)
    low(
        56.1,
        14.3,
        [g, (3.06, A), (4.24, C), (8.52, B), (10.8, A)],
        1.15,
        "1526851",
        1.66,
        3.1,
        -0.12,
    )
    low(
        72.1, 9.8, [C, (2.35, D), (3.36, E), (7.3, D)], 0.98, "237611", 1.44, 2.14, -0.1
    )

    # Cedar's first descending cascade is contradicted by a singer who
    # won't budge from E. She gradually learns the rhythm, he stands still.
    pipe(
        86.5,
        7.1,
        [2 * E, (2.18, 2 * D), (2.97, 2 * C), (3.51, 2 * B), (5.37, 2 * A)],
        0.84,
        "179652",
    )
    high(91.3, 12.2, [star], 1.04, "01368420", 2.78, 3.54)
    pipe(
        97.3,
        5.55,
        [2 * B, (1.34, 2 * C), (1.93, 2 * B), (2.5, 2 * A), (3.95, G)],
        0.96,
        "585971",
    )
    pipe(104.2, 3.6, [D, (1.12, E), (1.89, G)], 0.81, "3972")
    high(
        105.9,
        9.74,
        [G, (3.61, 2 * A), (4.82, 2 * B), (6.58, 2 * C)],
        0.97,
        "0257861",
        1.87,
        2.26,
    )
    pipe(113, 6.25, [star, (3.98, F), (4.46, E)], 0.92, "284772")
    high(
        117.9,
        6.68,
        [2 * C, (1.67, 2 * A), (2.27, 2 * B), (3.39, 2 * A), (4.21, F)],
        0.99,
        "36833",
        0.89,
        1.49,
    )
    pipe(123.25, 3.5, [B, (1.43, D), (2.04, C), (2.28, B)], 0.84, "2952")
    high(125.9, 4.44, [D, (1.06, F), (1.84, E), (2.87, D)], 0.9, "4851", 0.57, 1.1)
    pipe(130.35, 9.6, [D, (1.9, E)], 1.01, "07645662")
    high(
        135.2,
        8.3,
        [F, (1.66, G), (2.23, 2 * A), (3.62, 2 * C), (5.48, 2 * B), (5.91, 2 * A)],
        1,
        "187862",
        1.13,
        2.0,
    )
    high(
        144.85,
        12.8,
        [G, (2.94, D), (5.1, E), (7.85, G), (9.05, 2 * A)],
        1.04,
        "02683620",
        1.59,
        2.3,
    )
    pipe(
        147.18,
        5.9,
        [2 * B, (2.3, 2 * A), (2.81, G), (3.07, 2 * A), (4.52, E)],
        0.9,
        "2783641",
    )
    pipe(155.4, 8.85, [C, (1.65, B), (3.9, D), (5.37, E)], 0.97, "36748942")
    high(159.7, 8.4, [2 * B, (4.86, 2 * C)], 0.82, "02531", 1.75, 2.82)

    # Descent in close harmony. Each opens their vowel at the point
    # where the other one closes. The lower singer crosses through E.
    high(
        182.6,
        13.14,
        [2 * C, (4.22, 2 * B), (8.29, G)],
        0.92,
        "0358520",
        2.34,
        2.7,
        0.27,
    )
    low(
        189.03,
        13.8,
        [g, (2.74, A), (4.42, C), (8.11, E), (10.5, D)],
        1.06,
        "1672174",
        1.74,
        2.5,
        -0.24,
    )
    high(197.9, 10.8, [E, (4.05, F), (8.3, D)], 0.98, "140572", 1.23, 2.09, 0.3)
    low(
        204.76,
        11.64,
        [A, (4.28, C), (6.54, B), (9.33, g)],
        0.99,
        "0541761",
        1.53,
        1.88,
        -0.32,
    )
    high(
        210.3,
        15.1,
        [D, (1.74, E), (3.84, D), (7.16, G), (11.94, E)],
        1.01,
        "16832140",
        1.26,
        3.1,
        0.24,
    )
    low(
        218.7,
        11.97,
        [B, (4.68, C), (6.72, g), (8.41, A)],
        1.11,
        "1248632",
        2.02,
        2.15,
        -0.24,
    )
    high(
        226.08, 12.72, [G, (4.84, Fs, 0.95), (8.6, E)], 1.02, "0653145", 1.68, 2.3, 0.2
    )
    low(232.55, 11.42, [D, (5.26, C), (7.81, B)], 0.93, "145632", 1.74, 2.53, -0.17)
    high(239.5, 10.26, [Ds, (4.05, E, 0.89)], 1.04, "016642", 1.66, 3.77, 0.18)
    low(245.2, 7.12, [E / 2], 0.96, "04610", 1.34, 2.66, -0.13)

    # The keys wheeze to a stop. Short, frightened questions. The
    # pipe finally holds E through the descent to D in the pedal.
    pipe(254.2, 3.3, [E, (1.05, Ds), (1.67, E)], 0.96, "3872", -0.08)
    pipe(259.1, 2.1, [C, (0.68, Ds)], 0.88, "5841", -0.09)
    pipe(262.2, 1.5, [Ds, (0.7, E)], 0.77, "3961", -0.1)
    pipe(
        264.35,
        4.8,
        [A, (0.8, C), (1.51, Ds), (2.4, Fs), (2.93, E), (3.5, Ds)],
        0.96,
        "1747961",
        -0.13,
    )
    pipe(271, 11.38, [C, (1.64, A), (2.67, Ds), (4.2, E)], 1.04, "2748389752", -0.15)
    pipe(284.3, 6.9, [Fs, (1.3, E), (1.62, D), (3.78, A)], 0.88, "395741", -0.08)

    # The singers enter one at a time. A long ground shortens as it goes.
    # The third of D drops and a new, much closer canon begins in minor.
    low(
        290.8,
        12.95,
        [D / 2, (3.49, A), (5.5, B), (9.02, A), (10.69, Fs / 2)],
        1.04,
        "0273642",
    )
    high(
        295.54, 11.86, [A, (2.1, D), (4.83, E), (8.27, Cs)], 0.98, "0369521", 1.34, 1.94
    )
    pipe(
        301.3,
        7.8,
        [2 * Cs, (2.72, 2 * B), (3.68, 2 * A), (4.02, 2 * B), (5.6, Fs)],
        0.93,
        "4965861",
        0.02,
    )
    low(306, 11.5, [B / 2, (3.25, Fs / 2), (4.72, A), (7.5, B)], 0.99, "369612")
    high(
        310.72, 10.47, [Fs, (2.32, E), (4.4, D), (8.15, B)], 1.04, "2783441", 0.91, 2.08
    )
    pipe(314.3, 6.5, [D, (1.93, E), (2.57, Fs), (3.9, Gs)], 0.87, "378572", 0.04)
    low(318.3, 12.18, [Gs / 2, (2.97, B), (5.83, A), (9.3, F / 2)], 1.07, "03503871")
    pipe(323.21, 8.63, [2 * A, (3.11, F), (4.7, E), (5.75, D)], 1.03, "1883572", 0.07)
    high(
        325,
        11.83,
        [F, (2.96, D), (5.8, 2 * A), (7.66, G), (9.18, F)],
        1.05,
        "1359841",
        1.26,
        2.27,
    )
    low(
        331.25,
        9.55,
        [C, (2.31, A), (4.46, D), (6.13, C), (7.29, B)],
        1.05,
        "076840",
        1.2,
        1.37,
    )
    pipe(
        335.4,
        7.97,
        [E, (0.98, F), (2.79, B), (4.52, D), (5.05, C), (5.67, B)],
        0.86,
        "3857681",
        0.1,
    )
    high(
        338.76,
        11.57,
        [D, (3.67, Gs), (5.87, Fs), (7.31, E)],
        1.03,
        "3686153",
        0.83,
        1.77,
    )
    low(
        343.06,
        10.81,
        [Gs / 2, (1.81, B), (3.25, D), (5.74, C), (7.8, A)],
        1.1,
        "1487151",
        1.25,
        1.74,
    )
    pipe(
        346.95,
        8.65,
        [2 * B, (2.54, 2 * C), (3.76, 2 * A), (5.05, G), (5.6, F), (6.94, D)],
        0.91,
        "2978471",
        0.05,
    )
    high(
        351.64,
        13.42,
        [F, (2.97, 2 * A), (5.06, 2 * C), (8.19, 2 * B), (10.24, Gs)],
        1.12,
        "27498722",
    )
    low(
        355.2,
        13.97,
        [D, (2.31, C), (4.88, B), (8.31, Gs / 2), (11.47, A)],
        1.03,
        "36537211",
    )
    pipe(
        358.4,
        9.47,
        [A, (1.83, B), (2.6, D), (3.61, E), (5.25, F), (6.22, E)],
        0.98,
        "1754972",
        0.04,
    )
    high(366.4, 13.49, [2 * A, (5.6, G), (8.32, E)], 1.17, "0475410", 1.84, 3.72)
    low(370.61, 11.3, [E / 2, (2.58, g), (5.84, A)], 0.86, "254310", 1.03, 3.35)
    pipe(374.7, 7.53, [2 * C, (2.8, 2 * B), (4.26, G)], 0.73, "295431", 0.02)

    # Close to the ear. E no longer holds. The soprano turns into an
    # alto, yielding almost an octave of ground before the final A.
    high(
        402.78,
        11.55,
        [2 * E, (5.14, 2 * Cs), (7.55, 2 * B)],
        0.81,
        "035420",
        2.98,
        2.91,
        0.08,
    )
    high(416.26, 8.12, [G, (2.5, 2 * A), (5.43, D)], 0.89, "25730", 1.96, 2.27, 0.04)
    high(426.2, 11.5, [F, (3.74, E, 1.12)], 1.01, "0276410", 2.55, 2.34, 0.07)
    high(
        438.93,
        19.94,
        [E, (4.28, D), (6.94, Cs), (8.43, Bb), (12.11, A, 1.38)],
        1.03,
        "0248753100",
        2.18,
        6.35,
        0.02,
    )


def fabric(bus):
    # Resolve string groups: open fifth over A, E and B, then D and G,
    # then the closing A. Retune a whole group together, including its
    # moving resonances. Reverse only the intake before the D sharp.
    silk = e.bed("silk")

    def wing(at, region, ratio=1, amp=1.4, pan=0):
        i, j = {
            "full": (3.7, 29.9),
            "e": (4, 14.85),
            "d": (15.41, 20.58),
            "a": (21.76, 29.7),
            "v": (30.96, 39.44),
            "c": (47.9, 55.74),
        }[region]
        u = silk[round(i * SR) : round(j * SR)]
        pos = np.arange(0, len(u), abs(ratio))
        x = np.column_stack([np.interp(pos, np.arange(len(u)), y) for y in u.T])
        t = np.arange(len(x)) / SR
        shape = ease(t / 0.29) * ease((t[-1] - t) / 1.39)
        e.add(
            bus,
            at,
            x if ratio > 0 else x[::-1],
            1.38 * amp * (shape if ratio > 0 else shape[::-1]),
            pan,
        )

    wing(3.16, "full", 1, 1.67)
    wing(30.58, "a", 0.75, 1.38, -0.26)
    wing(42.15, "c", 1, 1.74, 0.3)
    wing(51.5, "d", G / D, 1.64, -0.24)
    wing(59.2, "c", F / 2, 1.54)
    wing(69.9, "e", 1, 1.23, 0.21)
    wing(81.44, "a", F / 2, 1.85, -0.34)
    wing(94.2, "e", 1, 1.52, 0.4)
    wing(103.1, "a", g, 1.38)
    wing(110, "d", C / D, 1.61, -0.25)
    wing(116, "c", F, 1.65, 0.35)
    wing(121, "e", 1, 1.33)
    wing(131, "v", F / E, 1.53, -0.3)
    wing(139.4, "c", F / 2, 1.39, 0.2)
    wing(150, "a", 1, 1.74)
    wing(159, "c", g, 1.57, 0.31)
    wing(165, "a", C, 1.93, -0.24)
    wing(175, "e", 1, 1.41)
    wing(183, "a", C, 1.36)
    wing(194.8, "a", 1, 1.49)
    wing(204, "a", D, 1.62)
    wing(213.66, "a", g, 1.35)
    wing(222.98, "c", C, 1.74)
    wing(230, "a", B, 1.61)
    wing(238.42, "e", 1, 1.51)
    wing(250.2, "c", -Ds / 2, 1.95)
    wing(262.3, "a", Ds, 1.63)
    wing(269, "a", C, 1.56)
    wing(278, "a", D / 2, 1.79)
    wing(290.1, "a", D, 1.66, 0.4)
    wing(295.8, "c", D, 1.7, -0.4)
    wing(301, "a", Fs, 1.52, 0.45)
    wing(307, "c", B, 1.66, -0.42)
    wing(316.3, "a", E, 1.74, 0.38)
    wing(323.8, "c", D, 1.59, -0.47)
    wing(330.7, "c", F, 1.78, 0.39)
    wing(337, "a", B, 1.21, -0.42)
    wing(343, "c", E, 1.63, 0.47)
    wing(349.5, "a", F, 1.84, -0.38)
    wing(354.4, "c", D, 1.91, 0.42)
    wing(360, "a", E, 1.77, -0.36)
    wing(366.14, "full", 1, 1.64)
    wing(390, "c", F / 2, 1.84)
    wing(402.7, "e", 1, 1.5)
    wing(415.2, "a", g, 1.65)
    wing(424.2, "c", F / 2, 1.58)
    wing(438, "c", D, 1.33)
    wing(452.88, "a", 1, 1.94)
    wing(461.15, "c", 1, 1.26)
    silk = None
    orbit = e.bed("orbit")
    for i in range(0, 480, 6):
        x = orbit[i * SR : (i + 6) * SR]
        t = np.arange(len(x)) / SR + i
        level = curve(
            t,
            [
                (0, 0.64),
                (14, 0.51),
                (32, 0.43),
                (50, 0.5),
                (67, 0.28),
                (84, 0.35),
                (109, 0.29),
                (132, 0.26),
                (147, 0.34),
                (158, 0.4),
                (169, 0.22),
                (190, 0.38),
                (218, 0.31),
                (233, 0.22),
                (247, 0.56),
                (254, 0.26),
                (266, 0.115),
                (277, 0.14),
                (280, 0.32),
                (295, 0.3),
                (316, 0.25),
                (349, 0.28),
                (360, 0.33),
                (370, 0.57),
                (389, 0.39),
                (405, 0.48),
                (420, 0.38),
                (440, 0.32),
                (456, 0.47),
                (472, 0.67),
            ],
        )
        e.add(bus, i, x, level)


def render():
    bus = e.bus(out, "reeds")
    organ(bus)
    e.IR(
        bus,
        seconds=5.2,
        decay=1.35,
        delay=0.078,
        cutoff=2800,
        wet=0.61,
        width=0.59,
        seed=73,
    )
    del bus
    bus = e.bus(out, "choir")
    dialogue(bus)
    e.IR(
        bus,
        seconds=6.5,
        decay=1.49,
        delay=0.069,
        cutoff=3450,
        wet=0.79,
        width=0.5,
        seed=115,
    )


def mix():
    bus = e.bus(out, "master")
    fabric(bus)
    for part, level in [("reeds", 1), ("choir", 0.92)]:
        stem = np.memmap(out / (part + ".raw"), dtype="<f4", mode="r", shape=bus.shape)
        for i in range(0, len(bus), SR * 5):
            bus[i : i + SR * 5] += level * stem[i : i + SR * 5]
        del stem
    # Give the frightening D sharp its own perspective, and let the final
    # chord open out of the calls, without compressing the arrival.
    for i in range(0, 480, 6):
        x = bus[i * SR : (i + 6) * SR]
        t = np.arange(len(x)) / SR + i
        x *= curve(
            t,
            [
                (0, 0.97),
                (35, 0.89),
                (61, 1.01),
                (76, 0.91),
                (82, 0.74),
                (90, 1.03),
                (129, 0.83),
                (149, 1.04),
                (175, 1.08),
                (184, 0.85),
                (202, 1),
                (226, 0.89),
                (242, 1.03),
                (254, 0.65),
                (264, 0.79),
                (281, 1.05),
                (291, 0.89),
                (312, 0.92),
                (332, 0.88),
                (348, 1),
                (367, 1.07),
                (379, 0.88),
                (399, 0.78),
                (416, 0.89),
                (448, 1.03),
                (472, 0.84),
            ],
        )[:, None]
    e.print_mix(out, bus)


def notes():
    e.info(
        out,
        "The Fixed Star",
        "The players keep handing one E to each other. Under it the bass moves, turning a steady fifth into a tender seventh, a bright third and a bitter ninth. Only at the end does the singer let it fall.",
        ["Hand-pumped reed organ", "Wooden pedal pipes"],
        [
            (
                0,
                "One key held",
                "Baritone",
                "The bass drops from G to F under the rising voice. Listen for the organ’s E above it.",
            ),
            (
                84,
                "A change of air",
                "Cedar + soprano",
                "In F Lydian the pipe tumbles down the scale. The soprano refuses to move. Then the two trade places.",
            ),
            (
                164,
                "A turn of the bellows",
                "Reed organ",
                "A high D slips to C over the rough beating of two ranks of reeds.",
            ),
            (
                182,
                "Taking breath",
                "Soprano + baritone",
                "One mouth opens as the other closes. Listen for the two singers meeting on E.",
            ),
            (
                252,
                "A narrow passage",
                "Cedar",
                "A low D sharp crowds the pipe’s E. The bass gives way first.",
            ),
            (
                290,
                "The ground quickens",
                "Baritone + soprano + cedar",
                "Follow D, F sharp, B and E in the pedal. The circuit gets shorter and F sharp turns to F natural.",
            ),
            (
                400,
                "The last descent",
                "Soprano",
                "The voice leaves the high E behind and sinks to the 110-cent step above home. The last breath takes it down to A.",
            ),
        ],
    )


if __name__ == "__main__":
    render()
    mix()
    notes()
