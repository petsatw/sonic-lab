"""Every Window Lit. A single player across the valley goes looking for company."""

from pathlib import Path
import sys
import subprocess
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ensemble as e

SR = e.SR
out = e.folder(__file__)
rng = np.random.default_rng(12981)
A, n, B, C, D, E, F, G, H = (
    1,
    2 ** (110 / 1200),
    9 / 8,
    5 / 4,
    4 / 3,
    3 / 2,
    5 / 3,
    16 / 9,
    2,
)
a, b, c, d, low_e, f, g = 0.5, B / 2, C / 2, D / 2, E / 2, F / 2, G / 2


def contour(length, notes, slide):
    current = notes[0]
    keys = [(0, current)]
    for at, note, *duration in notes[1:]:
        gap = abs(np.log2(note / current))
        width = duration[0] if duration else slide * (0.55 if gap > 0.24 else 1)
        keys += [(at - min(width, 0.54 * (at - keys[-1][0])), current), (at, note)]
        current = note
    keys.append((length, current))
    assert all(x[0] < y[0] for x, y in zip(keys, keys[1:])), keys
    return keys


def valley():
    close = e.bus(out, "near")
    far = e.bus(out, "hills")

    def place(at, w, distance):
        e.add(close, at, w, 1 - distance)
        e.add(far, at, w, distance)

    def pipe(start, dur, pan, notes, gain=1, shape="276731", distance=0.22):
        flow = list(
            zip(np.linspace(0, dur, len(shape)), [int(x) * 0.107 for x in shape])
        )
        wave = e.pipe(contour(dur, notes, 0.167), flow, 0.099 * gain, pan)
        place(start, wave, distance)

    # These are the same two ranges of cantor throughout. Every new
    # singer gets their own tuning, breath, vocal tract and arrival.
    def voice(
        upper,
        start,
        dur,
        pan,
        notes,
        gain,
        mouth="15731",
        rise=1.1,
        fade=1.7,
        distance=0.25,
        detune=0,
    ):
        scale = (1.096 if upper else 0.889) + rng.uniform(-0.023, 0.023)
        keys = contour(dur, notes, rng.uniform(0.33, 0.56))
        path = [(t, v * 2 ** (detune / 1200)) for t, v in keys]
        wave = e.sing(
            dur,
            path,
            pan,
            0.095 * gain,
            scale,
            [int(x) / 10 for x in mouth],
            rise,
            fade,
        )
        place(start, wave, distance)

    def hi(*args, **kw):
        voice(True, *args, **kw)

    def lo(*args, **kw):
        voice(False, *args, **kw)

    # One light. An open upward leap and a tiny flick back. The camera
    # comes closer on every breath. No echo supplies the missing answer.
    pipe(
        10.8,
        5.2,
        -0.65,
        [D, (1.47, 2 * A), (2.56, G), (2.91, 2 * A)],
        0.67,
        "19742",
        0.96,
    )
    pipe(23.45, 8.1, -0.58, [A, (2.4, E), (5.9, D), (6.35, E)], 0.83, "0664931", 0.84)
    pipe(37.1, 3.4, -0.49, [E, (1.12, 2 * A), (1.81, G)], 0.71, "2971", 0.72)
    pipe(42.7, 2.5, -0.42, [F, (0.78, E)], 0.76, "4831", 0.65)
    pipe(
        48.4,
        8.36,
        -0.31,
        [C, (1.58, D), (1.9, E), (4.4, D), (5.6, B), (6.23, C)],
        0.91,
        "19734861",
        0.51,
    )
    pipe(
        61.08, 9.8, -0.26, [C, (2.46, A), (4.05, B), (6.61, E)], 0.96, "17539732", 0.43
    )

    # A singer across the valley gives the reverse answer. The baritone
    # intervenes earlier on each attempt, eventually leading the pipe.
    lo(
        73.5,
        12.86,
        0.57,
        [C, (3.18, low_e), (5.13, f), (5.73, low_e), (9.04, A)],
        0.97,
        "0264181",
        2.2,
        2.88,
        0.74,
    )
    pipe(
        84,
        7.9,
        -0.38,
        [B, (2.3, F), (3.1, E), (3.66, F), (5.28, E)],
        1.03,
        "1748961",
        0.34,
    )
    lo(
        88.6,
        7.3,
        0.48,
        [low_e, (1.3, A), (2.14, C), (4.8, B)],
        1.05,
        "36372",
        1.18,
        1.84,
        0.46,
    )
    pipe(95.55, 4.81, -0.41, [D, (1.2, 2 * A), (2.14, G), (3.25, D)], 0.93, "18651")
    lo(97.25, 5.2, 0.39, [d, (1.52, g), (2.68, A)], 1.06, "1792", 0.73, 1.1)
    pipe(101.4, 2.63, -0.39, [A, (1.2, D)], 0.89, "6972")
    lo(102.92, 2.67, 0.38, [B, (1.14, A)], 0.97, "582", 0.51, 0.81)
    lo(
        106.11,
        6.2,
        0.33,
        [low_e, (1.28, A), (2.3, n), (4.22, A, 0.93)],
        1.04,
        "28831",
        0.76,
        1.39,
    )
    pipe(109.32, 7.63, -0.41, [D, (2.08, E), (3.26, F), (5.11, B)], 0.91, "3753871")
    lo(
        116.7,
        11.43,
        0.29,
        [B, (3.9, A), (6.61, F / 2), (8.19, D / 2)],
        1.12,
        "0468221",
        1.55,
        2.44,
    )
    pipe(
        122.5,
        7.42,
        -0.37,
        [F, (1.37, G), (2.47, F), (3.62, D), (4.3, A)],
        0.91,
        "1657941",
    )

    # Two men, later three. The jump functions like a knock. At first
    # they refuse to sing through it, then join on one long open vowel.
    lo(133.4, 5.1, 0.32, [d, (2.3, A)], 1.05, "3741", 0.53, 1.37, 0.16)
    lo(139.8, 3.4, -0.55, [A, (1.37, d)], 0.95, "683", 0.44, 0.82, 0.43)
    lo(143.83, 3.9, 0.37, [f, (1.53, A)], 1.02, "2851", 0.36, 0.84, 0.21)
    lo(147.44, 4.92, -0.48, [low_e, (1.65, B), (3.1, A)], 0.98, "4625", 0.61, 1.35, 0.4)
    lo(151.2, 11, 0.29, [D, (2.94, B), (6.86, A)], 1.03, "146871", 1.32, 2.65)
    lo(153.8, 8.4, -0.49, [d, (3.21, low_e)], 0.91, "032641", 1.8, 1.89, 0.36)
    lo(
        157.5,
        11.35,
        0.68,
        [a, (4.76, low_e), (6.23, g), (8.3, A)],
        0.79,
        "015872",
        1.97,
        2.1,
        0.53,
    )
    lo(
        163,
        9.2,
        -0.42,
        [B, (1.58, D), (3.4, B), (6.12, C)],
        0.97,
        "46271",
        1.2,
        2.14,
        0.31,
    )
    lo(
        166.22,
        9.36,
        0.21,
        [low_e, (3.41, A), (6.4, low_e)],
        0.91,
        "23630",
        1.82,
        2.1,
        0.14,
    )
    lo(170.8, 9.53, 0.65, [c, (3.1, a)], 0.87, "24620", 1.46, 3.26, 0.44)

    # The first upper voice interrupts from much higher ground. When the
    # other two leave, she has to hold the long note by herself.
    hi(
        178.5,
        10.69,
        -0.71,
        [E, (2.93, 2 * A), (4.26, 2 * B), (6.19, 2 * C)],
        0.95,
        "0136730",
        2.14,
        2.85,
        0.8,
    )
    lo(
        184.3,
        11.12,
        0.42,
        [A, (2.86, D), (5.63, B), (7.64, A)],
        0.96,
        "264841",
        1.58,
        2.23,
    )
    pipe(
        190.1, 6.72, 0.08, [G, (1.69, F), (2.18, E), (3.9, D), (4.8, E)], 0.98, "293741"
    )
    hi(
        193.25,
        11.01,
        -0.53,
        [2 * A, (2.5, 2 * B), (6.12, G), (7.96, E)],
        1.01,
        "047572",
        1.87,
        2.69,
        0.55,
    )
    lo(198.17, 9.66, 0.42, [g, (2.4, B), (5.21, low_e)], 1, "137630", 1.07, 3.1, 0.4)
    pipe(
        203.2,
        7.3,
        0.08,
        [E, (2.11, 2 * B), (4.22, 2 * A), (4.85, 2 * B)],
        0.81,
        "075372",
        0.51,
    )
    hi(
        207.9,
        15.75,
        -0.29,
        [2 * B, (3.86, 2 * E), (8.32, 2 * D, 0.73), (10.11, 2 * E)],
        0.98,
        "01698531",
        2.11,
        4.82,
        0.71,
    )

    # Almost no low register now. The pitch is passed from singer to
    # singer before a breath is needed. The receiver blurs the seam.
    hi(
        226.44,
        11.18,
        0.59,
        [2 * E, (4.73, 2 * D), (5.48, 2 * C)],
        0.78,
        "025641",
        2.4,
        3,
        0.81,
    )
    hi(
        233.28,
        11.68,
        -0.61,
        [2 * C, (4.86, 2 * B), (8.82, 2 * A)],
        0.85,
        "031640",
        2.44,
        2.7,
        0.66,
    )
    hi(
        240.6,
        12.91,
        0.51,
        [2 * A, (3.22, 2 * B), (6.38, 2 * E), (8.9, 2 * D)],
        0.89,
        "1478220",
        2.12,
        3.2,
        0.69,
    )
    hi(
        249.1,
        14.7,
        -0.48,
        [2 * D, (3.8, 2 * B), (5.67, 2 * C), (9.27, 2 * E)],
        0.82,
        "0146351",
        2.03,
        4.33,
        0.7,
    )
    hi(
        257.9,
        12.52,
        0.5,
        [2 * A, (4.69, 2 * B), (5.7, 2 * A)],
        0.91,
        "0517840",
        1.68,
        3.34,
        0.58,
    )
    hi(
        262.1,
        10.89,
        -0.51,
        [2 * E, (3.6, 2 * D), (4.8, 2 * C), (8.22, 2 * B)],
        0.77,
        "045240",
        1.48,
        2.83,
        0.47,
    )

    # Three pipes pass to one another without pausing for the beat. The
    # last one drops far enough to catch the renewed bass.
    pipe(
        274.01, 5.85, 0.61, [2 * B, (2.23, 2 * E), (3.36, 2 * D)], 0.87, "175471", 0.52
    )
    pipe(
        277.1,
        5.76,
        -0.58,
        [E, (1.3, 2 * B), (2.62, 2 * A), (2.91, 2 * B), (4.22, E)],
        0.98,
        "268781",
        0.46,
    )
    pipe(280.44, 4.28, 0.04, [D, (1.04, E), (1.69, G), (3.02, F)], 0.93, "28672")
    pipe(284.4, 4.47, -0.62, [E, (1.24, 2 * B), (1.63, 2 * A), (2.9, G)], 0.89, "28461")
    pipe(286.22, 4.07, 0.61, [2 * B, (1.51, G), (2.61, E)], 0.86, "29631")
    pipe(289.43, 5.12, 0.01, [B, (1.1, E), (1.95, D), (3.04, B)], 0.87, "28741")
    pipe(292.3, 6.63, -0.56, [2 * A, (1.8, 2 * B), (2.68, G), (4.3, E)], 0.93, "197672")
    pipe(294.23, 5.7, 0.59, [E, (1.03, B), (2.85, D), (4.1, E)], 0.86, "238752")
    pipe(
        297.36,
        8.25,
        0.01,
        [B, (1.74, A), (3.59, n), (5.78, A, 0.89)],
        1.03,
        "2715873",
        0.12,
    )
    gathering(hi, lo, pipe, voice)

    # The last sound in the street is the first one, close enough now
    # to hear a small catch of air at the end of the leap.
    lo(
        434.3,
        9.47,
        0.32,
        [A, (2.84, low_e), (5.74, A)],
        0.92,
        "012541",
        1.86,
        3.03,
        0.22,
    )
    pipe(
        441.9,
        7.97,
        -0.21,
        [D, (2.39, 2 * A), (4.21, G), (4.78, 2 * A)],
        0.87,
        "1658731",
        0.12,
    )
    pipe(
        452.4,
        12.56,
        -0.06,
        [E, (2.84, C), (4.68, n), (7.7, A, 1.16)],
        0.91,
        "26679520",
        0.055,
    )

    e.IR(
        far,
        seconds=9.5,
        decay=2.32,
        delay=0.121,
        cutoff=2490,
        wet=1.64,
        width=0.51,
        seed=511,
    )
    e.IR(
        close,
        seconds=5.27,
        decay=1.12,
        delay=0.037,
        cutoff=4030,
        wet=0.51,
        width=0.48,
        seed=417,
    )


