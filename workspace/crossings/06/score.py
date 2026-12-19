"""The Strings Beneath. All durations in the notation are relative to a breath."""

from pathlib import Path
import sys
import subprocess
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ensemble as e
import fiddle

SR = e.SR
R = e.R
out = e.folder(__file__)
notes = dict(
    a=1,
    b=9 / 8,
    c=5 / 4,
    d=4 / 3,
    e=3 / 2,
    f=5 / 3,
    g=15 / 8,
    h=11 / 8,
    u=7 / 4,
    v=8 / 5,
    m=11 / 9,
    n=2 ** (110 / 1200),
    s=6 / 5,
    j=16 / 9,
)


def pitch(k):
    return notes[k[-1].lower()] * (2 if k[-1].isupper() else 0.5 if k[0] == "-" else 1)


def phrase(span, line, port):
    steps = []
    at = 0
    stops = []
    for pair in ("| " + line).split():
        if pair == "|":
            stops.append(at)
            continue
        n = 2 if pair[0] == "-" else 1
        steps.append((at, pitch(pair[:n])))
        at += float(pair[n:])
    unit = span / at
    stops = [s * unit for s in stops] + [span]
    keys = [(0, steps[0][1])]
    for i, (t, f) in enumerate(steps[1:], 1):
        prev = steps[i - 1][1]
        before = (t - steps[i - 1][0]) * unit
        after = ((steps[i + 1][0] if i + 1 < len(steps) else at) - t) * unit
        slide = min(port * (1 + abs(np.log2(prev / f))), before * 0.65, after * 0.65)
        keys.extend([(t * unit - slide * 0.6, prev), (t * unit + slide * 0.4, f)])
    if len(keys) == 1:
        keys.append((span, steps[0][1]))
    return keys, stops


def bow(a, b, line, level=1, weight=0.72, pan=-0.44, strings="deABC"):
    keys, stops = phrase(b - a, line, 0.035 + 0.046 * (1 - weight))
    x = fiddle.draw(keys, stops, [pitch(k) for k in strings], weight)
    e.add(band, a, x, 0.043 * level, pan)


def pipe(a, b, line, level=1, pan=0.32, port=0.15):
    keys, stops = phrase(b - a, line, port)
    shape = [(0, 0.04)]
    for i, (s, t) in enumerate(zip(stops, stops[1:])):
        p = 0.82 + 0.087 * np.sin(i * 3.6 + a)
        shape.extend(
            [
                (s + min(0.62, 0.31 * (t - s)), p * 0.79),
                (s + 0.65 * (t - s), p),
                (t, 0.07 if t == b - a else 0.24),
            ]
        )
    e.add(band, a, e.pipe(keys, shape, pan=pan), 0.105 * level)


def sing(a, b, line, level=1, upper=True, v="146831", attack=1.1, fade=1.7, port=0.33):
    dur = b - a
    keys, _ = phrase(dur, line, port)
    wave = e.sing(
        dur,
        keys,
        pan=-0.2 if upper else 0.37,
        scale=1.11 if upper else 0.89,
        vowels=tuple(int(i) * 0.11 for i in v),
        attack=min(0.3 * dur, attack),
        fade=min(0.36 * dur, fade),
    )
    # A few breaths are divided between two open vowels. Close the
    # throat briefly at the end of the leap, then bloom on the turn.
    t = np.arange(len(wave)) / SR
    dynamic = 0.86 + 0.14 * e.cos(t / dur)
    for j, (end, f) in enumerate(keys[2::2]):
        start, old = keys[2 * j + 1]
        depth = (0.25 if dur > 6 else 0.14) * min(1, 4 * abs(np.log2(f / old)))
        dynamic *= 1 - depth * np.exp(-(((t - start) / 0.125) ** 2))
    e.add(band, a, wave, (0.132 if upper else 0.112) * level * dynamic)


def low(a, b, line, level=1, *args, **kwargs):
    sing(a, b, line, level, False, *args, **kwargs)


