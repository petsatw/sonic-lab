"""The Oars Take Different Water. Score and performance, in seconds."""

from pathlib import Path
import sys
import numpy as np
import calabash as c

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ensemble as e

SR = e.SR
R = e.R
out = e.folder(__file__)
rng = np.random.default_rng(119764)
solo = e.bus(out, "breath")
boat = e.bus(out, "wood")
mix = e.bus(out, "tide")

# The two deliveries of Resolve contain quite different hands.
# Break them at natural gaps into first paddle, two flicks, drain.
silk = e.bed("silk")[: 64 * SR]
pools = [
    [(4.12, 9.26), (9.34, 11.1), (12.11, 14.71), (15.9, 20.88)],
    [(31.17, 36.55), (36.04, 38.36), (38.37, 41.13), (42.91, 48.5)],
    [(16.01, 19.93), (20.13, 22.41), (22.43, 25.55), (24.34, 30.11)],
    [(42.87, 47.97), (38.4, 41.2), (37.22, 38.95), (48.1, 59.1)],
]


def moth(at, duration, where, level, pan, rate=1):
    a, b = where
    # Resample short figures, preserving their internal ripples.
    x = silk[round(a * SR) : round(b * SR)]
    if rate < 0:
        x = x[::-1]
    i = np.arange(0, min(duration * SR * abs(rate), len(x) - 1), abs(rate))
    k = i.astype(int)
    y = x[k] + (i - k)[:, None] * (x[k + 1] - x[k])
    t = np.arange(len(y)) / SR
    env = c.smooth(t / (0.08 if rate > 0 else 0.42)) * c.smooth(
        (t[-1] - t) / min(0.93, duration * 0.45)
    )
    e.add(boat, at, y, env * level * 1.24 / max(0.012, y.std()), pan)


def beat(at, level, edge, pan, f=0.5):
    sound = c.bowl(rng, R * f, edge, rng.uniform(0.12, 0.29))
    e.add(boat, at, sound, level, pan)


def sift(at, duration, level, side):
    t = np.arange(round(duration * SR)) / SR
    for j in (-1, 1):
        env = c.smooth(t / duration)
        y = c.seeds(rng, duration, rng.uniform(91, 152))
        e.add(boat, at, y, 0.76 * level * (env if j == 1 else 1 - env), side * j)


def wake(at, length, level, pan):
    e.add(boat, at, c.water(rng, length), level, pan)


def row(at, u, side, intensity, pool=0, rate=1, hands="0123", f=0.5):
    # Long, two short, rest. The oar drips during the rest.
    dt = rng.uniform(-0.048, 0.048, 4)
    for j, (offset, dur, pos, amp) in enumerate(
        zip(
            [0, 3, 4, 5.1],
            [3.7, 1.36, 1.7, 3.2],
            [0.39, -0.29, -0.68, 0.17],
            [0.025, 0.019, 0.015, 0.01],
        )
    ):
        if str(j) in hands:
            moth(
                at + offset * u + dt[j],
                dur * u,
                pools[pool][j],
                amp * intensity,
                side * pos,
                rate,
            )
    beat(at, 0.142 * intensity, 0.03, 0.18 * side, f)
    if "1" in hands:
        beat(at + 3 * u + dt[1], 0.098 * intensity, 0.88, -0.42 * side, f)
    if "2" in hands:
        beat(at + 4 * u + dt[2], 0.071 * intensity, 0.69, -0.56 * side, f)
    if "3" in hands:
        wake(at + 4.76 * u, 2.31 * u, 0.014 * intensity, -0.4 * side)
    if "1" in hands and pool != 2:
        sift(at + 2.29 * u, 1.56 * u, 0.044 * intensity, -0.65 * side)