def gathering(hi, lo, pipe, voice):
    # Give the crowd an independent sequence of intonation and entrance offsets.
    global rng
    rng = np.random.default_rng(12981)
    # Strangers enter at intervals initially wider than a single phrase.
    # No one is conducting. It takes thirty seconds to find the same time.
    lo(
        302.6,
        11.72,
        -0.47,
        [a, (3.13, low_e), (5.72, f), (6.38, low_e)],
        1.09,
        "174862",
        1.41,
        2.17,
        0.26,
    )
    hi(
        309.04,
        10.23,
        0.51,
        [E, (1.86, 2 * B), (4.1, 2 * A), (7.23, E)],
        0.96,
        "167341",
        1.14,
        2.19,
        0.33,
    )
    lo(
        313.36,
        10.5,
        0.14,
        [C, (2.3, B), (4.41, A), (7.38, low_e)],
        1.06,
        "287420",
        1.36,
        2.34,
        0.19,
    )
    hi(
        316.93,
        10.24,
        -0.64,
        [C, (3.29, E), (5.78, 2 * A)],
        0.82,
        "037651",
        1.84,
        2.2,
        0.4,
    )
    pipe(
        320.71,
        9.26,
        0.68,
        [B, (1.91, E), (2.38, F), (2.94, E), (5.39, C), (7.08, A)],
        0.87,
        "2763573",
        0.41,
    )
    lo(
        322.9,
        10.09,
        -0.29,
        [a, (2.85, low_e), (5.66, A)],
        0.97,
        "146631",
        1.32,
        2.07,
        0.26,
    )
    hi(
        325.88,
        11.72,
        0.25,
        [2 * C, (3.5, 2 * B), (6.87, 2 * A)],
        0.97,
        "2847630",
        1.38,
        3.2,
        0.23,
    )
    lo(
        328.1,
        10.64,
        0.56,
        [low_e, (3.04, A), (6.09, d)],
        0.88,
        "036823",
        1.71,
        2.64,
        0.46,
    )

    # Two little congregations face each other. Voice leading in the
    # middle deliberately strays from the block rhythm of the outside pair.
    def group(start, dur, pan, lines, energy=1, lag=0.65, depth=0.35):
        for i, (upper, notes) in enumerate(lines):
            wait = lag * i + rng.uniform(0, 0.23)
            voice(
                upper,
                start + wait,
                dur - wait + rng.uniform(-0.38, 0.65),
                np.clip(pan + (i % 2 - 0.5) * (0.23 + 0.078 * i), -0.94, 0.94),
                notes,
                energy * rng.uniform(0.49, 0.69),
                rng.choice(["0147630", "0268620", "1369841", "1364751", "0246782"]),
                rng.uniform(0.97, 2.47),
                rng.uniform(1.68, 3.5),
                depth + rng.uniform(-0.11, 0.19),
                rng.uniform(-6.5, 6.5),
            )

    group(
        332.7,
        11.87,
        -0.55,
        [
            (0, [d, (3.68, A)]),
            (1, [D, (4.51, F)]),
            (0, [A, (3.1, B), (5.4, D)]),
            (1, [2 * A, (4.27, 2 * D), (6.3, 2 * A)]),
        ],
    )
    group(
        340.12,
        12.48,
        0.49,
        [
            (1, [2 * D, (3.64, 2 * A)]),
            (0, [d]),
            (1, [F, (3.1, E), (5.63, D)]),
            (0, [A, (2.61, f), (5.59, d)]),
        ],
        1.08,
    )
    pipe(
        343.71,
        9.5,
        -0.11,
        [A, (1.55, D), (3.79, F), (4.35, E), (5.32, D), (6.99, E)],
        0.96,
        "17935842",
        0.16,
    )
    group(
        348.8,
        12.48,
        -0.42,
        [
            (0, [d]),
            (1, [F, (4.5, 2 * A)]),
            (0, [A, (4.19, B)]),
            (1, [D, (3.2, E), (5.11, F)]),
            (1, [2 * A, (3.25, 2 * D)]),
        ],
        1.02,
    )
    group(
        355.05,
        11.92,
        0.42,
        [
            (1, [2 * D, (4.06, 2 * B)]),
            (0, [B, (3.63, A), (6.3, low_e)]),
            (1, [F, (4.52, E)]),
            (0, [g, (5.63, low_e)]),
            (1, [D, (4.3, B)]),
        ],
        0.97,
    )
    lo(
        361.62,
        13.58,
        -0.18,
        [low_e, (4.37, B), (6.55, A), (8.42, B)],
        1.02,
        "1587410",
        1.2,
        2.98,
        0.17,
    )
    hi(
        364.16,
        10.2,
        0.28,
        [2 * B, (2.85, 2 * E), (5.03, 2 * D), (6.78, 2 * B)],
        1.01,
        "0287630",
        1.55,
        2.26,
        0.28,
    )
    pipe(
        368.28,
        10.25,
        -0.58,
        [E, (2.03, 2 * B), (3.78, 2 * A), (4.5, 2 * B), (6.67, E)],
        1,
        "24964842",
        0.31,
    )

    # The quiet congregation at the back holds the fifth. A second group
    # on the left begins before the first one has finished breathing.
    group(
        371.48,
        15.8,
        0.43,
        [
            (0, [low_e]),
            (1, [B, (4.22, E)]),
            (1, [E, (4.97, G)]),
            (0, [B, (6.74, A)]),
            (1, [2 * B, (5.71, 2 * A)]),
        ],
        0.91,
        0.84,
        0.59,
    )
    group(
        377.24,
        16.4,
        -0.47,
        [
            (0, [d, (6.42, low_e)]),
            (1, [2 * A, (4.42, G), (7.33, E)]),
            (1, [D, (5.97, E)]),
            (0, [A, (4.41, B)]),
            (1, [E, (3.71, 2 * B)]),
            (0, [g, (4.02, low_e)]),
        ],
        0.96,
        0.56,
        0.39,
    )
    pipe(
        383.16,
        9.82,
        0.01,
        [E, (2.35, D), (4.18, B), (5.62, n), (8.26, A, 0.71)],
        0.99,
        "26814872",
        0.16,
    )

    # The shared leap happens simultaneously in three octaves. Individual
    # voices open, fall away, re-enter and delay arriving on the third.
    group(
        388.7,
        17.27,
        0.53,
        [
            (0, [a, (3.42, low_e)]),
            (1, [A, (3.36, E)]),
            (1, [2 * A, (2.96, 2 * E)]),
            (0, [low_e, (3.61, A)]),
            (1, [B, (4.57, C)]),
            (0, [a]),
            (1, [E, (3.24, 2 * A)]),
        ],
        0.9,
        0.26,
        0.42,
    )
    group(
        391.32,
        17.34,
        -0.58,
        [
            (1, [2 * B, (4.61, 2 * A)]),
            (0, [low_e, (5.23, A)]),
            (1, [C, (4.05, E)]),
            (0, [c, (3.56, a)]),
            (0, [A, (5.13, C)]),
            (1, [2 * E, (4.64, 2 * C)]),
            (1, [2 * A, (5.79, 2 * B), (8.67, 2 * A)]),
        ],
        0.88,
        0.32,
        0.39,
    )
    hi(
        394.19,
        14.46,
        0.08,
        [E, (3.38, 2 * A), (6, 2 * B), (8, 2 * C)],
        1.08,
        "04789752",
        1.87,
        3.3,
        0.13,
    )
    lo(
        397.3,
        15.47,
        -0.13,
        [A, (4.42, low_e), (8.19, a)],
        0.9,
        "14675420",
        1.93,
        3.15,
        0.23,
    )
    group(
        402.5,
        16.86,
        0.52,
        [
            (0, [a]),
            (1, [2 * E, (4.44, 2 * C)]),
            (1, [2 * C, (4.71, 2 * A)]),
            (0, [low_e]),
            (1, [E, (4.42, C)]),
            (0, [A]),
        ],
        0.87,
        0.59,
        0.45,
    )
    group(
        405.63,
        16.93,
        -0.47,
        [
            (1, [2 * A]),
            (0, [C, (5.44, A)]),
            (1, [E, (3.94, D), (6.27, C)]),
            (0, [a, (6.63, low_e)]),
            (1, [2 * B, (5.09, 2 * A)]),
            (0, [low_e]),
        ],
        0.8,
        0.71,
        0.59,
    )
    pipe(
        411.03,
        12.25,
        0.14,
        [E, (2.89, 2 * A), (5.23, G), (5.86, 2 * A), (8.11, E)],
        0.94,
        "12896730",
        0.29,
    )
    hi(
        415.57,
        13.06,
        -0.21,
        [2 * C, (3.78, 2 * B), (6.21, 2 * n), (9.4, 2 * A, 1.05)],
        1.03,
        "0478620",
        1.84,
        3.22,
        0.29,
    )
    lo(418.85, 11.74, 0.38, [low_e, (4.2, A)], 0.98, "165421", 1.92, 3.62, 0.39)
    hi(420.8, 10.8, 0.62, [E], 0.68, "035431", 2.19, 4.1, 0.69)


