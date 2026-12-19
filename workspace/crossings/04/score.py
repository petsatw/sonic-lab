"""The Sky Turns Inside Out — a murmuration for pipe, singers and hinged wood."""

from pathlib import Path
import sys
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ensemble as e

SR = e.SR
R = e.R
out = e.folder(__file__)
tau = 2 * np.pi
dice = np.random.default_rng(405227)
U = dice.uniform
L = 2 ** (110 / 1200)
F = 1.5
Q = 4 / 3
W = 8 / 9
J = 9 / 8
Z = 7 / 8
X = 11 / 8
Y = 13 / 8


def ease(x):
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(x, 0, 1))


def line(t, knots):
    x, y = np.asarray(knots).T
    return np.interp(t, x, y)


def seconds(d):
    return np.arange(round(d * SR)) / SR


def flutter(t, *bands):
    # Correlated turbulent air centered at the wing edge and the box cavity.
    f = np.fft.rfftfreq(len(t), 1 / SR)
    p = sum(a * np.exp(-0.5 * ((f - c) / w) ** 2) for c, w, a in bands)
    z = np.fft.irfft(np.fft.rfft(dice.normal(size=len(t))) * p, n=len(t))
    return z / z.std()


def wing(start, pan, power, size=1, side=1):
    # Hinge clicks twice as a short feathered wooden vane snaps shut.
    t = seconds(size * 0.57)
    u = t / size
    g = flutter(t, (434 / size, 196 / size, 0.8), (1270 / size, 472 / size, 1), (4200 / size, 1481 / size, 0.26))
    flap = ease(u / 0.054) * np.exp(-(((u - 0.084) / 0.064) ** 2))
    brush = (flap + 0.45 * ease((u - 0.132) / 0.06) * np.exp(-(((u - 0.197) / 0.069) ** 2))) * g
    y = 0.17 * brush
    for idx, (k, p) in enumerate([(0.087, 0.97), (0.149, 0.53), (0.170, 0.20)]):
        v = np.maximum(u - k, 0)
        f = R * (1 + 0.043 * idx) * U(0.79, 1.06)
        r = ease(v / 0.006)
        for ratio, mag, decay in (
            (0.78, 0.6, 0.043),
            (1.49, 0.82, 0.073),
            (3.38, 0.53, 0.042),
            (7.56, 0.35, 0.022),
            (12.3, 0.17, 0.013),
        ):
            y += r * mag * p * np.sin(tau * f * ratio * v * (1 + 0.08 * np.exp(-v / 0.013))) * np.exp(-v / decay)
    e.add(sky, start, y * ease((0.57 - u) / 0.105), power * 0.74, np.clip(pan + side * 0.82 * (u - 0.11), -0.94, 0.94))


def vane(start, d, side, level, root, rates):
    # Slow flapping membrane. The pressure stretches it sharp on every pass.
    t = seconds(d)
    u = t / d
    omega = tau * np.cumsum(line(u, rates)) / SR
    pressure = (0.55 + 0.45 * np.sin(omega)) ** 2.2
    env = ease(u / 0.24) * ease((1 - u) / 0.28)
    freq = root * R * (1 + 0.037 * pressure + 0.007 * np.sin(omega * 0.38))
    ph = tau * np.cumsum(freq) / SR
    wood = np.sin(ph) + 0.36 * np.sin(2 * ph + pressure) + 0.35 * np.sin(3 * ph - 0.51) + 0.17 * np.sin(5 * ph + 0.3)
    rumble = flutter(t, (168, 66, 1), (345, 128, 0.57), (1135, 315, 0.082))
    y = env * ((0.19 + 0.72 * pressure) * wood + rumble * (0.027 + 0.22 * pressure))
    e.add(sky, start, y, level, side * (0.45 * np.sin(tau * (u - 0.25)) + 0.29 * np.cos(omega)))


def gust(start, d, n, side, power, curve=1):
    for i in range(n):
        u = i / (n - 1)
        v = u**curve
        wing(start + v * d, side * (0.73 - 1.46 * v), power * U(0.48, 1) * (0.47 + 0.53 * np.sin(np.pi * v)), U(0.62, 1.36), -side)