def score():
    # An unaccompanied pipe takes several attempts to get the turn right.
    pipe(8.3, 17.8, "a3 d1.2 e.42 d1.3 b1.2 a3", 1.06, -0.15)
    pipe(19.65, 25.8, "e2 A2 B.55 A.43 g.4 A3", 0.92, 0.1, 0.095)
    pipe(27, 34.9, "E2 D.72 C1.25 B.42 C.4 B.5 A.6 g.44 e3", 0.79, 0.28, 0.09)
    pipe(36.35, 46.2, "h2 e1.5 b2 | c1.3 h.48 e.6 f1.2 e3", 0.96, 0.42)
    # First bow, first interruption. A single open string remains under the turn.
    bow(42.8, 50.4, "a3 | d1 e.2 d.8 c.33 d.25 c.33 b.4 a3", 1.24)
    bow(45, 50, "a5", 0.43, 0.33, -0.36)
    pipe(48.45, 58, "b1.6 c3 | h2 e3", 0.9)
    bow(51.25, 60, "e1.25 A1 B.2 A.25 g.22 A1 | e.5 c.41 h.5 e.6 b2", 1.07)
    bow(60.6, 68.8, "c2 h.25 e2 | B.66 A.5 B.33 C.28 B.32 A.5 g.4 e2", 1.23, 0.82)
    bow(60.93, 65.65, "e1 | e1", 0.45, 0.41, -0.35)
    pipe(62.9, 70, "e1.4 c1.3 e.6 A2.8", 0.8)
    # An upper line descends in suspensions while the lower line climbs.
    sing(71.1, 83, "C4 B1.5 A3 g2.5", 1, v="035741")
    low(75.8, 88, "-e4 a2 b1.4 c3", 1.09, "176531")
    sing(84.9, 96.6, "e3 A1.4 B.6 A3 g1.5 e3", 0.93, v="216852")
    bow(87.6, 95.7, "b2 | c2 e.23 c.47 b.35 c1 e2", 0.63, 0.39, -0.59)
    low(90.2, 102.3, "b3 a2 -g2.5 -e1 -f3", 0.99, "142672")
    sing(99.1, 113.7, "A4 f2 e1 d3 c.6 d4", 1.03, v="05781451")
    bow(
        100.4,
        111.5,
        "d2 f.33 e.32 f2 | A1 C.44 D.44 C1.6 | D.4 E.5 F2",
        0.82,
        0.42,
        -0.56,
        "dfACD",
    )
    bow(103.6, 108.31, "f1 | f2", 0.38, 0.48, -0.39)
    low(105, 116.3, "-d3 -f2 a2.5 b.7 a3", 1.12, "0237642")
    low(118.3, 132.4, "-j2 a2 d4 c1 b1 a4", 1.08, "2373671")
    sing(119.9, 130.7, "e2 d2 c2 b1 a4", 0.89, v="173520", port=0.61)
    bow(
        125.5,
        136.7,
        "E2 D.32 C.32 B.45 A1 | e1 d.25 e.22 f.35 e.26 d.64 c.45 b.55 a2",
        0.84,
        0.57,
    )
    # Hocket. Leave the low voice to finish the short figures. The fourth
    # compresses to a neutral third and the answering leap overshoots.
    low(138.1, 141.3, "-d1 -u2", 1.13, "473", 0.31, 0.57, 0.13)
    pipe(141, 143.48, "u1 A.44 u1 d1", 1.2, -0.42, 0.08)
    low(143.3, 147.7, "-u1 a.4 b1.5 -u2", 1.08, "3572", 0.38, 0.65, 0.14)
    pipe(148.1, 150.4, "d1 u2", 1.11, -0.1, 0.16)
    pipe(150.47, 152.13, "A2 u1", 1, -0.3, 0.1)
    low(151.87, 157.1, "-e2 a1 -u.6 -e2", 1.21, "16281", 0.43, 0.9, 0.16)
    pipe(156.88, 162.6, "m2 u1.1 A.35 u.4 m1.4 b2", 1.09, -0.41, 0.096)
    low(162.6, 165.75, "-e1 b2", 1.22, "582", 0.36, 0.59, 0.17)
    pipe(165.5, 167.74, "B1 A.28 u.6 e1", 0.99, -0.23, 0.08)
    low(167.61, 169.4, "b1 a1", 1.25, "763", 0.23, 0.36, 0.11)
    pipe(169.46, 171.35, "m1 d.6 m.55 b1", 1.12, -0.53, 0.06)
    low(171.2, 173.5, "a1 -u1.2", 1.18, "354", 0.25, 0.4, 0.09)
    pipe(173.31, 178.53, "b1 d.55 e1.2 | u1 A.45 u2", 1.08, -0.26, 0.08)
    low(
        176.45,
        186.8,
        "-d3 -u1 -e.67 -d1 -u.42 a.5 -u.73 -d2.5",
        1.17,
        "2375181",
        0.55,
        1.6,
        0.15,
    )
    pipe(
        182.1,
        194.3,
        "u1.5 f.5 e.32 d.29 c.41 d.47 e1 | f.25 e.3 d.33 c.47 b.85 a2",
        0.93,
        -0.4,
        0.09,
    )
    low(191.1, 202.5, "-e2 -d1 -m2 -d1 -e2 a3", 1.07, "177461")
    # The bow's answer breaks off before the tonic. Let one voice scale the gap.
    bow(195.36, 205.5, "d2 e.23 d.6 c1 | b.7 a.37 b.3 c.4 d.6 e.44 f.4 e2", 1.26, 0.84)
    bow(205.7, 215.6, "A1 N.27 A.65 e.4 d.36 e3 | d1 n2.67", 1.19, 0.47, -0.38, "denAN")
    sing(
        215.4,
        227.9,
        "n4 a1.43 e1.3 A4",
        1.06,
        v="00157851",
        attack=2.3,
        fade=2.24,
        port=0.56,
    )
    sing(230.3, 243.5, "A2 B1 C2 E4 D1 C3", 0.96, v="135861", port=0.46)
    sing(245.4, 253.75, "B3 A4", 0.8, v="03420", attack=2.1, fade=2.9, port=0.88)
    # A bowed and sung duet in contrary motion. The lower set of strings
    # detach and take the bow's tune as individually plucked notes.
    bow(
        255.43,
        266.7,
        "a2 h1 e.5 h1 | c.4 b.25 c.34 h.41 e1.3 A2",
        1.12,
        0.62,
        -0.55,
        "cehAB",
    )
    bow(255.87, 260.53, "e1 | e1", 0.47, 0.34, -0.47)
    sing(258.9, 270.3, "C3 B2 A2 g1 e3", 0.91, v="052841")
    bow(
        268.2,
        278.8,
        "e1 g.33 A1.8 | C.27 B.2 C.6 E.37 C.46 B.7 A1 g.5 e3",
        1.18,
        0.8,
        -0.44,
        "cegAC",
    )
    sing(272.5, 285.8, "e3 A1 B.53 A2 f1 d3", 1, v="246941", port=0.19)
    for start, span, string in [
        (278.3, 5.6, "d2 A1 B.44 A.77 f1"),
        (284.5, 5.94, "A2 D1 E.54 D.5 A1 f.62 d1"),
        (290.4, 5.57, "d1 u1 A.6 u1 d1 u.6 D1 A.5 u1"),
        (296, 4.75, "d1 A1 D1 E.6 D1 A1 u1 d1 u1 A.7 D1"),
        (300.8, 5.2, "A1 D1 E1 D1 B1 A1 e1 d1 e1 A1 B1 D1 E1 D1 B1 A1 e1 d2 a3"),
    ]:
        for i, (t, n) in enumerate(phrase(span, string, 0)[0][::2]):
            k = i % 5
            e.add(
                band,
                start + t,
                fiddle.pluck(n, k),
                0.094 * (1 - k * 0.068),
                -0.57 + k * 0.31,
            )
    bow(288.6, 298.71, "a2 d1.3 u1 | A.9 u.36 A.4 D2", 0.93, 0.54, -0.32, "duADE")
    bow(
        299.12,
        305.8,
        "E2 D.2 B.22 A.22 e.23 d.31 | e.23 A.17 B.16 D.14 E.15 D.17 B.14 A1.7",
        1.03,
        0.94,
    )
    # Stretto. The singers get the pipe's turn at different speeds. The pipe
    # picks up fragments of both lines. They lose the regular pulse together.
    low(310.1, 321.4, "-e3 a1 b.67 a1.6 -g1.3 -e3", 1, "236720")
    sing(313.85, 325.81, "e1.78 A1 B.47 A2 e1 h1 c2", 0.91, v="137851", port=0.18)
    pipe(
        318.42, 327.53, "B1 C.44 B.4 A.76 g.3 e1 | c.57 b.61 e1 h1.6", 1.02, 0.01, 0.091
    )
    low(324.5, 336.3, "a3 c1 b1 a2 -e2 -g1 a2", 1.09, "0165731")
    bow(
        327.55,
        338.34,
        "c1.4 h.33 e2 | B.33 C.35 B.61 A1.2 | e.33 A.35 B.33 C.4 E1.8",
        0.82,
        0.63,
        -0.61,
    )
    pipe(329.9, 337.4, "b2 e.8 h.25 e1 f.4 e.3 h.4 c2", 1.06, 0.14, 0.105)
    sing(332.51, 345.9, "A4 g2 e1 b2 c3", 0.95, v="1735721")
    low(339.7, 352.8, "-e2 -g1.1 a2 c1.1 e2 c1 b2", 1.04, "1657431")
    pipe(343.3, 351.8, "e2 g.45 A.65 g.39 A.4 B1 C.6 A2 g2", 0.87, -0.39, 0.09)
    sing(349, 361.1, "e2 A1 g.4 A1.5 B1 C1 E3", 0.87, v="075482", port=0.19)
    bow(
        351.8,
        363.2,
        "C1 B.31 A.55 e1 | b.45 e.37 g.41 e1 B.29 A.4 g.77 | e1 a1 b1 e2",
        1,
        0.84,
        -0.5,
    )
    bow(352.3, 356.6, "e2 | e1 e1", 0.38, 0.72, -0.42)
    low(355.25, 367.54, "b2 -e2 a2 -g1 -e2 b2", 0.97, "2763583")
    pipe(358.4, 366.46, "E2 B1 A.33 g.29 A1 B.4 C.31 B.27 A.45 e2", 0.84, 0.02, 0.087)
    sing(364.6, 375.77, "B2 A1.2 e1 f.7 e1 d2 a3", 0.89, v="1864131")
    low(369, 380.93, "-e2 -d1 -e1 a1.3 b.54 a1.5 d2", 1.02, "135381", port=0.18)
    pipe(
        370.47,
        381.8,
        "a2 d1 e.3 d.32 c.45 d.51 e.33 f.45 e.31 d1 | A.68 B.38 A.42 e.29 d.43 a2",
        0.89,
        -0.27,
        0.077,
    )
    # Where all three arrive on one degree the bow throws it upward again.
    bow(
        378.82,
        391.38,
        "d2 A.32 B.17 A.43 D.28 E.25 D1.3 | u.51 A.5 u1 d.39 e.3 d.41 u.6 A1.4",
        1.12,
        0.92,
        -0.47,
        "duADE",
    )
    bow(382.1, 389.5, "d2 | d2", 0.52, 0.84, -0.58)
    sing(385.6, 396.72, "A3 u2 d1 e3", 0.96, v="257732")
    low(390.2, 403.4, "a3 -u1 -e1 -d3 -u1 a3", 0.99, "0136530")
    pipe(395.24, 405.21, "u2 d1 m1 d2 a2", 0.98, -0.37, 0.32)
    # The fourth is gone. Each player gets just one step of the descent.
    low(406.4, 419.3, "-d2 -e2 a1 n4", 1.02, "0136851", 1.7, 2.6, 0.49)
    sing(413.17, 426.1, "e4 d2 n4", 0.86, v="174251", attack=2, fade=2.7, port=0.61)
    pipe(421.26, 433.8, "N4 A2 f3", 0.79, 0.22, 0.63)
    bow(429.4, 441.5, "A2 f2 | d2 c.41 d.34 e2", 1.03, 0.28, -0.29, "dfACD")
    low(435.58, 448.49, "-d3 -f1 -e2 a4", 0.95, "015520", 2, 3)
    bow(443.76, 454.2, "e1 A1 B.2 A1 e2 | d1 e.29 d1 b2", 0.96, 0.54, -0.54)
    bow(443.89, 451.51, "a1 | a1", 0.41, 0.42, -0.4)
    pipe(449.37, 464.1, "e2 d1 n3 a5", 0.82, 0.2, 0.57)
    bow(456.85, 466.41, "a2 d.9 e.3 d.66 | n1 a4", 0.69, 0.29, -0.48)