def hull():
    wake(3.9, 4, 0.007, 0.32)
    for i, (at, u, weight, pool, hands) in enumerate(
        [
            (7, 1, 0.63, 0, "0123"),
            (15, 1, 0.83, 1, "0123"),
            (23, 0.97, 0.79, 2, "012"),
            (30.8, 1.07, 1, 0, "0123"),
            (39.4, 1.16, 0.68, 3, "03"),
        ]
    ):
        row(at, u, (-1) ** i, weight, pool, hands=hands)
    sift(47.2, 3.55, 0.029, -0.81)
    # The singer takes the downbeat. Leave some strokes unspoken.
    for i, (pool, hands) in enumerate(
        zip(
            [0, 2, 3, 1, 2, 1, 3, 0],
            ["0123", "02", "013", "12", "03", "0123", "3", "0123"],
        )
    ):
        u = 0.92
        at = 51 + i * 8 * u
        row(
            at,
            u,
            (-1) ** i,
            0.8 + 0.16 * np.sin(i),
            pool,
            1,
            hands,
            0.375 if i in (1, 3, 4) else 0.5,
        )
        if i in (2, 4, 5):
            beat(at + 6.5 * u, 0.048, 0.75, 0.54, 0.375)
            beat(at + 6.78 * u, 0.042, 0.94, 0.48, 0.375)
    # Uneven 3 + 1 + 1 + 2, trailing against four equal beats.
    for i in range(10):
        at = 112 + 5.6 * i
        row(
            at,
            0.80,
            (-1) ** i,
            0.91,
            [0, 1, 0, 3, 2][i % 5],
            1 if i < 4 else 1.125,
            ["012", "01", "012", "02", "12"][i % 5],
            0.5 if i % 5 < 4 else 0.375,
        )
        for j in range(4):
            if (i + j) % 3 != 0:
                sift(
                    at + 1.40 * j - 0.25,
                    0.63,
                    0.023 + 0.011 * (j == 0),
                    0.68 * (-1) ** j,
                )
    # The two short strokes come closer, then detach entirely.
    for i, (at, u) in enumerate(
        [
            (168, 0.89),
            (175, 0.79),
            (181.5, 0.69),
            (187, 0.6),
            (192, 0.53),
            (196.3, 0.45),
            (199.9, 0.39),
            (203.1, 0.34),
        ]
    ):
        row(
            at,
            u,
            (-1) ** i,
            0.94 - 0.042 * i,
            i % 4,
            1 if i % 2 else 0.75,
            "012",
            0.375,
        )
    for a, d, p in [
        (205, 1.7, 0.4),
        (207.4, 2.6, -0.65),
        (210.2, 4.6, 0.59),
        (215, 7.1, -0.62),
    ]:
        sift(a, d, 0.025, p)
        wake(a, d, 0.013, -p)
    # Only a wake, swelling backwards. Long, short, short at a great distance.
    for a, d, src, r, p in [
        (218, 12, 3, -0.75, -0.65),
        (234, 5.5, 2, -1, 0.25),
        (239, 5.5, 0, -1, 0.55),
        (251, 12, 3, -1, 0.38),
        (266, 4.9, 1, -1, -0.13),
        (271, 5.5, 2, -1, -0.45),
    ]:
        moth(a, d, pools[src][-1 if src == 3 else 0], 0.018, p, r)
        wake(a, d, 0.005, p)
    # The drum comes back first, hollow and exposed.
    for i, (at, edge, vol, f) in enumerate(
        [
            (278, 0, 0.17, 0.375),
            (281, 0.65, 0.09, 0.5),
            (282, 0.81, 0.098, 0.5),
            (285, 0.06, 0.139, 0.5),
            (286, 0.97, 0.083, 0.375),
            (287, 0.93, 0.052, 0.5),
            (287.4, 0.93, 0.067, 0.5),
            (288.9, 0.17, 0.14, 0.375),
            (291, 0.29, 0.13, 0.5),
            (293.77, 0.91, 0.07, 0.5),
            (294.16, 0.83, 0.05, 0.5),
            (294.83, 0.77, 0.085, 0.5),
            (296, 0, 0.19, 0.375),
        ]
    ):
        beat(at, vol, edge, (-1) ** i * (0.22 + 0.28 * edge), f)
    sift(280.52, 1.89, 0.055, 0.8)
    wake(288.5, 4.1, 0.021, -0.55)
    sift(294.2, 4.88, 0.032, -0.87)
    # Five strokes against four. Diverge then pass through each other twice.
    for i in range(10):
        row(
            300 + 6.4 * i,
            0.8,
            0.91,
            0.77 + i * 0.022,
            i % 4,
            1 if i % 5 < 3 else 1.125,
            ["012", "013", "02", "123", "0123"][i % 5],
            0.5,
        )
    for i in range(8):
        at = 300 + 8 * i
        beat(at, 0.113, 0.16, -0.35, 0.375)
        beat(at + 3.11, 0.071, 0.89, 0.34, 0.375)
        beat(at + 4.08, 0.066, 0.78, 0.53, 0.375)
        sift(at + 2.56, 1.77, 0.038, 0.84)
        moth(at + 4.6, 3, pools[(i + 1) % 4][0], 0.013, -0.54, 0.75)
    # Large, bare spaces between entries, no regular time.
    for at, d, v, pool in [(364, 5, 0.78, 2), (377, 8, 0.67, 1), (393, 6, 0.91, 0)]:
        beat(at, 0.142 * v, 0.16, 0.13)
        wake(at + 0.41, d, 0.019 * v, 0.53)
        moth(at, d, pools[pool][0], 0.023, -0.52, 1)
    # What had been four and five lands as one slow stroke.
    for i, (at, u) in enumerate(
        [(401, 1.13), (410, 1.24), (420, 1.39), (431.2, 1.57), (444, 1.91)]
    ):
        row(
            at,
            u,
            (-1) ** i,
            [1.02, 1, 0.89, 0.73, 0.63][i],
            [1, 0, 3, 0, 2][i],
            1,
            "0123" if i < 4 else "012",
        )
    moth(453.6, 11, pools[3][3], 0.02, 0.21)
    wake(455, 9, 0.007, -0.35)