def bed():
    # Keep a very distant stable horizon. The foreground orbit tilts in
    # parallel with the singers, then comes to a standstill in midair.
    orbit = e.bed("orbit")
    anchor = [
        (0, 0.52),
        (17, 0.22),
        (55, 0.09),
        (73, 0.07),
        (147, 0.025),
        (225, 0.09),
        (230, 0.21),
        (245, 0.18),
        (262, 0.025),
        (312, 0.04),
        (325, 0.18),
        (392, 0.11),
        (451, 0.14),
        (466, 0.51),
        (480, 0.59),
    ]
    speed = [
        (0, 1),
        (53, 1),
        (65, J),
        (140, J),
        (155, 0.75),
        (225, 0.75),
        (232, 0.49),
        (247, 0.5),
        (261, Z),
        (310, Z),
        (325, 1),
        (480, 1),
    ]
    tilt = [
        (0, 0.12),
        (22, 0.34),
        (38, 0.24),
        (57, 0.41),
        (93, 0.35),
        (117, 0.27),
        (132, 0.24),
        (154, 0.25),
        (171, 0.44),
        (184, 0.21),
        (218, 0.36),
        (225, 0.23),
        (229, 0),
        (236, 0),
        (246, 0.23),
        (254, 0.34),
        (283, 0.22),
        (303, 0.39),
        (324, 0.33),
        (348, 0.30),
        (386, 0.25),
        (415, 0.42),
        (436, 0.27),
        (452, 0.52),
        (467, 0.18),
        (476, 0),
    ]
    cursor = 0
    for s in range(0, 480, 4):
        t = seconds(4) + s
        pos = cursor + np.cumsum(line(t, speed))
        cursor = pos[-1]
        pos -= 1
        k = pos.astype(int)
        i = slice(s * SR, (s + 4) * SR)
        shifted = orbit[k] + (orbit[k + 1] - orbit[k]) * (pos - k)[:, None]
        mix[i] = orbit[i] * line(t, anchor)[:, None] + shifted * line(t, tilt)[:, None]
    # Both original pluck groups take flight. As the wind turns, sustained
    # sympathetic tails lead into quick backwards attacks.
    silk = e.bed("silk")

    def thread(at, a, b, rate, vol, pan=0):
        t = seconds((b - a) / abs(rate))
        pos = (a + rate * t if rate > 0 else b + rate * t) * SR
        k = pos.astype(int)
        wave = silk[k] + (silk[k + 1] - silk[k]) * (pos - k)[:, None]
        e.add(mix, at, wave, vol * ease(t / 0.55) * ease((t[-1] - t) / 1.5), pan)

    thread(0, 0, 30, 1, 0.92)
    thread(24.8, 30, 58, 1, 0.71)
    thread(42, 4, 21, 1.5, 0.47, 0.46)
    thread(61, 3, 30, J, 0.70, -0.32)
    thread(85, 31, 58, J, 0.53, 0.26)
    thread(106, 4, 30, 2 * J, 0.56, 0.51)
    thread(113, 31, 55, -2 * J, 0.51, -0.51)
    thread(121, 10, 29, 1.5 * J, 0.58, -0.25)
    thread(136, 37, 56, -0.75, 0.53, 0.34)
    thread(159, 3, 30, 0.75, 0.57, -0.15)
    thread(184, 30, 58, 0.75, 0.78, 0.32)
    thread(202, 16, 30, 1.5, 0.45, -0.32)
    thread(213, 4, 22, -1.5, 0.72, 0.13)
    thread(249, 39, 57, -1.75, 0.67, 0.51)
    thread(259, 3, 30, Z, 0.61, 0.19)
    thread(280, 32, 56, -1.75, 0.52, -0.39)
    thread(293, 31, 56, Z, 0.69, -0.32)
    thread(315, 16, 30, 2, 0.65, 0.45)
    thread(323, 3, 29, 1, 0.84, -0.22)
    thread(346, 30, 58, 1, 0.58, 0.24)
    thread(370, 4, 26, F, 0.66, 0.37)
    thread(384, 17, 30, -2, 0.59, -0.51)
    thread(393, 4, 32, 1, 0.60, -0.31)
    thread(422, 32, 58, 1, 0.67, 0.29)
    thread(447, 3, 33, 1, 1)


def plumage():
    wing(11.7, -0.45, 0.104, 1.31)
    wing(13.3, -0.30, 0.068, 1)
    wing(13.64, -0.22, 0.05, 0.81)
    vane(13, 9, 1, 0.050, 0.375, [(0, 1), (1, 3.7)])
    gust(27, 3.4, 8, -1, 0.071, 0.72)
    gust(41, 5.4, 9, 1, 0.052, 0.84)
    gust(46.7, 6.4, 22, -1, 0.07, 0.78)
    vane(47, 13, -1, 0.065, 0.25, [(0, 1.33), (0.38, 4.7), (1, 0.72)])
    gust(73.7, 1.2, 5, 1, 0.054, 1.22)
    wing(86.3, 0.62, 0.082, 0.84)
    gust(96, 3, 4, -1, 0.059, 0.92)
    gust(106, 7, 17, 1, 0.065, 0.72)
    gust(111, 8, 24, -1, 0.059, 1.6)
    gust(118, 9, 16, 1, 0.067, 1.4)
    vane(123, 14, -1, 0.064, 0.375, [(0, 5), (0.51, 1.5), (0.75, 2.1), (1, 0.78)])
    gust(129, 6, 13, -1, 0.069, 1.35)
    wing(138.6, 0.32, 0.089, 1.34)
    vane(141, 13, 1, 0.087, 0.25, [(0, 0.82), (0.51, 5), (1, 2.5)])
    wing(152.5, -0.48, 0.100, 1.55)
    vane(161, 12, -1, 0.071, 0.28125, [(0, 1.2), (0.75, 1.73), (1, 5)])
    wing(171.8, 0.47, 0.076, 1.76)
    wing(172.8, -0.25, 0.055, 1.49)
    vane(185, 17, 1, 0.041, 0.375, [(0, 1.6), (0.45, 3), (1, 4)])
    gust(204, 5, 13, 1, 0.059, 0.6)
    gust(213.6, 11, 23, -1, 0.068, 0.7)
    gust(220, 5, 21, 1, 0.05, 1.42)
    vane(215, 11, -1, 0.072, 0.375, [(0, 1.56), (1, 5.5)])
    wing(229, 0.11, 0.078, 1.71)
    wing(248, -0.25, 0.065, 0.93)
    wing(254, 0.53, 0.061, 1.05)
    gust(260, 8, 15, -1, 0.072, 0.68)
    gust(273.7, 4, 8, 1, 0.066, 1.12)
    vane(281, 12, 1, 0.084, Z * 0.375, [(0, 1.6), (0.42, 3.99), (1, 1.3)])
    gust(292.3, 3, 5, -1, 0.075, 1.42)
    gust(300, 5, 15, 1, 0.072, 0.78)
    vane(304, 17, 1, 0.065, Z * 0.25, [(0, 5.3), (0.51, 1.9), (1, 1)])
    gust(317, 4, 7, -1, 0.079, 1.29)
    wing(331, 0.35, 0.088, 1.1)
    gust(342, 5.4, 10, -1, 0.067, 0.61)
    vane(346, 17, -1, 0.067, 0.25, [(0, 1), (0.51, 2.3), (1, 3.43)])
    gust(357, 5, 14, 1, 0.068, 1.02)
    gust(364.6, 8, 17, -1, 0.056, 0.93)
    gust(372, 8, 20, 1, 0.07, 0.68)
    vane(380, 17, 1, 0.071, 0.375, [(0, 1.5), (0.51, 3.6), (1, 5.33)])
    gust(387, 8, 18, 1, 0.06, 0.66)
    gust(389, 9, 23, -1, 0.067, 0.87)
    gust(398, 9, 13, 1, 0.071, 1.52)
    wing(412, -0.47, 0.072, 1.3)
    wing(414, -0.49, 0.068, 1.4)
    vane(419, 14, 1, 0.041, 0.25, [(0, 4), (1, 0.57)])
    wing(446, 0.17, 0.073, 1.22)
    wing(448, 0.18, 0.036, 1.39)