def mix():
    master = e.bus(out, "master")
    # The passage above the clouds has no ordinary foundation. Make the
    # raised orbit and the etched wire of the harp take the weight there.
    levels = {
        "orbit": [
            (0, 0.59),
            (52, 0.46),
            (118, 0.35),
            (190, 0.39),
            (218, 0.44),
            (244, 0.72),
            (279, 0.67),
            (319, 0.44),
            (365, 0.37),
            (386, 0.23),
            (407, 0.4),
            (427, 0.31),
            (451, 0.37),
            (469, 0.63),
        ],
        "silk": [
            (0, 0.41),
            (49, 0.52),
            (133, 0.43),
            (160, 0.37),
            (196, 0.52),
            (219, 0.33),
            (251, 0.26),
            (265, 0.31),
            (288, 0.31),
            (318, 0.33),
            (365, 0.34),
            (386, 0.21),
            (400, 0.32),
            (421, 0.33),
            (451, 0.39),
            (467, 0.52),
        ],
        "loom": [
            (0, 0.53),
            (46, 0.66),
            (93, 0.65),
            (144, 0.7),
            (220, 0.72),
            (261, 0.33),
            (290, 0.63),
            (325, 0.53),
            (371, 0.51),
            (386, 0.24),
            (405, 0.49),
            (427, 0.53),
        ],
        "pass": [
            (0, 0.51),
            (181, 0.53),
            (211, 0.42),
            (236, 0.61),
            (251, 0.37),
            (290, 0.32),
            (328, 0.58),
            (367, 0.56),
            (386, 0.26),
            (411, 0.36),
        ],
        "harp": [
            (0, 1.25),
            (125, 1),
            (153, 1.16),
            (201, 0.85),
            (242, 0.77),
            (251, 0.53),
            (265, 0.65),
            (295, 0.74),
            (320, 0.82),
            (363, 0.71),
            (386, 0.38),
            (395, 0.72),
            (423, 0.81),
        ],
        "near": [
            (0, 0.91),
            (123, 0.94),
            (177, 0.88),
            (214, 0.87),
            (268, 0.82),
            (285, 1.05),
            (296, 1.01),
            (306, 0.89),
            (342, 0.78),
            (359, 0.76),
            (370, 0.88),
            (380, 0.74),
            (387, 0.6),
            (393, 0.89),
            (401, 0.89),
            (416, 0.86),
            (434, 0.94),
            (465, 1.04),
        ],
        "hills": [
            (0, 0.7),
            (48, 0.75),
            (94, 0.68),
            (149, 0.71),
            (181, 0.64),
            (217, 0.61),
            (248, 0.59),
            (269, 0.54),
            (278, 0.69),
            (318, 0.68),
            (350, 0.59),
            (374, 0.57),
            (387, 0.41),
            (395, 0.65),
            (407, 0.64),
            (426, 0.67),
            (470, 0.7),
        ],
    }
    for stem, knots in levels.items():
        audio = np.memmap(
            out / (stem + ".raw"), mode="r", dtype="<f4", shape=master.shape
        )
        at, vol = np.array(knots).T
        for i in range(0, len(master), SR * 10):
            section = audio[i : i + SR * 10]
            t = (i + np.arange(len(section))) / SR
            master[i : i + len(t)] += section * np.interp(t, at, vol)[:, None]
        del audio
    e.print_mix(out, master)