# Arrivals indicated by beat, ratio and optional length of approach.
one = 1.0
n = 2 ** (110 / 1200)
b = 8 / 9
d = 9 / 8
m = 6 / 5
M = 5 / 4
q = 4 / 3
h = 45 / 32
v = 3 / 2
s = 5 / 3
z = 7 / 4
o = 2.0


def arrivals(first, notes, slide):
    path = [(0, first)]
    for at, note, *length in notes:
        start = at - (length[0] if length else slide)
        assert start > path[-1][0], path
        path.extend([(start, path[-1][1]), (at, note)])
    return path


def cedar(at, dur, pan, gain, first, *notes, air=None):
    path = arrivals(first, notes, 0.24)
    if air is None:
        air = [
            (0.14 * dur, 0.79),
            (0.35 * dur, 0.59),
            (0.58 * dur, 0.86),
            (0.8 * dur, 0.53),
        ]
    e.add(solo, at, e.pipe(path, [(0, 0), *air, (dur, 0)], 0.123 * gain, pan))


def human(
    at,
    dur,
    pan,
    gain,
    first,
    *notes,
    high=False,
    vowels=(0.06, 0.41, 0.66, 0.11),
    a=1.24,
    r=1.89,
):
    # On the crossbeats, articulate the change of vowel with a much
    # narrower opening. Keep the long portamenti in the drifting passages.
    pointed = (110 < at < 166) or (298 < at < 362)
    path = arrivals(first, notes, 0.34)
    shape = np.ones(round(dur * SR), dtype="f")
    for i in range(1, len(path), 2):
        start, old = path[i]
        end, new = path[i + 1]
        leap = min(1, abs(np.log2(new / old)) * 3.1)
        if end - start <= 0.46:
            start = end - (end - start) * ((0.53 if pointed else 0.88) - 0.18 * leap)
            path[i] = (start, old)
            centre = (end + start) / 2
            j = slice(
                round(max(0, centre - 0.42) * SR),
                min(len(shape), round((centre + 0.42) * SR)),
            )
            t = np.arange(j.start, j.stop) / SR - centre
            shape[j] *= 1 - (0.17 + (0.31 if pointed else 0.08) + 0.24 * leap) * np.exp(
                -((t / 0.128) ** 2)
            )

    scale = (1.09 if high else 0.89) + pan * 0.044
    e.add(
        solo,
        at,
        e.sing(
            dur,
            path,
            pan,
            0.099 * gain,
            scale,
            vowels,
            min(dur * 0.24, a),
            min(dur * 0.38, r),
        ),
        shape,
    )