seeds = {}


def say(kind, at, d, pan, level, root, moves=(), shape=(0.10, 0.72, 0.08), attack=1.3, release=1.8, tag=None, hold=0.89):
    path = [(0, root)]
    for x, ratio, *window in moves:
        w = window[0] if window else (0.18 if kind == "p" else 0.43)
        assert x > path[-1][0] and x + w <= d, (at, x, w, d)
        path.extend([(x, path[-1][1]), (x + w, ratio)])
    if kind == "p":
        flow = list(zip(np.linspace(0, d, len(shape)), shape))
        take = e.pipe(path, flow)
    else:
        take = e.sing(
            d, path, scale=1.093 if kind == "u" else 0.88, vowels=shape, attack=min(attack, d * 0.37), fade=min(release, d * 0.41)
        )
    if tag:
        a = round(hold * SR)
        b = round((moves[0][0] if moves else d - 0.25) * SR)
        core = take[a:b].mean(axis=1)
        assert len(core) > 0.5 * SR
        seeds[tag] = (root, core / np.std(core))
    e.add(cast, at, take, level, pan)


def score():
    # A single startled bird. Insert the rest *inside* the rising fourth.
    p, u, b = "p", "u", "b"
    say(
        p,
        17.3,
        7.8,
        -0.28,
        0.094,
        F,
        [(2.4, 2, 0.23), (3.22, 2 * W), (5.2, F, 0.47)],
        (0.1, 0.62, 0.59, 0.86, 0.48, 0.19),
        tag="first",
    )
    say(p, 26, 1.3, -0.13, 0.077, 2 * W, [(0.63, 2)], (0.27, 0.81, 0.57, 0.08))
    say(p, 30.3, 5.3, 0.14, 0.095, 2 * L, [(1.8, 2, 0.45), (3.23, F, 0.19)], (0.05, 0.62, 0.37, 0.86, 0.12))
    say(
        p,
        37.1,
        9.4,
        0.33,
        0.09,
        Q,
        [(1.1, F), (1.6, 2, 0.26), (2.2, F, 0.27), (4.15, 2, 0.47), (6.42, 2 * J, 0.52)],
        (0.09, 0.77, 0.46, 0.37, 0.89, 0.62, 0.27, 0.04),
    )
    say(p, 48.2, 3.3, 0.39, 0.073, 2 * J, [(1.42, 2.5, 0.18), (1.83, 2 * Q), (2.33, 3)], (0.1, 0.64, 0.93, 0.33, 0.03))

    # A question nobody finishes. The alto must supply the top of the jump.
    say(b, 60.3, 9.3, 0.37, 0.122, J * 0.75, [(3.85, J * W), (5.4, J, 1.05)], (0.08, 0.43, 0.78, 0.31), 2.1, 1.4, "foot", 2.12)
    say(u, 68, 5.6, -0.42, 0.111, J * Q, [(1.9, J * F), (3.3, J * 1.25)], (0.05, 0.36, 0.85, 0.11), 0.67, 1.2)
    say(
        b,
        72.9,
        10.4,
        0.42,
        0.114,
        J * Z,
        [(2.9, J, 0.23), (3.72, J * Z, 0.29), (4.35, J * 0.75, 0.26), (7.4, J * 0.625, 0.62)],
        (0.24, 0.58, 0.11, 0.83, 0.19),
    )
    say(u, 78.7, 3.5, -0.20, 0.112, J * F, [(1.24, J * 1.75, 0.34)], (0.3, 0.86, 0.14), 0.46, 1.2)
    say(
        u,
        83.1,
        10.9,
        -0.28,
        0.122,
        J * 2,
        [(3.8, J * 1.75, 0.73), (6.53, J * Y, 0.68), (8.28, J * F)],
        (0.02, 0.68, 0.87, 0.32, 0.1),
        1.6,
        2.8,
        "head",
        2.1,
    )
    say(b, 86.6, 4, 0.32, 0.108, J * 0.5, [(1.46, J * 0.75)], (0.23, 0.69, 0.49), 0.52, 0.86)
    say(b, 91.2, 8.5, 0.53, 0.111, J * 0.625, [(2.5, J * 0.75, 0.83), (5.8, J * Z)], (0.08, 0.25, 0.66, 0.21))
    say(u, 95.3, 3.6, -0.52, 0.112, J * X, [(1.64, J * F, 0.27)], (0.16, 0.87, 0.09), 0.45, 0.95)
    say(b, 100.8, 7.1, 0.24, 0.11, J, [(1.7, J * W, 0.34), (3.5, J * 0.75, 0.8)], (0.1, 0.67, 0.16))
    say(
        u,
        101.4,
        12,
        -0.17,
        0.114,
        J * 1.25,
        [(2.4, J * X, 0.71), (6.2, J * F, 0.3), (7.9, J * 2)],
        (0.1, 0.66, 0.81, 0.23, 0.09),
        1.5,
        3.8,
    )

    # A high flock among the plucks. Two short splinters draw long shadows.
    say(p, 119, 4.2, 0.17, 0.083, J * 3, [(1, J * 2.5), (1.42, J * 2), (2.2, J * 1.75)], (0.07, 0.88, 0.37, 0.12))
    say(
        p,
        129.6,
        7.9,
        -0.31,
        0.103,
        J * X,
        [(2.2, J * F), (2.63, J * X), (3.1, J * 1.25, 0.24), (5.34, J, 0.47)],
        (0.17, 0.56, 0.73, 0.31, 0.85, 0.13),
    )

    # The earth turns. A bass soliloquy an octave below the first call.
    say(
        b,
        149.8,
        12.5,
        -0.08,
        0.143,
        0.5625,
        [(4.4, 0.75, 1.25), (8.8, 0.75 * W, 0.65)],
        (0.18, 0.54, 0.85, 0.17, 0.04),
        2.4,
        2.8,
        "earth",
        2.6,
    )
    say(
        b,
        164,
        6.4,
        -0.22,
        0.125,
        0.5,
        [(1.84, 0.75 * 0.75, 0.74), (3.15, 0.75, 0.27), (4.25, 0.75 * 0.75, 0.26)],
        (0.04, 0.83, 0.53, 0.12),
        1.14,
        2,
    )
    say(b, 173.6, 9.7, -0.37, 0.132, 0.75 * Z, [(3.3, 0.75, 1.3), (6, 0.75 * L, 0.84)], (0.06, 0.29, 0.82, 0.28, 0.03), 1.4, 2.8)

    # Counterpoint peels away from that single throat. Last ascent freezes.
    say(
        b,
        180,
        14.3,
        0.35,
        0.09,
        0.75 * F,
        [(4.3, 0.75 * Q, 0.65), (7.8, 0.75 * 1.25, 0.47), (10.2, 0.75)],
        (0.05, 0.84, 0.33, 0.08),
        2.9,
        3.4,
    )
    say(u, 185.3, 12.6, -0.52, 0.10, 1.5, [(4.4, 1.5 * J, 0.71), (8.2, 1.5 * 1.25, 0.46)], (0.06, 0.36, 0.88, 0.13), 2.5, 3.4)
    say(
        p,
        190.6,
        8.3,
        0.57,
        0.079,
        0.75 * 1.75,
        [(1.67, 1.5, 0.27), (3.1, 1.5 * Q, 0.35), (5.1, 1.5 * 1.25, 0.9)],
        (0.08, 0.78, 0.34, 0.82, 0.11),
    )
    say(
        b,
        192,
        13.8,
        -0.32,
        0.098,
        0.75 * Z,
        [(3.5, 0.75 * 0.75, 0.85), (7.9, 0.75 * 0.5, 1.06)],
        (0.17, 0.65, 0.77, 0.16),
        2.9,
        2.7,
    )
    say(
        u,
        197,
        12.2,
        0.21,
        0.097,
        1.5 * F,
        [(2.2, 1.5 * X), (3.6, 1.5 * 1.25), (7.2, 1.5 * J, 0.62), (9.12, 1.5)],
        (0.14, 0.47, 0.85, 0.11),
    )
    say(
        b,
        200,
        16.3,
        0.52,
        0.084,
        0.75 * 1.25,
        [(4.6, 0.75 * F), (9.4, 0.75), (12.34, 0.75 * J)],
        (0.03, 0.74, 0.30, 0.72, 0.08),
        2.1,
        2.8,
    )
    say(
        u,
        205,
        14.1,
        -0.62,
        0.086,
        0.75 * F,
        [(3.4, 1.5, 0.57), (5.2, 1.5 * J), (9.3, 1.5 * X, 0.71)],
        (0.08, 0.53, 0.76, 0.33, 0.14),
        2.8,
        2.4,
    )
    say(
        p,
        207,
        8.9,
        -0.12,
        0.082,
        1.5 * 1.25,
        [(1.08, 1.5 * J), (1.51, 1.5 * 1.25), (3.4, 1.5 * F, 0.25), (6.7, 1.5 * 1.75, 0.52)],
        (0.13, 0.52, 0.34, 0.67, 0.84, 0.11),
    )
    say(
        b,
        209.5,
        17,
        0.04,
        0.091,
        0.75 * 0.75,
        [(4.23, 0.75 * Z, 0.78), (7.5, 0.75, 1.25)],
        (0.02, 0.26, 0.91, 0.32, 0.05),
        2.2,
        1.7,
    )
    say(
        u,
        214.6,
        11.8,
        0.44,
        0.090,
        1.5 * J,
        [(2.3, 1.5 * 1.25), (5.1, 1.5 * X), (7.9, 1.5 * F, 0.72)],
        (0.12, 0.63, 0.88, 0.16),
        1.3,
        1.4,
    )
    say(u, 217.3, 9, -0.37, 0.098, 1.5 * 1.75, [(3.52, 1.5 * 2, 1.34)], (0.03, 0.61, 0.86, 0.05), 3, 1.36)

    # One note remains in the air. Slide the upper neighbor very slowly.
    say(p, 234, 12, 0.05, 0.092, 2 * L, [(5.5, 2, 2.85)], (0.02, 0.34, 0.49, 0.81, 0.39, 0.22, 0.05), tag="ice", hold=3)
    say(p, 248, 7, -0.17, 0.084, 2, [(1.67, F, 0.66), (3.12, Q), (4.1, F, 0.39)], (0.06, 0.72, 0.68, 0.21, 0.15))

    # The two protagonists throw single syllables at one another.
    say(u, 257.3, 6.5, 0.47, 0.13, Z * F, [(1.6, Z * 2), (4, Z * F)], (0.06, 0.44, 0.89, 0.26), 1.67, 1.16)
    say(p, 262.5, 3.1, -0.4, 0.098, Z * X, [(0.84, Z * 1.25), (1.29, Z * J)], (0.02, 0.77, 0.71, 0.14))
    say(u, 265.1, 2.7, 0.56, 0.125, Z, [(1.1, Z * J, 0.25)], (0.08, 0.92, 0.21), 0.29, 0.69)
    say(p, 267.4, 1.65, -0.51, 0.105, Z * F, [(0.57, Z * X)], (0.16, 0.95, 0.31))
    say(u, 268.9, 1.93, 0.43, 0.106, Z * Y, [(0.64, Z * 1.75, 0.24)], (0.08, 0.8, 0.21), 0.32, 0.72)
    say(p, 270.7, 5.4, -0.46, 0.082, Z * 2, [(1.2, Z * Y), (1.73, Z * X), (3.5, Z * F)], (0.13, 0.81, 0.71, 0.13))
    say(u, 274.1, 8, 0.19, 0.117, Z * 1.25, [(2.7, Z * J), (4.9, Z, 1.2)], (0.13, 0.79, 0.29, 0.03))
    say(p, 279.4, 1.6, -0.24, 0.085, Z * F, (), (0.13, 0.95, 0.17))
    say(p, 282.3, 1.6, -0.07, 0.09, Z * 1.75, (), (0.13, 0.95, 0.17))
    say(p, 284.5, 1.4, 0.21, 0.085, Z * Y, (), (0.13, 0.95, 0.17))
    say(u, 286, 8.7, -0.34, 0.118, Z * 1.75, [(3.4, Z * 2, 0.48), (5.6, Z * 2.5, 0.41)], (0.07, 0.36, 0.86, 0.19))
    say(p, 291.5, 8.3, 0.47, 0.102, Z * X, [(2.5, Z * F, 0.42), (5, Z * Y, 0.63)], (0.14, 0.42, 0.86, 0.22, 0.09))
    say(u, 296, 9.5, -0.41, 0.09, Z * 2.5, [(1.3, Z * 2), (3.7, Z * 1.75, 0.86), (6.1, Z * F, 0.71)], (0.09, 0.79, 0.56, 0.14))

    # Baritone and low pipe set off in opposite directions.
    say(b, 314.8, 11.2, 0.38, 0.119, 0.75, [(3.8, W, 0.78), (7.8, 1, 0.63)], (0.08, 0.47, 0.82, 0.15), 2.6, 2.6)
    say(p, 322.2, 6, -0.4, 0.096, 2, [(1.4, 2 * W), (2.65, F, 0.46), (4.28, Q, 0.46)], (0.1, 0.65, 0.77, 0.17))
    say(b, 327, 7, 0.33, 0.123, Q, [(2.6, 1.25), (4, L, 0.61)], (0.08, 0.57, 0.91, 0.24))
    say(
        p,
        332.5,
        10,
        -0.23,
        0.108,
        1,
        [(2, L), (3.3, Q, 0.51), (6.1, F), (6.5, Q), (7.4, 1.25, 0.6)],
        (0.09, 0.67, 0.29, 0.79, 0.44, 0.08),
    )
    say(b, 338, 10.2, 0.34, 0.11, 0.625, [(2.7, 0.75, 0.73), (5.2, Z, 0.7), (7.5, 1)], (0.24, 0.58, 0.89, 0.21))

    # All three fly in different meters, breaking into the full harmonic fan.
    say(
        u,
        344.7,
        13.8,
        -0.37,
        0.105,
        1.25,
        [(2.62, F), (5.61, 2, 0.87), (9.5, 2 * J, 0.51)],
        (0.06, 0.37, 0.82, 0.36, 0.09),
        2.2,
        2.7,
    )
    say(p, 350.2, 4.1, 0.28, 0.079, 1.75, [(0.82, F), (1.57, 1.25), (2.17, J, 0.35)], (0.09, 0.89, 0.43, 0.22))
    say(b, 352, 12.2, 0.15, 0.096, 0.75, [(4, 0.625, 0.76), (6.2, 0.5, 0.59), (10, 0.75, 0.56)], (0.25, 0.83, 0.39, 0.08), 1.6, 1.9)
    say(p, 356.8, 8.1, 0.49, 0.083, 1.25, [(2.45, X), (3.4, F), (5.2, Y), (6, 1.75)], (0.09, 0.62, 0.37, 0.88, 0.23))
    say(u, 361, 11.5, -0.43, 0.106, 2.5, [(3.3, 2 * J, 0.78), (7.5, 2, 1.07)], (0.08, 0.67, 0.81, 0.12), 1.9, 3.5)
    say(b, 364.2, 7.8, -0.05, 0.097, 1, [(1.52, J), (3.8, 1.25, 0.65), (6.1, F, 0.36)], (0.04, 0.68, 0.33, 0.84, 0.16))
    say(
        p,
        369.3,
        9.8,
        0.53,
        0.082,
        2 * X,
        [(1.67, 2.5), (3.3, 2.25), (4.71, 2), (7.1, 1.75, 0.26)],
        (0.16, 0.86, 0.39, 0.75, 0.32, 0.13),
    )
    say(b, 374, 13.7, -0.25, 0.111, 0.75, [(4.25, Z, 0.56), (8.45, 1, 1.11)], (0.19, 0.68, 0.83, 0.36, 0.1), 2.1, 2.7)
    say(u, 377.2, 12.4, 0.18, 0.105, F, [(2.9, 2, 0.61), (5.2, 2.25), (8.3, 2.5, 0.71)], (0.12, 0.65, 0.85, 0.16), 2.4, 2.67)
    say(
        p,
        383.1,
        8.7,
        -0.54,
        0.085,
        2,
        [(1.36, 2.5), (1.94, 2.25), (3.54, 2 * X, 0.42), (5.7, 3, 0.56)],
        (0.12, 0.71, 0.36, 0.82, 0.17),
    )
    say(b, 388, 11.6, 0.53, 0.101, 1.25, [(2.46, J, 0.62), (6.2, 1, 0.63)], (0.07, 0.78, 0.29, 0.09))
    say(
        u,
        392.6,
        13.7,
        -0.34,
        0.104,
        2 * F,
        [(2.84, 2.5, 0.81), (6, 2.25, 0.84), (9.2, 2, 1.3)],
        (0.06, 0.31, 0.85, 0.22, 0.07),
        2.4,
        3.41,
    )

    # The lowest singer catches the last particle and sings it home.
    say(b, 409, 13, 0.15, 0.129, 1, [(4.73, 0.75, 0.72), (8.3, W, 0.76)], (0.04, 0.49, 0.89, 0.09), 3, 3.6)
    say(b, 424.5, 5, 0.03, 0.106, 0.75, [(1.34, Z), (2.71, 1, 0.83)], (0.07, 0.81, 0.26), 0.9, 1.3)
    say(b, 432.1, 16, 0, 0.132, L, [(6.04, 1, 2.22)], (0.08, 0.61, 0.86, 0.47, 0.29, 0.02), 2.4, 5.38)


