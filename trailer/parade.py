"""Animate Pip and the band. Run with the rendered WAV and destination MP4."""

from PIL import Image, ImageDraw, ImageFont
from math import sin, cos, pi, exp
from functools import lru_cache
import subprocess
import sys

S, FPS = 2, 24
ink, paper, gold = "#17273E", "#FFF4D8", "#FFBE26"
red, aqua, sea = "#F75542", "#7CE2CA", "#088784"
rose, lilac, blue = "#FFA5AA", "#BBABFA", "#475BC4"
white = "#FFFEF6"
tau = 2 * pi


def ease(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


def line(points, c=ink, w=5):
    d.line(
        [(round(x * S), round(y * S)) for x, y in points],
        c,
        round(w * S),
        joint="curve",
    )


def poly(points, c, edge=ink, w=5):
    d.polygon([(round(x * S), round(y * S)) for x, y in points], c)
    if edge:
        line(points + [points[0]], edge, w)


def box(x, y, w, h, r, c, edge=ink, b=5):
    d.rounded_rectangle(
        (x * S, y * S, (x + w) * S, (y + h) * S),
        radius=r * S,
        fill=c,
        outline=edge,
        width=round(b * S),
    )


def dot(x, y, a, c, edge=None, b=5, v=None):
    h = a if v is None else v
    d.ellipse(
        ((x - a) * S, (y - h) * S, (x + a) * S, (y + h) * S), c, edge, round(b * S)
    )


@lru_cache(None)
def font(size, style):
    return ImageFont.truetype(
        "/System/Library/Fonts/Avenir Next.ttc", size * S, index=style
    )


def text(x, y, s, size=57, c=ink, style=8):
    d.text((round(x * S), round(y * S)), s, c, font=font(size, style), anchor="mm")


def star(x, y, r, c):
    poly(
        [
            (
                x + cos(i * pi / 4) * r * (0.29 if i % 2 else 0.78),
                y + sin(i * pi / 4) * r * (0.29 if i % 2 else 1),
            )
            for i in range(8)
        ],
        c,
        None,
    )


def note(x, y, s, c, edge=ink):
    line(
        [(x + 15 * s, y), (x + 15 * s, y - 72 * s), (x + 36 * s, y - 58 * s)],
        edge,
        8 * s,
    )
    dot(x, y, 22 * s, c, edge, 4 * s, 17 * s)


def bird(x, y, s=1, coat=gold, hat=red, eye=True, flying=False):
    # The feet alternate in contact with the ground. The head lags the step.
    ph = tau * t
    if not flying:
        y -= s * abs(sin(ph)) * 16

    def pt(u, v):
        return (x + u * s, y + v * s)

    def oval(u, v, a, h, c, b=ink, w=5):
        dot(*pt(u, v), s * a, c, b, w * s, h * s)

    def shape(points, c):
        poly([pt(*p) for p in points], c, ink, 5 * s)

    def pen(points, c=ink, w=6):
        line([pt(*p) for p in points], c, w * s)

    for k in [-1, 1]:
        u = 24 * k
        v = u + k * 30 * cos(ph)
        h = 15 * abs(sin(ph)) - max(0, 32 * k * sin(ph))
        if flying:
            pen([(u, -58), (u - 21, -14), (u + 2, -16)], w=9)
        else:
            pen([(u, -57), (v, h), (v + 25, h - 2)], w=9)
    shape([(-66, -105), (-158, -146), (-144, -95), (-163, -95), (-91, -57)], hat)
    oval(0, -119, 105, 96, coat)
    oval(26, -175, 85, 86, coat)
    oval(7, -140, 86, 82, coat, None)
    oval(27, -90, 56, 52, paper, None)
    shape([(82, -182), (145, -162 - 6 * sin(2 * ph)), (89, -144)], "#FF8230")
    pen([(94, -164), (132, -162)], w=4)
    oval(50, -191, 28, 34, white)
    if eye and (t + 0.38) % 3.1 > 0.13:
        oval(58, -190, 12, 17, ink, None)
        oval(62, -196, 4, 5, white, None)
    else:
        pen([(36, -188), (49, -194), (63, -188)], w=5)
    oval(9, -156, 17, 11, red, None)
    flap = 13 * sin(ph - 0.17) if not flying else -45 + 89 * sin(5 * ph)
    shape(
        [
            (-6, -115),
            (-61, -145 + (flap * 0.52 if flying else 0)),
            (-123, -136 + flap),
            (-88, -84 + flap),
            (-42, -72 + (flap * 0.44 if flying else 0)),
            (-14, -82),
        ],
        "#F98A2B",
    )
    for i in range(2):
        pen(
            [
                (-95 + i * 18, -116 + flap),
                (-70 + i * 18, -99 + flap * (0.68 if flying else 1)),
            ],
            w=4,
        )
    tilt = sin(ph - 0.8) * 6
    shape([(-46, -245), (-36 + tilt, -313), (40 + tilt, -309), (59, -239)], hat)
    pen([(-40, -268), (50, -263)], paper, 10)
    oval(16, -242, 79, 12, hat)
    oval(5 + tilt, -317, 15, 15, hat)
    star(*pt(4, -288), 12 * s, gold)


def landscape(speed=48, night=False):
    for i in range(7):
        x = ((i * 253 - t * speed * 0.35) % 1660) - 187
        y = 480 + sin(i * 14) * 60
        dot(x, y + 194, 236, blue if night else aqua, v=193)
        for j in range(3):
            dot(
                x + 32 * j - 20,
                y + 35 + 8 * (j % 2),
                6,
                lilac if night else paper,
                v=14,
            )
    box(-10, 541, 1300, 189, 0, sea, None)
    box(-10, 593, 1300, 147, 0, "#F6A13E" if not night else "#394594", None)
    for i in range(19):
        x = (i * 79 - t * speed) % 1480 - 99
        y = 619 + i % 3 * 37
        line([(x, y), (x + 34, y)], gold if not night else lilac, 6)
        if i % 3 == 0:
            line([(x, 591), (x, 545)], ink, 4)
            for j in range(5):
                dot(
                    x + cos(tau * j / 5) * 12,
                    545 + sin(tau * j / 5) * 12,
                    9,
                    rose if night else white,
                )
            dot(x, 545, 7, ink)


def banner(y):
    pts = [(i * 40, y + 45 * sin(pi * i / 16)) for i in range(33)]
    line(pts, ink, 4)
    for i in range(0, 32, 2):
        a, b = pts[i], pts[i + 2]
        poly(
            [a, b, (a[0] + 41 + 8 * sin(4 * t + i), a[1] + 61)],
            [red, gold, sea, rose][i // 2 % 4],
            ink,
            3,
        )


def cedar(x, y, s):
    # Three hollow wooden pipes, with the holes closing in sequence.
    for i in range(3):
        a = x + (i - 1) * s * 89
        h = s * (221 + i * 52 + 12 * sin(4 * pi * t - i))
        box(a - 39 * s, y - h, 78 * s, h, 35 * s, "#CC5B2E", ink, 5 * s)
        box(a - 30 * s, y - h + 10 * s, 30 * s, h - 28 * s, 15 * s, "#FE9950", None)
        dot(a, y - h, 39 * s, gold, ink, 5 * s, 17 * s)
        dot(a, y - h, 23 * s, ink, v=8 * s)
        for j in range(3):
            dot(
                a,
                y - h + (43 + j * 40) * s,
                11 * s,
                ink if int(4 * t + i) % 3 <= j else paper,
                ink,
                3 * s,
            )
    box(x - 147 * s, y - 65 * s, 294 * s, 36 * s, 11 * s, gold, ink, 5 * s)
    for i in range(3):
        n = (t + i / 3) % 1
        star(
            x + s * (i - 1) * 92,
            y - (235 + i * 52 + 80 * n) * s,
            s * (21 - 15 * n),
            red,
        )


def gong(x, y, s):
    dot(x, y, 207 * s, "#B65D29", ink, 7 * s, 155 * s)
    dot(x, y - 14 * s, 207 * s, gold, ink, 7 * s, 151 * s)
    for j in [184, 161, 113, 59]:
        dot(
            x,
            y - 15 * s,
            j * s,
            "#F09430" if j == 59 else None,
            "#B35925",
            4 * s,
            0.72 * j * s,
        )
    dot(x - 13 * s, y - 29 * s, 22 * s, paper, v=10 * s)
    for j in range(6):
        q = (t * 2 + j * 0.16) % 1
        a = x + s * (j - 2.5) * 53
        b = y + s * (41 + sin(j * 12) * 46)
        dot(a, b, s * 21, "#B35925", v=s * 8)
        b -= s * (19 + 4 * q * (1 - q) * (50 + j * 13))
        dot(a, b, 23 * s, white, ink, 4 * s)
        dot(a + 4 * s, b + 4 * s, 13 * s, aqua)
        dot(a - 6 * s, b - 6 * s, 7 * s, white)


def tar(x, y, s):
    def p(u, v):
        return (x + u * s, y + v * s)

    h = 58 * abs(sin(pi * t))
    for i in [-1, 1]:
        box(
            *p(i * 78 - 31, -311 + h),
            62 * s,
            128 * s,
            13 * s,
            red if i < 0 else blue,
            ink,
            5 * s,
        )
        box(*p(i * 78 - 31, -218 + h), 62 * s, 39 * s, 9 * s, paper, ink, 4 * s)
    box(*p(-109, -323 + h), 218 * s, 60 * s, 19 * s, gold, ink, 5 * s)
    line([p(-77, -294 + h), p(77, -294 + h)], ink, 6 * s)
    pts = []
    for i in range(-190, 191, 2):
        a = sin(i * 0.048 + 3 * t) ** 10
        b = (1 - abs(i) / 195) ** 0.53
        pts.append(
            p(i, -b * (54 + (0.4 + 0.6 * abs(sin(4 * t + i * 0.02))) * a * (161 - h)))
        )
    poly(pts + [p(159, 35), p(-159, 35)], ink)
    line(
        [p(i, 7 * sin(i * 0.066 + 6 * t) - 11) for i in range(-150, 151, 3)],
        aqua,
        5 * s,
    )
    for i in range(5):
        dot(*p(i * 66 - 132, -94 + 39 * sin(6 * t + i)), 8 * s, ink)
    box(*p(-194, 20), 388 * s, 42 * s, 17 * s, sea, ink, 5 * s)


def ice(x, y, s):
    def p(a, b):
        return (x + a * s, y + b * s)

    poly(
        [
            p(-190, -50),
            p(-100, -160),
            p(100, -136),
            p(199, -40),
            p(155, 96),
            p(-44, 161),
            p(-175, 104),
        ],
        blue,
        ink,
        6 * s,
    )
    poly(
        [
            p(-190, -50),
            p(-100, -160),
            p(100, -136),
            p(199, -40),
            p(102, 62),
            p(-55, 80),
            p(-175, 32),
        ],
        aqua,
        ink,
        6 * s,
    )
    for i in range(6):
        a = tau * i / 6 - 0.19
        length = 1 if t >= 17 else ease((t - 16) * 6)
        pts = [p(0, -45)]
        for j in range(1, 6):
            b = a + 0.13 * (-1) ** j
            pts.append(p(j * 32 * cos(b) * length, j * 20 * sin(b) * length - 45))
        line(pts, ink, 5 * s)
        line(
            [pts[2], p(93 * cos(a + 0.54) * length, 65 * sin(a + 0.54) * length - 45)],
            white,
            6 * s,
        )
        q = (t * 2 + 0.06 * i) % 1
        star(*p(193 * cos(a), 141 * sin(a) - 60 - 66 * q), s * (22 - 16 * q), white)


def cursor(x, y):
    poly(
        [
            (x, y),
            (x + 7, y + 58),
            (x + 21, y + 44),
            (x + 35, y + 70),
            (x + 49, y + 63),
            (x + 35, y + 37),
            (x + 56, y + 35),
        ],
        white,
        ink,
        5,
    )


def choices(u):
    for k in range(2):
        x = 473 + k * 370
        pick = int(u >= 2) == k
        box(x, 231, 326, 264, 38, ink)
        box(x - 7, 222, 326, 264, 38, [aqua, gold][k] if pick else paper, ink, 6)
        text(x + 155, 438, ["Slide down", "Leap up"][k], 35)
        for j, n in enumerate(([0, 1, 2, 1.6, 1, 0.5, 0], [0, 1, 2, 1, 2, 3])[k]):
            onset = (
                [0, 0.285, 0.5, 0.79, 1, 1.275, 1.5],
                [0, 0.285, 0.5, 1, 1.285, 1.5],
            )[k][j]
            active = pick and 0 <= u % 2 - onset < 0.24
            note(
                x + 34 + 40 * j,
                371 - 25 * n - 14 * int(active),
                0.59,
                red if active else white,
            )
    cursor(615 + 371 * ease((u - 1.45) * 2), 470 - 21 * sin(u * pi))
    if u > 3.2:
        star(1150, 239, 48, red)


def pads(u):
    keys = [1, 3, 4, 3, 2, 1, 1, 1, 3, 2, 1, 1, 0]
    times = [0, 0.275, 0.5, 0.8, 1, 1.5, 2, 2.275, 2.5, 3, 3.275, 3.5, 3.775]
    i = sum(u >= a for a in times) - 1
    x = 530 + keys[i] * 132
    box(455, 247, 680, 273, 47, ink)
    for j, c in enumerate([red, gold, aqua, rose, lilac]):
        y = 281 + 24 * (j == keys[i])
        box(480 + j * 132, y, 103, 190, 30, c, None)
        note(524 + j * 132, y + 116, 0.74, paper)
    for j in range(max(0, i - 4), i + 1):
        star(
            530 + keys[j] * 132, 280 - (u - times[j]) * 110, 18, [red, sea, blue][j % 3]
        )
    cursor(x, 387 + 20 * exp(-14 * (u - times[i])))


def score(u, copy=False):
    top = 252 if copy else 192
    names = ["Cedar Pipe", "Pearl Tide", "Tar Mirror", "Rime Rift"]
    w = 305 if copy else 184
    start = 548 if copy else 400
    box(
        start - 238,
        top - 20,
        w * (2 if copy else 4) + 271,
        280 if copy else 335,
        33,
        ink,
    )
    for k, name in enumerate(names[: 3 if copy else 4]):
        y = top + 76 * k
        text(start - 122, y + 34, name, 27, paper, 0)
        for j in range(2 if copy else 4):
            x = start + j * w
            box(x, y, w - 6, 67, 12, "#30435A", None)
            if copy and not k and j:
                if u < 1:
                    continue
                a = ease(u - 1)
                x = start + a * w
                y -= 92 * sin(pi * a)
            box(
                x,
                y,
                w - 6,
                67,
                12,
                [aqua, gold, lilac, rose][k],
                paper if copy and not k else None,
                4,
            )
            if k == 0:
                if copy:
                    melody = [(0, 0), (0.57, 1), (1, 2), (2, 1), (2.57, 2), (3, 3)]
                else:
                    melody = [
                        [(0, 0), (0.57, 1), (1, 2), (1.58, 1.5)],
                        [(0, 1), (0.55, 0.5), (1, 0)],
                        [(0, 0.5), (0.55, 1.5), (1, 2.5)],
                        [(0, 2), (0.55, 1.5), (1, 0.5), (1.55, 0)],
                    ][j]
                for onset, pitch in melody:
                    box(
                        x + 6 + onset * (w - 12) / (4 if copy else 2),
                        y + 46 - 11 * pitch,
                        28,
                        10,
                        5,
                        ink,
                        None,
                    )
                continue
            for i in range(7):
                h = [
                    (0, 1, 2, 1, 2, 3, 3),
                    (1, 0, 3, 1, 1, 0, 3),
                    (0, 0, 1, 2, 2, 0, 1),
                    (1, 1, 2, 2, 1, 1, 0),
                ][k][i]
                box(
                    x + 10 + i * (w - 20) / 7,
                    y + 46 - 11 * h,
                    (w - 20) / 7 - 4,
                    10,
                    5,
                    ink,
                    None,
                )
    pos = start + u * w * (0.5 if copy else 1)
    line([(pos, top - 3), (pos, top + (224 if copy else 298))], white, 5)
    poly([(pos - 11, top - 12), (pos + 11, top - 12), (pos, top + 4)], white, None)
    if copy:
        a = ease(u - 1)
        cursor(start + 122 + a * w, top + 33 - 92 * sin(pi * a))


def frame(seconds):
    global d, t
    t = seconds
    i, u = divmod(t, 4)
    i = int(i)
    bg = [paper, paper, rose, aqua, ink, paper, paper, rose, paper, gold, gold, ink][i]
    pic = Image.new("RGB", (1280 * S, 720 * S), bg)
    d = ImageDraw.Draw(pic)
    if i == 0:
        landscape(65)
        x = 270 + 64 * u
        bird(x, 597, 1.16)
        if u < 2:
            text(640, 108, "Pip had three notes.", 76)
        else:
            text(640, 128, "And a parade in mind.", 68)
            banner(-23)
        for j in range(3):
            age = u - 0.26 - 0.5 * j
            if age < 0:
                continue
            w = ease(age * 2.7)
            note(
                x + 155 + (98 + 137 * j) * w,
                416 - 42 * j * w + 14 * sin(6 * t - j),
                0.5 + w * 1.18,
                [red, sea, blue][j],
            )
            if age < 0.6:
                star(x + 216 + 137 * j, 355 - 57 * j, 35 * (1 - age / 0.6), gold)
    elif i <= 4:
        landscape(15, i == 4)
        c = paper if i == 4 else ink
        titles = [
            "",
            "Which sound could sing it?",
            "Could marbles keep the beat?",
            "Pip wanted a wiggly bass.",
            "And a great big CRACK!",
        ]
        text(640, 89, titles[i], 65, c)
        name = ["", "Cedar Pipe", "Pearl Tide", "Tar Mirror", "Rime Rift"][i]
        box(232, 173, 311, 65, 32, c, None)
        text(387, 205, name, 32, bg, 0)
        bird(372 + 15 * sin(t * 3), 584, 0.93)
        s = 0.94 + 0.053 * abs(sin(tau * t))
        if i == 1:
            cedar(884, 551, s)
        if i == 2:
            gong(887, 385, s * 1.12)
        if i == 3:
            tar(884, 500, s * 1.06)
        if i == 4:
            ice(885, 393, s * 1.15)
        for k in range(3):
            q = (t * 0.8 + k / 3) % 1
            note(
                542 + 79 * q,
                450 - 157 * q + 8 * k,
                0.75 - 0.27 * q,
                gold if i == 4 else red,
                c,
            )
        for j in range(6):
            star(
                871 + cos(j * 1.14) * 293,
                366 + sin(j * 1.14) * 193,
                14 + 6 * sin(j + t * 6),
                c,
            )
    elif i <= 7:
        landscape(13)
        bird(157 if i == 7 else 219, 590, 0.84 if i == 7 else 0.94)
        text(
            640,
            89,
            [
                "Pip tried two endings.",
                "“My turn to play!”",
                "“Let’s do that bit twice!”",
            ][i - 5],
            68,
        )
        if i == 5:
            choices(u)
        if i == 6:
            pads(u)
        if i == 7:
            score(u, True)
    elif i == 8:
        landscape(30)
        text(640, 90, "Each sound got a part.", 66)
        score(u)
        bird(147, 645, 0.49)
        for j in range(6):
            note(
                282 + j * 165, 611 + 16 * sin(t * 6 + j), 0.64, [gold, red, rose][j % 3]
            )
    elif i < 11:
        landscape(196)
        banner(8)
        text(
            640,
            168,
            "Here comes the parade!" if i == 9 else "All from three little notes.",
            65,
        )
        for j, f in enumerate([cedar, gong, tar, ice]):
            x = 395 + 219 * j + 18 * sin(3 * t + j)
            y = 530 - 13 * abs(sin(tau * t + 1.2 * j))
            box(x - 79, y - 32, 158, 47, 14, red, ink, 5)
            line([(x - 54, y), (x - 54, 574), (x + 54, 574), (x + 54, y)], ink, 6)
            for k in (-1, 1):
                dot(x + k * 54, 574, 23, red, ink, 5)
                dot(x + k * 54 + 8 * cos(9 * t), 574 + 8 * sin(9 * t), 6, paper)
            f(x, y - [8, 85, 39, 73][j], 0.48 if j != 0 else 0.59)
            note(x - 20, 294 + 14 * sin(6 * t + j), 0.73, [red, sea, blue, rose][j])
        bird(154, 592, 0.85)
    else:
        for j in range(24):
            x, y = (71 + j * 287) % 1280, (125 + j * 67) % 700
            if 260 < x < 1040 and 170 < y < 555:
                continue
            star(x, y, 13 + 8 * sin(5 * t + j), [aqua, rose, gold][j % 3])
        for j in range(3):
            note(
                535 + j * 100,
                221 - 19 * j + 9 * sin(t * 5 + j),
                1,
                [red, aqua, gold][j],
                paper,
            )
        text(640, 338, "Sonic Laboratory", 105, paper)
        text(640, 440, "What would you play?", 48, aqua, 0)
        bird(630, 680 + 279 * (1 - ease(u - 0.7)), 0.55, eye=u < 2.94 or u > 3.34)
    return pic.resize((1280, 720), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    if len(sys.argv) == 2:
        sheet = Image.new("RGB", (1280, 720))
        for i in range(15):
            f = frame(
                [1.8, 2.9, 5, 9, 13, 17, 21, 23.5, 25, 29.5, 31, 34, 37, 41, 47][i]
            )
            sheet.paste(f.resize((320, 180)), (i % 4 * 320, i // 4 * 180))
        sheet.crop((0, 0, 1280, 720)).save(sys.argv[1])
    else:
        enc = subprocess.Popen(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "rawvideo",
                "-pixel_format",
                "rgb24",
                "-video_size",
                "1280x720",
                "-framerate",
                str(FPS),
                "-i",
                "pipe:0",
                "-i",
                sys.argv[1],
                "-c:v",
                "libx264",
                "-crf",
                "17",
                "-preset",
                "fast",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "224k",
                "-movflags",
                "+faststart",
                sys.argv[2],
            ],
            stdin=subprocess.PIPE,
        )
        with enc.stdin as pipe:
            for n in range(FPS * 48):
                pipe.write(frame(n / FPS).tobytes())
        sys.exit(enc.wait())