def high(*args, **kwargs):
    human(*args, high=True, **kwargs)


def crossings():
    # A solo tests the stroke, evades it, then drops below the plucks.
    cedar(
        13.7,
        8.4,
        -0.29,
        0.89,
        v,
        (4.39, m, 0.48),
        (5.32, q),
        (6.23, v),
        air=[(1.6, 0.71), (2.8, 0.83), (3.95, 0.42), (4.6, 0.86), (6.37, 0.65)],
    )
    cedar(23.67, 4.6, -0.22, 0.83, m, (1.28, n), (2.09, one), (3.13, b, 0.48))
    cedar(
        29.7,
        8.9,
        -0.37,
        1,
        one,
        (1.42, q),
        (1.99, m),
        (3.37, v),
        (4.62, z, 0.29),
        (7.23, s, 0.66),
        air=[(0.71, 0.82), (2.5, 0.32), (3.31, 0.65), (4.75, 0.91), (6.7, 0.53)],
    )
    cedar(40.1, 7.5, -0.19, 0.79, q, (1.9, m, 0.59), (2.97, n), (5.27, b, 0.61))

    # The baritone enters on that last note and turns it into a beginning.
    human(
        49.4,
        11.8,
        0.32,
        1.1,
        b,
        (2.13, one),
        (4.45, m),
        (5.52, q),
        (6.58, one),
        (9.21, v / 2, 0.88),
    )
    cedar(57.23, 7.49, -0.33, 0.84, v, (2.78, z), (4.25, o, 0.41), (5.08, v), (5.63, m))
    human(
        63.05,
        7.84,
        0.46,
        1.04,
        m / 2,
        (1.16, v / 2),
        (2.21, b),
        (4.93, m, 0.6),
        (6.22, one),
        vowels=(0.23, 0.59, 0.31, 0.09),
    )
    cedar(
        69.41,
        6.08,
        -0.37,
        0.85,
        q,
        (1.8, v),
        (2.44, q, 0.16),
        (2.83, m, 0.14),
        (3.56, d, 0.23),
    )
    human(
        74.1,
        13.49,
        0.28,
        0.96,
        b,
        (4.47, v / 2),
        (5.34, s / 2),
        (6.71, z / 2),
        (10.52, one, 0.83),
        vowels=(0.01, 0.18, 0.42, 0.27, 0.62, 0.25),
        a=2.2,
    )
    cedar(78.8, 4.07, -0.54, 0.74, m, (1.05, q, 0.23), (1.54, v, 0.17), (2.7, z, 0.45))
    cedar(
        84.95,
        8.75,
        -0.24,
        1,
        o,
        (1.83, v),
        (2.51, m),
        (4.98, d, 0.54),
        (6.11, q),
        (6.97, v),
    )
    human(92.04, 5.03, 0.39, 0.96, q, (1.25, m), (2.1, d), (3.32, v / 2, 0.51), a=0.49)
    cedar(96.3, 3.67, -0.34, 0.69, v, (1.23, z), (2.58, o))
    human(
        98.57,
        9.63,
        0.33,
        1.06,
        z / 2,
        (1.68, b),
        (3.17, one),
        (5.53, m),
        (6.47, d),
        (7.6, b),
    )
    cedar(102.79, 6.46, -0.45, 0.81, q, (1.29, m), (3.53, n, 0.56), (4.66, one))

    # Enter the other singer in bright fourths. Their syllables run
    # across one another in seven short beats against four long ones.
    high(111.47, 6.46, -0.35, 1, v, (2.92, o), (3.69, z, 0.27), (4.56, s, 0.24), a=0.84)
    human(
        115.85,
        4.95,
        0.4,
        0.97,
        one,
        (1.27, M, 0.27),
        (2.6, v, 0.33),
        (3.43, d, 0.34),
        a=0.52,
    )
    high(
        119.16, 4.17, -0.33, 0.87, s, (1.19, h), (1.99, v, 0.29), (2.84, d), a=0.43, r=1
    )
    human(
        121.22,
        6.66,
        0.37,
        1,
        b,
        (1.04, one, 0.27),
        (3.8, d),
        (4.49, h, 0.3),
        (5.15, M, 0.28),
        a=0.63,
    )
    high(
        124.5,
        9.88,
        -0.22,
        0.94,
        h,
        (3.39, v),
        (4.09, s, 0.34),
        (6.2, o),
        (7.45, 2 * d),
        vowels=(0.02, 0.22, 0.49, 0.76, 0.31, 0.03),
    )
    human(128.51, 5.62, 0.43, 1.05, v / 2, (2.18, b), (2.98, d), (4.12, one), a=0.41)
    human(
        134.1,
        9.33,
        0.39,
        0.87,
        M,
        (2.17, h),
        (4.99, d),
        (6.64, b, 0.51),
        (7.31, v / 2, 0.24),
    )
    high(135.45, 3.26, -0.41, 0.87, s, (1.23, o, 0.26), (2.24, 2 * M, 0.26), a=0.32)
    high(139.1, 3.39, -0.33, 0.93, 2 * d, (1.09, o), (1.89, s), a=0.31)
    high(143.31, 6.6, -0.36, 0.87, v, (1.24, h), (1.97, M), (4.82, d, 0.53), a=0.69)
    human(
        145.03,
        7.16,
        0.29,
        1.01,
        v / 2,
        (1.6, one),
        (2.95, d),
        (4.41, h),
        (5.49, v),
        a=0.79,
    )
    high(
        150.53,
        12.72,
        -0.19,
        1,
        s,
        (3.6, o, 0.7),
        (4.38, s),
        (6.04, h),
        (8.64, v, 0.53),
        vowels=(0.09, 0.36, 0.74, 0.44, 0.25, 0.03),
    )
    human(153.72, 4.51, 0.31, 0.85, M, (1.93, d), (2.79, b), a=0.48)
    human(159.03, 6.78, 0.35, 0.96, v / 2, (2.05, b), (2.95, d), (3.79, one), a=0.68)

    # One breath gets shorter while the next gets longer.
    cedar(
        166.2,
        11.97,
        0.15,
        1,
        one,
        (2.78, v),
        (3.76, s),
        (4.51, h, 0.19),
        (5.38, v),
        (7.75, d, 0.49),
        (9.11, M),
        (9.79, q, 0.17),
        air=[(1.7, 0.47), (3.88, 0.84), (6, 0.64), (7.91, 0.49), (9.88, 0.89)],
    )
    human(172.14, 4.73, -0.53, 0.81, b, (1.03, one), (2.66, d))
    human(
        178.24, 9.41, -0.41, 1.03, q, (1.35, one), (3.7, v / 2, 0.66), (6.94, b), a=0.65
    )
    cedar(
        181,
        5.21,
        0.27,
        0.83,
        v,
        (1.48, z),
        (2.12, v, 0.14),
        (2.77, m, 0.17),
        (3.25, d, 0.16),
        (4.19, q, 0.24),
    )
    cedar(
        187.24, 3.61, 0.49, 0.88, m, (1.26, v, 0.16), (1.87, z, 0.13), (2.42, v, 0.17)
    )
    human(
        189.08,
        13.16,
        -0.32,
        1.02,
        one,
        (3.19, z / 2, 0.7),
        (9.45, v / 2, 0.89),
        a=2.6,
        r=3,
    )
    cedar(191.69, 3.08, 0.43, 0.88, q, (1.22, m, 0.18), (1.87, d, 0.14))
    cedar(195.9, 2.52, 0.57, 0.79, v, (1.07, z, 0.16), (1.59, o, 0.14))
    cedar(199.88, 1.92, 0.64, 0.72, z, (0.83, v, 0.15), (1.18, m, 0.13))
    cedar(202.79, 1.54, 0.58, 0.63, q, (0.66, m, 0.12), (1.04, d, 0.12))
    human(
        204.08,
        10.47,
        -0.22,
        0.89,
        b,
        (3.55, one, 0.92),
        (6.45, n, 0.8),
        vowels=(0.02, 0.22, 0.04),
        r=3.5,
    )

    # Without a beat, the high singer rocks between two centres.
    high(
        219.21,
        15.66,
        0.07,
        0.84,
        n,
        (5.14, q, 1.09),
        (8.83, v, 0.64),
        (10.8, s, 0.81),
        (11.76, v, 0.48),
        vowels=(0.02, 0.11, 0.31, 0.58, 0.37, 0.12),
        a=3.39,
        r=3.42,
    )
    high(237.45, 7.98, -0.13, 0.93, o, (1.84, z), (3.45, s), (5.73, q, 0.85), a=0.89)
    high(247.84, 5.73, -0.19, 0.86, v, (2.34, s), (3.19, o), a=0.72)
    high(
        255.39,
        17.84,
        0.1,
        1.03,
        2 * M,
        (2.98, 2 * d, 0.53),
        (6.84, 2 * n, 1.04),
        (12.34, o, 0.94),
        vowels=(0.14, 0.42, 0.61, 0.39, 0.19, 0.04),
        a=2.03,
        r=4.69,
    )

    # The returning singer counts four, the pipe counts five. A third
    # participant carries the shared high note over the shifting accents.
    human(298.83, 7.69, -0.42, 1, v / 2, (3.98, one), (5.04, d), (6.03, m))
    cedar(302.19, 6.76, 0.41, 0.84, v, (1.45, m), (2.47, d), (4.61, one), (6.04, q))
    human(307.42, 6.49, -0.43, 0.97, b, (2.01, d), (3.66, q), (4.65, m))
    high(
        310.37, 11.23, -0.06, 0.69, v, (4.11, o, 0.67), (8.43, z, 0.63), a=2.93, r=3.26
    )
    cedar(312.44, 4.31, 0.48, 0.85, q, (2.09, m), (2.84, d, 0.19), (3.45, m, 0.16))
    human(315.69, 6.34, -0.38, 1.04, one, (2.04, v / 2), (3.37, b), (4.33, d))
    cedar(318.27, 6.19, 0.39, 0.86, m, (1.85, v), (3.69, z), (4.82, s), (5.4, v, 0.15))
    human(323.42, 8.11, -0.39, 0.86, d, (3.88, one), (4.68, b), (6.37, v / 2))
    high(324.83, 10.13, -0.09, 0.83, z, (1.78, o), (4.76, 2 * d), (6.33, o), (8.11, s))
    cedar(327.87, 5.82, 0.45, 0.79, v, (0.94, s), (1.82, o), (3.02, v), (4.56, q))
    human(331.12, 8.03, -0.44, 0.86, one, (3.9, d), (4.87, M), (5.89, h))
    cedar(334.51, 5.18, 0.45, 0.9, h, (1.82, v), (2.73, d), (3.89, M))
    high(336.6, 9.61, -0.08, 0.85, s, (2.33, h), (3.29, v), (5.21, o), (7.26, 2 * d))
    human(339.53, 7.11, -0.34, 0.89, v / 2, (2.63, b), (3.61, d), (4.79, one))
    cedar(343.83, 8.01, 0.41, 0.77, v, (1.33, s), (2.56, o), (4.06, s), (6.13, h))
    high(
        347.44, 10.4, -0.26, 0.83, 2 * M, (3.72, 2 * d), (4.69, o), (5.36, s), (8.31, v)
    )
    human(347.59, 8.19, -0.49, 0.87, M, (2.67, h), (3.99, v), (5.08, d), (6.82, b))
    cedar(352.07, 5.93, 0.49, 0.83, s, (1.39, o), (2.72, v), (3.31, h), (4.6, M))
    human(355.29, 10.19, -0.35, 0.94, v / 2, (3.91, one), (4.8, d), (6.99, q))
    high(357.91, 9.8, 0.12, 0.89, v, (2.42, s), (3.24, o), (4.67, 2 * d), (6.85, 2 * n))
    cedar(359.11, 6.63, 0.43, 0.79, M, (3.33, h), (4.14, v), (4.94, q))

    # A wider choir gathers around the upper neighbour, abandons it.
    human(
        364.44,
        11.99,
        -0.59,
        0.74,
        q / 2,
        (6.67, v / 2, 0.86),
        (8.54, b, 0.74),
        a=2.53,
        r=2.91,
    )
    high(368.08, 9.92, 0.51, 0.76, s, (2.86, v, 0.71), (6.27, q, 0.45))
    high(371.46, 11.59, -0.34, 0.72, 2 * d, (2.13, o), (4.42, s), (8.83, v), r=3.39)
    human(373.66, 9.01, 0.24, 0.74, one, (3.22, d), (6.31, M))
    cedar(379.22, 7.99, 0.06, 0.89, o, (1.71, v), (4.03, q), (5.66, M))
    human(385.19, 7.88, -0.44, 0.89, v / 2, (2.91, b), (4.56, one))
    high(
        388.9, 13.41, 0.21, 0.97, v, (3.62, o), (6.39, 2 * n, 0.77), (9.21, 2 * d, 0.48)
    )
    high(392, 8.78, -0.46, 0.73, q, (2.45, M), (4.27, d))
    human(393.41, 9.28, 0.44, 0.75, b, (2.92, one), (5.42, v / 2))

    # Now each carries only one part of the gesture.
    cedar(400.66, 5.41, -0.36, 0.93, v, (3.98, M), (4.61, q, 0.13))
    human(403.82, 6.08, 0.36, 0.9, one, (1.64, b), (2.71, v / 2))
    high(407.11, 6.4, 0.1, 0.91, o, (3.51, s), (4.78, v))
    human(409.88, 9.03, 0.46, 0.89, v / 2, (4.03, one), (5.26, M), (6.57, d))
    cedar(414.43, 4.69, -0.48, 0.8, q, (1.92, v), (3.01, o))
    high(418.54, 9.4, 0.13, 1, o, (5.71, 2 * n, 0.66), (7.15, o, 0.65))
    cedar(422.99, 6.3, -0.38, 0.76, q, (2.57, M), (3.81, d), (4.89, one))
    human(427.96, 11.19, 0.31, 0.93, b, (3.53, v / 2), (7.99, one, 0.81))
    high(431.18, 11.14, -0.15, 0.89, v, (4.73, q), (6.31, M), (7.78, v))
    cedar(
        439.33,
        12.83,
        -0.14,
        0.95,
        v,
        (2.53, M),
        (4.67, n, 0.68),
        (9.88, one, 0.78),
        air=[
            (1.69, 0.56),
            (3.17, 0.71),
            (5.31, 0.59),
            (8.29, 0.87),
            (9.71, 0.61),
            (10.4, 0.73),
        ],
    )
    cedar(
        454.16,
        9.1,
        0.05,
        0.57,
        one,
        (2.32, b, 0.73),
        (4.16, one, 0.64),
        air=[(0.96, 0.38), (2.4, 0.61), (4.33, 0.73), (6.62, 0.27)],
    )