def flight(start, d, source, ratios, side, power, rate=13, size=0.24, bend=1, focus=0.22):
    # Many independent copies of a single held vowel or pipe fingering.
    # One leading bird, then the rest spilling across an ever wider arc.
    # The aperture closes where the swarm must hand a note back to a player.
    root, core = seeds[source]
    n = max(4, round(rate * d))
    for i in range(n):
        u = (i + U(0.08, 0.92)) / n
        v = u**bend
        mixpos = 0.5 - 0.5 * np.cos(np.pi * v)
        span = np.sin(np.pi * v)
        scatter = focus * span
        index = np.clip(round((len(ratios) - 1) * (mixpos + dice.normal() * 0.54 * scatter)), 0, len(ratios) - 1)
        ratio = ratios[index]
        f = (ratio / root) * np.exp2(dice.normal() * span * (6 + 29 * scatter) / 1200)
        dur = min(size * U(0.52, 1.48), 0.96 * (len(core) - 2) / SR / f)
        t = seconds(dur)
        w = t / dur
        width = U(-0.75, 0.75) * (scatter + 0.05) * 0.13
        place = U(0, len(core) - dur * SR * f - 2)
        loc = place + SR * f * t * (1 + width * (1 - w))
        k = loc.astype(int)
        y = core[k] + (core[k + 1] - core[k]) * (loc - k)
        if dice.random() < 0.46:
            y = y[::-1]
        swing = side * (0.73 * np.cos(v * np.pi) + 0.18 * np.sin(v * 3 * tau))
        pan = np.clip(swing + dice.normal() * (0.13 + scatter), -0.95, 0.95)
        level = power * (span**0.64) * U(0.54, 1.12) * np.sqrt(3 / (rate * size)) * (1 + 0.27 * np.sin(v * 6 * tau + 0.15))
        e.add(flock, start + v * d, y * np.sin(np.pi * w) ** 1.73, level, pan)