def notes():
    e.info(
        out,
        "Every Window Lit",
        "One call travels across a valley. First a stranger answers. Then entire groups take up the leap, until the same gesture sounds in three octaves at once. Listen for the distance between you and the last player.",
        ["Night Loom", "North Harp", "Night Pass"],
        [
            (
                0,
                "One light",
                "Cedar",
                "A solitary pipe calls from the left. Each breath comes a little closer.",
            ),
            (
                71,
                "Across the valley",
                "Baritone + cedar",
                "The voice answers the upward leap by falling. Soon the two keep interrupting each other.",
            ),
            (
                132,
                "The next house",
                "Two baritones, then three",
                "Short syllables pass from side to side. A third singer joins them on one long vowel.",
            ),
            (
                177,
                "Above the roofs",
                "Soprano + baritone + cedar",
                "Listen for the high voice breaking in while the low voices still have air.",
            ),
            (
                224,
                "No ground below",
                "Two sopranos",
                "Periapsis rises two octaves. The singers give one another a high note before running out of breath.",
            ),
            (
                273,
                "The way down",
                "Three cedar pipes",
                "Quick replies dart in from the sides. The middle pipe steps down to meet the bass.",
            ),
            (
                302,
                "Doors opening",
                "Two pairs of singers + cedar",
                "New singers arrive between the calls. The phrases start to fall into step.",
            ),
            (
                332,
                "Opposite hillsides",
                "Two choirs + cedar",
                "The two sides take turns, then sing through one another. A single pipe passes between them.",
            ),
            (
                388,
                "Every window lit",
                "Full choir + cedar",
                "The first leap opens across three octaves. Follow the last soprano holding the 110-cent step above home.",
            ),
            (
                433,
                "At the door",
                "Baritone + cedar, then cedar alone",
                "The call from across the valley comes back close enough to hear the air escape the pipe.",
            ),
        ],
    )


if __name__ == "__main__":
    subprocess.run(["node", Path(__file__).with_name("lights.mjs")], check=True)
    valley()
    mix()
    notes()
