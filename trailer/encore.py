"""Composite the filmed instrument, player and arrangement shots at 24 fps."""

import subprocess
import sys
from pathlib import Path
from math import pi, sin, cos
from PIL import Image, ImageDraw
import parade as p


def fly(points, n):
    for (a, x, y), (b, X, Y) in zip(points, points[1:]):
        if a <= n <= b:
            t = (n - a) / (b - a)
            m = p.ease(t)
            return x + (X - x) * m, y + (Y - y) * m - min(67, (b - a) * 2.6) * sin(
                pi * t
            )


def shot(root, i, n):
    p.t = 48 + (i * 96 + n) / 24
    u = n / 24
    part = n // 2 * 2
    view = Image.open(root / f"{i}-{part:03}.jpg")
    # A slow camera move keeps the instrument under the beak.
    if i == 0:
        top = 90
        path = [
            (0, 619, 504),
            (10, 727, 337),
            (20, 807, 412),
            (36, 936, 337),
            (51, 336, 335),
            (59, 934, 451),
            (65, 985, 388),
            (78, 773, 355),
            (96, 1099, 202),
        ]
        impacts = [10, 51, 59, 78]
    elif i == 1:
        top = 42 + 99 * p.ease((n - 51) / 39)
        path = [
            (0, 508, 244),
            (9, 457, 371),
            (18, 518, 299),
            (36, 275, 451),
            (50, 462, 360),
            (68, 501, 459),
            (92, 604, 707),
            (96, 626, 690),
        ]
        impacts = [9, 36, 68, 92]
    elif n < 56:
        top = 23 + 66 * p.ease((n - 24) / 31)
        path = [
            (0, 247, 207),
            (10, 536, 324),
            (35, 596, 324),
            (43, 440, 267),
            (54, 381, 323),
            (56, 381, 323),
        ]
        impacts = [10, 35, 54]
    else:
        top = 92
        path = [
            (56, 381, 323),
            (65, 330, 416),
            (75, 450, 306),
            (83, 524, 342),
            (95, 361, 371),
            (104, 424, 469),
            (116, 574, 402),
            (129, 665, 340),
            (140, 678, 371),
        ]
        impacts = [65, 83, 104, 116]
    X, Y = fly(path, n)
    if i == 0 and 10 <= n <= 36:
        X = 727 + (n - 10) * 8.03
        Y = 337 + 80 * sin(pi * (n - 10) / 26)
    if i == 2 and 10 <= n <= 35:
        X = 536 + 60 * (n - 10) / 25
        Y = 324
    top = round(top)
    title = ["Invent New Instruments", "Generate Ideas", "Put it All Together"][i]
    accent = [p.gold, p.aqua, p.rose][i]
    img = Image.new("RGB", (1280, 720), p.ink)
    img.paste(view.crop((0, top, 1280, top + 632)), (0, 88))
    over = Image.new("RGBA", (2560, 1440))
    p.d = ImageDraw.Draw(over)
    p.box(0, 0, 1280, 88, 0, accent, None)
    p.text(640, 44, title, 45, p.ink)
    for j in (0, 1):
        for k in range(3):
            p.star(
                90 + 54 * k + j * 990, 44, 9 + 5 * (k == 1) + 3 * sin(7 * u + k), p.ink
            )
    Y = Y + 88 - top
    near = min(abs(n - k) for k in impacts)
    for k in impacts:
        dt = n - k
        if 0 <= dt < 9:
            bx, by = fly(path, k)
            by += 88 - top
            for j in range(5):
                a = pi * (0.28 * j - 0.63)
                r = 23 + dt * 4.8
                p.star(
                    bx + cos(a) * r,
                    by + sin(a) * r,
                    (9 - dt) * 1.45,
                    accent if j % 2 else p.white,
                )
    if i == 0 and 10 <= n <= 36:
        for k in range(3):
            f = (n / 6 + k / 3) % 1
            p.dot(X - 14 * f, Y + f * f * 61, 5, p.white, p.ink, 1)
    scale = 0.39 if i == 0 else 0.33
    if i == 0:
        scale += 0.16 * (1 - p.ease(n / 10))
    if i == 2 and n >= 121:
        scale += 0.15 * p.ease((n - 121) / 18)
    lift = min(1, near / 4)
    if i == 2 and 10 <= n <= 35:
        lift = 0
    p.bird(
        X - 145 * scale,
        Y + 162 * scale - lift * (7 + 6 * sin(u * 18)),
        scale,
        flying=True,
        eye=not (i == 2 and n > 132),
    )
    over = over.resize(img.size, Image.Resampling.LANCZOS)
    img.paste(over, mask=over.getchannel("A"))
    return img


if __name__ == "__main__":
    root = Path(sys.argv[1])
    if len(sys.argv) == 2:
        proof = Image.new("RGB", (1440, 1080))
        for j, (i, n) in enumerate(
            [
                (0, 11),
                (0, 34),
                (0, 78),
                (1, 14),
                (1, 36),
                (1, 92),
                (2, 35),
                (2, 65),
                (2, 116),
            ]
        ):
            proof.paste(
                shot(root, i, n).resize((480, 270)), (j % 3 * 480, j // 3 * 270)
            )
        proof.crop((0, 0, 1440, 810)).save(root / "proof.jpg", quality=96)
    else:
        enc = subprocess.Popen(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "rawvideo",
                "-pixel_format",
                "rgb24",
                "-video_size",
                "1280x720",
                "-framerate",
                "24",
                "-i",
                "pipe:0",
                "-c:v",
                "libx264",
                "-preset",
                "fast",
                "-crf",
                "12",
                "-pix_fmt",
                "yuv420p",
                sys.argv[2],
            ],
            stdin=subprocess.PIPE,
        )
        with enc.stdin as pipe:
            for i, length in enumerate([96, 96, 140]):
                for n in range(length):
                    pipe.write(shot(root, i, n).tobytes())
            for n in range(4):
                pipe.write(shot(root, 2, 139).tobytes())
        sys.exit(enc.wait())