def chirrup(start, source, notes, side, power, spacing):
    # In a close pass the flock briefly resolves into individual calls.
    root, core = seeds[source]
    for j, pitch in enumerate(notes):
        u = j / (len(notes) - 1)
        d = spacing * U(1.24, 2.12)
        t = seconds(d)
        v = t / d
        loc = (len(core) - 1) * 0.09 + SR * (pitch / root) * t * (1 - 0.052 * (1 - v) ** 2)
        k = loc.astype(int)
        grain = core[k] + (core[k + 1] - core[k]) * (loc - k)
        level = power * U(0.68, 1.16) * (0.45 + 0.55 * np.sin(np.pi * u))
        y = grain * ease(v / 0.31) * ease((1 - v) / 0.68)
        e.add(flock, start + j * spacing * (1 + 0.14 * u), y, level, side * (0.78 - 1.56 * u))


def murmur():
    flight(25, 5, "first", [F, 2 * W, F], -1, 0.013, 6, 0.19)
    flight(34, 7, "first", [F, 2, 2 * L, 2], 1, 0.016, 10, 0.29)
    flight(41.7, 14, "first", [2, 2 * J, 2.5, 3, 2 * J, 2.5, 3, 4, 4 * J], -1, 0.046, 17, 0.23, 0.95, 0.27)
    flight(49, 14, "first", [3, 4, 3, 2 * J, F, J], 1, 0.035, 22, 0.33, 1.46, 0.48)
    flight(74, 8, "foot", [J * 0.75, J, J * 1.25, J], 1, 0.024, 14, 0.34)
    flight(87.4, 9, "head", [2 * J, 3 * J, 2 * J, J * 1.75], -1, 0.026, 19, 0.23, 0.66)
    flight(99, 12, "foot", [J * 0.75, J, J * 1.25, J * F], 1, 0.022, 12, 0.38)
    flight(106, 14, "head", [J * F, J * 2, J * F, J * 2, J * 2.5, J * 3, J * 4], -1, 0.041, 19, 0.23, 1.26, 0.21)
    flight(113, 14, "first", [J * 3, J * 2.5, J * 3, J * 2, J * F], 1, 0.037, 25, 0.18, 0.67, 0.37)
    flight(117.7, 11, "head", [J * 2, J * 2.5, J * 2, J * 4, J * 3], -1, 0.031, 16, 0.13)
    flight(123.5, 8, "foot", [J, J * 0.75, J * 0.625, J * 0.75, J], -1, 0.030, 17, 0.46)
    flight(132, 14, "first", [J * F, J, J * 1.25, J, J * 0.75, 0.75], -1, 0.041, 13, 0.38, 0.73)
    flight(144, 13, "foot", [J * 0.75, 0.75, 0.75 * W, 0.75 * 0.75], 1, 0.032, 19, 0.37)
    flight(162, 11.7, "earth", [0.5625, 0.75, 0.5625], -1, 0.036, 18, 0.47, 1.5)
    flight(180, 14, "earth", [0.75, 0.75 * J, 0.75 * 1.25, 0.75 * F], 1, 0.025, 16, 0.31)
    flight(196, 15, "head", [1.5, 1.5 * J, 1.5 * 1.25, 1.5 * X, 1.5 * F], -1, 0.033, 18, 0.36)
    flight(202.7, 16, "first", [1.5, 1.5 * 1.25, 1.5 * F, 1.5 * 1.75, 3, 1.5 * F], 1, 0.028, 26, 0.14)
    flight(212, 14, "head", [1.5 * F, 1.5 * 1.75, 3, 3 * J, 3 * 1.25, 3 * X, 3 * F], -1, 0.041, 24, 0.27, 1.23, 0.32)
    flight(216.6, 10, "earth", [0.75, 0.75 * 1.25, 0.75 * F, 1.5], 1, 0.04, 18, 0.44)
    flight(221, 5.5, "first", [4.5, 3, 1.5, 1.5], 1, 0.045, 29, 0.22, 1.4, 0.07)
    flight(241, 13, "ice", [2 * L, 2 * L, 2, 2, 2], 1, 0.028, 18, 0.31, 1.44, 0.1)
    flight(251.5, 14, "ice", [2, F, Q, 1, Z, 2 * Z], -1, 0.034, 14, 0.33)
    flight(270, 7, "ice", [2 * Z, 3 * Z, 2 * Z], -1, 0.024, 16, 0.15)
    flight(278, 11, "head", [Z * 1.75, Z * 2.5, Z * 3, Z * 4], 1, 0.035, 16, 0.23)
    flight(286, 9, "foot", [Z, Z * 1.25, Z, Z * 0.75], -1, 0.031, 14, 0.4)
    flight(293, 14, "ice", [Z * 3, Z * 2.5, Z * X, Z * 2.5, Z * 2, Z * 1.75], 1, 0.039, 23, 0.16, 1.3, 0.53)
    flight(301, 15, "head", [Z * 1.75, Z * 1.25, Z, 1], -1, 0.042, 25, 0.42, 0.67)
    flight(310, 11, "earth", [0.5, 0.625, 0.75, 1], 1, 0.034, 23, 0.34)
    flight(331, 8, "foot", [0.75, 1, J, Q], 1, 0.023, 16, 0.26)
    flight(341, 13, "first", [1.25, F, 1.75, 2, 2.25], -1, 0.032, 17, 0.31)
    flight(350, 13, "ice", [2, 2.5, 2, 3, 4], 1, 0.030, 15, 0.31, 0.73)
    flight(359, 12, "foot", [0.75, 1, J, 1.25, F], 1, 0.033, 18, 0.28)
    flight(367, 16, "head", [F, 1.75, 2, J * 2, 2.5, X * 2, 3, Y * 2], -1, 0.034, 22, 0.21, 0.74, 0.39)
    flight(379, 14, "ice", [3, 2.5, 2, 2.5, 3, 4, 5, 4.5], 1, 0.035, 21, 0.14)
    flight(386, 14, "first", [2, 2.5, 3, 4, 3, 2.5, 2], -1, 0.037, 17, 0.25)
    flight(391, 14, "head", [4.5, 4, 3, 2.5, 2, 1.5, 1], 1, 0.047, 26, 0.21, 1.35, 0.28)
    flight(397, 14, "foot", [1.5, 1.25, J, 1], -1, 0.046, 21, 0.37, 0.95, 0.19)
    flight(400, 13, "earth", [0.5, 0.75, 1], 1, 0.034, 15, 0.51, 0.85, 0.08)
    flight(429, 16, "foot", [1, L, L, 1], -1, 0.023, 10, 0.38, 1.23, 0.10)

    chirrup(27.3, "first", [F, 2, 2 * W, 2, F], 1, 0.017, 0.125)
    chirrup(41.97, "first", [2 * J, 2.5, 3, 2 * J, 3, 4, 3], -1, 0.022, 0.096)
    chirrup(52.4, "first", [3, 4, 4 * J, 3, 4, 4 * J, 5, 4 * J, 3], 1, 0.023, 0.109)
    chirrup(80, "head", [2 * J, 3 * J, 2 * J, 3 * J], -1, 0.017, 0.176)
    chirrup(109, "head", [2 * J, 3 * J, 4 * J, 3 * J, 2 * J, 3 * J], 1, 0.028, 0.119)
    chirrup(112.2, "first", [2 * J, 3 * J, 2 * J, 3 * J, 2 * J, 3 * J, 4 * J], -1, 0.027, 0.097)
    chirrup(118, "head", [4 * J, 3 * J, 4 * J, 3 * J, 2 * J], 1, 0.023, 0.158)
    chirrup(134.8, "first", [J * F, J * 2, J * 2.5, J * F, J * 2, J * F], 1, 0.022, 0.155)
    chirrup(209, "head", [1.5 * F, 1.5 * 1.75, 3, 3 * J, 3 * 1.25], -1, 0.021, 0.141)
    chirrup(217.3, "first", [3, 2.25, 3, 3 * J, 3.75, 3 * F, 3 * J], 1, 0.028, 0.108)
    chirrup(224.1, "head", [4.5, 3.75, 3, 2.25, 1.5], -1, 0.026, 0.157)
    chirrup(254.2, "ice", [2 * Z, 2 * Z, 3 * Z], -1, 0.024, 0.181)
    chirrup(265.7, "ice", [2 * Z, 2.5 * Z, 3 * Z, 2 * Z], 1, 0.019, 0.096)
    chirrup(284.7, "head", [2 * Z, 2.5 * Z, 2 * Z, 3 * Z, 3.5 * Z], 1, 0.022, 0.147)
    chirrup(296.2, "ice", [2 * Z, 3 * Z, 2 * Z, 3.5 * Z, 2.5 * Z, 3 * Z, 2 * Z, 2.5 * Z], -1, 0.028, 0.135)
    chirrup(342, "first", [F, 2, F, 2, 2 * J], -1, 0.022, 0.143)
    chirrup(366.3, "head", [2.5, 2 * X, 3, 3.5, 3, 4], 1, 0.022, 0.166)
    chirrup(378.4, "ice", [2.5, 2 * X, 3, Y * 2, 3, 3.5, 4, 4.5, 5], 1, 0.025, 0.119)
    chirrup(390, "first", [2, 3, 4, 5, 4, 3, 4, 2.5, 3], -1, 0.027, 0.115)
    chirrup(394.7, "head", [4, 3, 2.5, 2, 3, 2.5, 2, 1.5], 1, 0.026, 0.144)
    chirrup(402.1, "foot", [1, 1.25, F, 1.25, J, 1], -1, 0.025, 0.147)