def generate():
    global band
    band = e.bus(out, "players")
    score()
    band.flush()
    print("players ready", flush=True)
    del band


def read(name):
    return np.memmap(out / name, "<f4", mode="r", shape=(e.N, 2))


def mix():
    source = Path(__file__).with_name("silk.mjs")
    if (
        not (out / "silk.f32").exists()
        or source.stat().st_mtime > (out / "silk.f32").stat().st_mtime
    ):
        subprocess.run(["node", source], check=True)
    players = read("players.raw")
    printed = e.bus(out, "board")
    printed[:] = players
    e.IR(
        printed,
        seconds=8,
        decay=1.8,
        delay=0.074,
        cutoff=3440,
        wet=0.64,
        width=0.43,
        seed=2425,
    )
    orbit = e.bed("orbit")
    silk = read("silk.f32")
    for start in range(0, e.N, SR * 10):
        j = slice(start, start + SR * 10)
        t = np.arange(start, start + SR * 10) / SR

        def trajectory(*points):
            return e.path(t, points)[:, None].astype("f")

        room = trajectory(
            (0, 0.88),
            (46, 1),
            (84, 0.69),
            (131, 1.1),
            (139, 0.39),
            (169, 0.51),
            (195, 0.96),
            (220, 1.14),
            (251, 1.57),
            (274, 0.79),
            (298, 0.54),
            (340, 0.82),
            (387, 0.72),
            (411, 1.02),
            (441, 1.27),
            (461, 1.56),
        )
        level = trajectory(
            (0, 0.94),
            (69, 0.91),
            (81, 0.8),
            (135, 0.94),
            (205, 0.99),
            (246, 0.81),
            (283, 0.92),
            (322, 0.86),
            (352, 0.79),
            (396, 0.9),
            (430, 0.76),
            (459, 0.77),
            (470, 0.55),
        )
        ground = trajectory(
            (0, 0.58),
            (42, 0.42),
            (91, 0.43),
            (112, 0.33),
            (139, 0.53),
            (185, 0.44),
            (217, 0.32),
            (247, 0.27),
            (268, 0.38),
            (305, 0.35),
            (340, 0.42),
            (379, 0.46),
            (421, 0.34),
            (445, 0.44),
            (467, 0.66),
            (480, 0.63),
        )
        thread = trajectory(
            (0, 0.93),
            (36, 0.68),
            (61, 0.93),
            (73, 0.47),
            (124, 0.79),
            (149, 0.81),
            (182, 0.69),
            (217, 0.85),
            (230, 0.44),
            (245, 0.34),
            (255, 0.94),
            (281, 0.61),
            (301, 0.53),
            (339, 0.67),
            (373, 0.56),
            (403, 0.67),
            (438, 0.74),
            (463, 0.97),
            (475, 1),
        )
        x = players[j]
        printed[j] = (
            level * (x + room * (printed[j] - x))
            + silk[j] * thread * 1.16
            + orbit[j] * ground
        )
        printed[j] *= e.cos((480 - t) / 6.7)[:, None]
    e.print_mix(out, printed)