def tide():
    e.IR(
        solo,
        seconds=6.23,
        decay=1.31,
        delay=0.074,
        cutoff=2850,
        wet=0.72,
        width=0.34,
        seed=287,
    )
    orbit = e.bed("orbit")
    arc = [
        (0, 0.5),
        (13, 0.52),
        (28, 0.4),
        (46, 0.51),
        (70, 0.46),
        (110, 0.38),
        (138, 0.34),
        (173, 0.46),
        (201, 0.35),
        (215, 0.49),
        (234, 0.32),
        (245, 0.38),
        (259, 0.51),
        (276, 0.31),
        (289, 0.27),
        (305, 0.42),
        (330, 0.44),
        (361, 0.55),
        (382, 0.34),
        (408, 0.48),
        (447, 0.38),
        (465, 0.54),
        (477, 0.53),
        (480, 0),
    ]
    for j in range(480):
        sl = slice(j * SR, (j + 1) * SR)
        t = j + np.arange(SR) / SR
        fold = np.interp(t, *zip(*arc))[:, None]
        mix[sl] = orbit[sl] * fold + solo[sl] + boat[sl] * 1.45
    e.print_mix(out, mix)


def notes():
    e.info(
        out,
        "The Oars Take Different Water",
        "One long pull, two quick flicks, then the oar clears the water. The players keep that stroke even as their tempos drift apart.",
        [
            "Water drum made from a half gourd",
            "Net of dry seeds",
            "Water displaced by the drum",
        ],
        [
            (
                0,
                "Push off",
                "Water drum and Silk Moth",
                "The first hollow strike starts a long pull. Two lighter taps come from the other side.",
            ),
            (
                13.7,
                "The open reach",
                "Cedar pipe alone",
                "The pipe waits through the first stroke, climbs over the next and falls back to a low note.",
            ),
            (
                49.4,
                "A different destination",
                "Baritone and cedar pipe",
                "The singer takes the pipe’s last low note and heads up. The pipe keeps interrupting from above.",
            ),
            (
                111.47,
                "Crosscurrent",
                "Upper and lower singers",
                "Listen for the upper voice’s quick leaps against the slower pulse of the seed net.",
            ),
            (
                166.2,
                "Slipping away",
                "Cedar pipe and baritone",
                "As the gaps between drum strokes shrink, the pipe runs out of breath. The baritone holds longer and longer.",
            ),
            (
                219.21,
                "The far buoy",
                "Upper singer alone",
                "Listen for the stroke stretched into a long song and two short replies. The plucks swell backwards.",
            ),
            (
                278,
                "In the hull",
                "Water drum and seeds",
                "The low drum returns on its own. Fingertips roll around the rim.",
            ),
            (
                298.83,
                "Four against five",
                "Baritone, cedar pipe and upper singer",
                "The drum on the right takes five strokes in the time the left one takes four. A high voice hangs over both.",
            ),
            (
                364.44,
                "Both banks",
                "Four singers and cedar pipe",
                "Two pairs of voices open out across the water. The pipe enters between them as they fall away.",
            ),
            (
                400.66,
                "One boat",
                "Cedar pipe and both singers",
                "Each player takes a different part of the same slow stroke.",
            ),
            (
                439.33,
                "Coasting",
                "Cedar pipe alone",
                "The last long pull holds just above home until the two taps let it settle.",
            ),
        ],
    )


if __name__ == "__main__":
    hull()
    e.IR(boat, seconds=3.2, decay=0.74, wet=0.53, seed=457)
    crossings()
    tide()
    notes()