def finish():
    e.IR(cast, seconds=5.4, decay=1.58, delay=0.059, cutoff=3340, wet=0.72, width=0.56, seed=495)
    e.IR(flock, seconds=4.8, decay=1.26, delay=0.092, cutoff=4180, wet=0.7, width=0.69, seed=162)
    e.IR(sky, seconds=2.8, decay=0.69, delay=0.036, cutoff=3010, wet=0.42, width=0.49, seed=712)
    for s in range(0, 480, 4):
        i = slice(s * SR, (s + 4) * SR)
        t = seconds(4) + s
        stop = line(t, [(0, 1), (226.6, 1), (227.79, 0.04), (231, 0.04), (233, 1)])
        distance = line(
            t,
            [
                (0, 0.91),
                (24, 0.88),
                (44, 0.98),
                (61, 0.74),
                (84, 0.80),
                (110, 0.75),
                (123, 0.85),
                (139, 0.82),
                (155, 0.68),
                (178, 0.87),
                (193, 0.76),
                (212, 0.81),
                (225, 0.86),
                (232, 1),
                (252, 0.87),
                (265, 0.84),
                (302, 0.75),
                (322, 0.73),
                (348, 0.78),
                (374, 0.83),
                (380, 0.71),
                (401, 0.76),
                (414, 0.75),
                (427, 0.79),
                (437, 0.69),
                (449, 0.82),
            ],
        )
        mix[i] *= line(
            t,
            [
                (0, 1),
                (33, 1.13),
                (58, 1.17),
                (78, 1.24),
                (95, 1.18),
                (118, 1.39),
                (147, 1.19),
                (179, 1.23),
                (216, 1.17),
                (228, 1),
                (250, 1),
                (263, 1.22),
                (295, 1.11),
                (318, 1.24),
                (359, 1.20),
                (399, 1.14),
                (425, 1.27),
                (443, 1.19),
                (450, 1),
            ],
        )[:, None]
        mix[i] += (cast[i] * distance[:, None] + flock[i]) * stop[:, None] + sky[i]
    mix[: 3 * SR] *= ease(seconds(3) / 2.8)[:, None]
    mix[-6 * SR :] *= ease((5.9 - seconds(6)) / 5.9)[:, None]
    e.print_mix(out, mix)