def notes_for_listener():
    e.info(
        out,
        "The Strings Beneath",
        "A fourth up, a quick turn above it, then a long way down. The pipe lends the figure to the bow. Even the wires under the fingerboard learn to play it.",
        [
            "Hardanger-style fiddle with five sympathetic strings",
            "Plucked understrings",
            "Silk Moth on a retuned bridge",
        ],
        [
            (
                0,
                "An open fourth",
                "Cedar pipe alone",
                "Hear the first long leap, then the little loop around the top note.",
            ),
            (
                42.8,
                "On the same string",
                "Cedar pipe and fiddle",
                "The bow tries the loop against a ringing open string. The pipe keeps climbing.",
            ),
            (
                71.1,
                "The contrary stair",
                "Soprano and tenor, joined by fiddle",
                "The voices pass through each other’s notes. A fine line of bow climbs above them.",
            ),
            (
                138.1,
                "Half a breath each",
                "Tenor and cedar pipe",
                "The spaces between the two get so short that one player finishes the other’s turn.",
            ),
            (
                195.36,
                "A missing step",
                "Fiddle and departing tenor",
                "The bow comes to rest a little too high.",
            ),
            (
                215.4,
                "Above the tree line",
                "Soprano alone",
                "She takes the suspended note down to home, then sings up into the highest register.",
            ),
            (
                255.43,
                "Against the grain",
                "Fiddle and soprano",
                "As the voice descends, the bow picks out a bright, raised fourth.",
            ),
            (
                278.3,
                "The strings beneath",
                "Plucked wires, soprano and fiddle",
                "Five strings under the fingerboard come forward and race the bow to the top.",
            ),
            (
                310.1,
                "Close pursuit",
                "Tenor, soprano and cedar pipe, joined by fiddle",
                "The tenor sets off slowly. Each new entrance steals a little time from the last.",
            ),
            (
                378.82,
                "Over the ridge",
                "Fiddle, then both singers and cedar pipe",
                "The fiddle leaps again just as the others land. Listen for the low open string.",
            ),
            (
                406.4,
                "One step left",
                "Tenor, soprano and cedar pipe in relay",
                "Each player has just enough breath to carry a single aching interval to the next.",
            ),
            (
                429.4,
                "Open again",
                "Fiddle with tenor, then cedar pipe",
                "The tiny loop returns. The pipe and bow settle together, leaving just the plucks and the orbit.",
            ),
        ],
    )


if __name__ == "__main__":
    if "--remix" not in sys.argv or not (out / "players.raw").exists():
        generate()
    mix()
    notes_for_listener()