def notes():
    e.info(
        out,
        "The Sky Turns Inside Out",
        "A single call breaks into a flock. The wings change direction together, even as the singers pull apart. The flock gathers again in one throat.",
        ["Hinged wooden wing", "Spinning bass membrane", "Grains of cedar pipe and sung vowels"],
        [
            (
                0,
                "The first wingbeat",
                "Cedar pipe alone",
                "A wing snaps shut before the first call. The pipe keeps trying to finish a rising fourth.",
            ),
            (
                41.7,
                "Taking flight",
                "Pipe and its fragments",
                "The top note scatters into hundreds of tiny notes above the plucks.",
            ),
            (
                60.3,
                "Across the wind",
                "Lower and upper singers",
                "The upper voice finishes the climbing phrase. The lower voice changes its mind and descends.",
            ),
            (
                106,
                "A flock of vowels",
                "Voices dissolving into pipe",
                "A cloud of sung fragments moves against the plucked strings. Two pipe calls cut through.",
            ),
            (
                149.8,
                "Beneath the flock",
                "Low singer alone",
                "The opening fourth returns down low, over the slow flex of a wooden membrane.",
            ),
            (
                180,
                "The turn",
                "Choir and cedar pipe",
                "The lower voice divides and the new parts climb at different speeds. Listen for the sudden stop.",
            ),
            (229, "Motionless", "Cedar pipe alone", "A single knock, then the upper neighbor hangs in the air before it settles."),
            (
                257.3,
                "Trading places",
                "Upper singer and pipe",
                "They trade increasingly short syllables, then swap sides across the stereo field.",
            ),
            (
                314.8,
                "The air lifts",
                "Lower singer and pipe",
                "The singer ascends as the pipe descends. They cross over the returning plucks.",
            ),
            (344.7, "All the wings", "Both singers and pipe", "The three lines keep their own time as the flock rises above them."),
            (
                397,
                "One throat",
                "Flock into a single lower singer",
                "Fragments arrive at the same pitch from above and below. The last voice leans on the note the pipe held in midair.",
            ),
        ],
    )


if __name__ == "__main__":
    cast = e.bus(out, "cast")
    score()
    mix = e.bus(out, "floor")
    bed()
    sky = e.bus(out, "sky")
    plumage()
    flock = e.bus(out, "flock")
    murmur()
    finish()
    notes()
