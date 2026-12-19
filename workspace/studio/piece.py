"""Still Water, Two Moons. Score builder and section compiler."""

from copy import deepcopy
from decimal import Decimal
from .audio import check
from .core import digest, encode, identifier, seconds
from .studies import performance, tone, GLASS
from .tuning import hz, rank

ROOM = [
    [0.079, 0.26, True],
    [0.151, 0.18, False],
    [0.239, 0.14, True],
    [0.379, 0.12, False],
    [0.5, 0.22, True],
    [0.613, 0.095, False],
    [0.829, 0.09, True],
    [1, 0.12, False],
    [1.243, 0.065, True],
    [1.5, 0.045, True],
]
SENDS = {"voice": 0.39, "glass": 0.61, "tide": 0.18, "air": 0.36}
MOTIF = [(0, 1.94, 0), (2.45, 0.77, 1), (3.5, 2.4, 3), (6.65, 1.52, 2), (8.6, 3.38, 0)]
# Ratio candidates from adjacent and nonadjacent partials of the same glass bank.
SCALE = ["1", "427/311", "311/203", "203/100", "427/203"]


def scale_study():
    cases = []
    for clash in [False, True]:
        ratios = SCALE.copy()
        if clash:
            ratios[3] = "2"
        events = []
        for i, k in enumerate([0, 1, 2, 3, 4, 3, 2, 0]):
            pitch = dict(base_hz=220, ratio=ratios[k])
            events.append(
                tone(
                    f"key{i}",
                    hz(pitch),
                    i * 0.875,
                    1.31,
                    pitch=pitch,
                    instrument="bank@1",
                    partials=GLASS,
                    fade_in_s="0.013",
                    fade_out_s="0.25",
                    decay_s=0.59,
                )
            )
        events.append(
            tone(
                "anchor",
                220,
                0,
                7.7,
                instrument="bank@1",
                partials=GLASS,
                peak_linear=0.034,
            )
        )
        cases.append(
            performance(
                "scale-clash" if clash else "scale-aligned",
                8,
                events,
                experiment=dict(
                    question="Can one compressed degree redirect the descent?",
                    control="scale-aligned",
                    predictions=rank(GLASS),
                ),
            )
        )
    return cases


def section(name, length, mode, ending="home"):
    events = []

    def place(bus, at, span, amplitude, left, right, pitch=None, **kw):
        key = f"{name}-{len(events):03}"
        common = dict(
            id=key,
            instrument="air@1",
            bus=bus,
            start_s=str(round(at, 5)),
            duration_s=str(round(span, 5)),
            peak_linear=amplitude,
            pan=[[0, left], [1, right]],
            fade_in_s="0.08",
            fade_out_s="0.24",
        )
        if pitch:
            common.update(pitch=pitch, frequency_hz=hz(pitch), instrument="reed@1")
        common.update(kw)
        events.append(common)

    def ratio(base, r="1"):
        return dict(base_hz=base, ratio=r)

    def degree(k):
        if mode == 2:
            return dict(base_hz=220, period=3, divisions=13, step=[0, 1, 5, 8][k])
        return ratio(220, (["1", "9/8", "5/4", "3/2"] if mode == 0 else SCALE)[k])

    def bell(at, pitch, pan, gain=0.066, span=2.42):
        place(
            "glass",
            at,
            span,
            gain,
            pan,
            -pan * 0.66,
            pitch,
            instrument="bank@1",
            partials=GLASS,
            fade_in_s="0.009",
            fade_out_s="0.36",
            decay_s=span * 0.21,
        )

    def low(at, span, pitch, gain):
        place(
            "tide",
            at,
            span,
            gain,
            -0.16,
            0.17,
            pitch,
            instrument="bank@1",
            partials=[[1, 1], [2, 0.28], [3.11, 0.08]],
            fade_in_s="0.74",
            fade_out_s="0.88",
            depth=0.16,
            am_hz=2,
            level=[[0, 0.5], [0.45, 1], [1, 0.62]],
        )

    def mist(at, span, pan):
        place(
            "air",
            at,
            span,
            0.014,
            pan,
            -pan,
            fade_in_s="0.48",
            fade_out_s="0.68",
            level=[[0, 0.2], [0.33, 0.77], [0.53, 0.49], [0.76, 1], [1, 0.24]],
            depth=0.19,
            am_hz=2,
        )

    for i, (at, span, k) in enumerate(MOTIF):
        if mode == 3 and i == 4:
            continue
        pitch = degree(k)
        if mode == 3 and k == 3:
            pitch = ratio(220, "2")
        start = 0.54 + at + ([0, 0.15, -0.05, 0.22, 0.05][i] if mode == 2 else 0)
        place(
            "voice",
            start,
            span,
            [0.102, 0.071, 0.094, 0.078, 0.105][i],
            -0.22 + 0.08 * i,
            0.15 - 0.08 * i,
            pitch,
            instrument="reed@1" if mode == 0 else "reed@2",
            air=0.047,
            bend=[
                [0, -34],
                [0.08, -4],
                [0.23, 2],
                [0.53, 0],
                [0.69, 5],
                [0.79, -3],
                [0.89, 3],
                [1, -18],
            ],
            level=[[0, 0.6], [0.24, 1], [0.51, 0.76], [0.8, 0.91], [1, 0.45]],
            fade_in_s=str([0.18, 0.043, 0.14, 0.1, 0.22][i]),
            fade_out_s="0.27",
        )
    if mode == 0:
        mist(5.74, 2.34, -0.68)
        low(8.97, 6.25, ratio(110), 0.063)
        for j, k in enumerate([3, 1, 0]):
            bell(12.1 + j * 0.83, degree(k), (-1) ** j * 0.53, 0.047, 2.28)
    if mode == 1:
        low(0.12, 6.28, ratio(110), 0.072)
        low(6.18, 5.85, ratio(110, "311/203"), 0.057)
        low(11.72, 7.48, ratio(110), 0.071)
        mist(9.22, 5.2, 0.76)
        for j, k in enumerate([0, 2, 1, 3, 2, 0, 1, 4, 3, 2, 1, 0]):
            bell(
                3.32 + j * 1.25,
                ratio(220 if j % 3 else 440, SCALE[k]),
                (-1) ** j * 0.73,
                0.072,
            )
        # Add 440 Hz beside the overlapping 446.6 Hz bell.
        bell(15.82, ratio(440), 0.29, 0.083, 3.35)
    if mode == 2:
        mist(0.08, 5.12, 0.84)
        mist(11.85, 3.8, -0.71)
        low(1.42, 7.21, degree(0), 0.059)
        low(8.75, 5.89, ratio(110, "3/2"), 0.055)
        for j, k in enumerate([0, 1, 3, 2, 1, 0, 3, 1, 2, 3, 1, 0, 2, 1, 0]):
            bell(
                4.34 + j * 0.66,
                degree(k),
                (-1) ** j * 0.8,
                0.046 + 0.009 * (j % 3),
                1.56,
            )
    if mode == 3:
        mist(1.76, 3.96, -0.51)
        low(0.22, 8.12, ratio(110), 0.045)
        # Hold the breath across the break before the last long note.
        mist(9.12, 3.18, 0.69)
        pitch = ratio(220) if ending == "home" else ratio(220, "311/203")
        place(
            "voice",
            11.45,
            5.96,
            0.108,
            -0.06,
            0.06,
            pitch,
            instrument="reed@1",
            air=0.03,
            fade_in_s="0.41",
            fade_out_s="1.74",
            bend=[[0, -32], [0.19, 0], [0.8, 0], [1, -7]],
            level=[[0, 0.64], [0.25, 1], [1, 0.48]],
        )
        bell(11.48, ratio(220, "203/100"), 0.6, 0.055, 4.65)
        low(11.1, 6.45, ratio(110), 0.066)
    return dict(
        id=name,
        revision=2 if mode == 3 and ending == "open" else 1,
        duration_s=str(length),
        events=events,
    )


def score(ending="home"):
    check(ending in ("home", "open"), "choose home or open")
    sections = [
        section(name, n, i, ending)
        for i, (name, n) in enumerate(
            [("shore", 18), ("refraction", 22), ("crossing", 18), ("return", 21)]
        )
    ]
    return dict(
        schema="score/1",
        title="Still Water, Two Moons",
        ending=ending,
        sections=sections,
        room=ROOM,
        sends=SENDS,
        motif=MOTIF,
        scale=SCALE,
    )


def compile_score(source, selection=None):
    check(source["schema"] == "score/1", "unsupported score")
    check(source["sections"], "empty score")
    ids = [identifier(s["id"]) for s in source["sections"]]
    check(
        len(ids) == len(set(ids)) and (selection is None or selection in ids),
        "duplicate or unknown section",
    )
    cursor = Decimal(0)
    events = []
    timeline = []
    for s in source["sections"]:
        if selection and s["id"] != selection:
            continue
        length = seconds(s["duration_s"])
        check(
            length > 0 and (length * 48000).denominator == 1,
            "section must span whole frames at 48 kHz",
        )
        check(
            type(s["revision"]) is int and s["revision"] > 0, "invalid section revision"
        )
        end = Decimal(s["duration_s"])
        for original in s["events"]:
            e = deepcopy(original)
            seconds(e["start_s"])
            seconds(e["duration_s"])
            last = Decimal(e["start_s"]) + Decimal(e["duration_s"])
            delay = (
                max([Decimal(str(t[0])) for t in source["room"]], default=Decimal(0))
                if e["bus"] in source["sends"]
                else 0
            )
            check(last + delay <= end, "section crosses effect boundary")
            e["start_s"] = str(cursor + Decimal(e["start_s"]))
            events.append(e)
        timeline.append(
            dict(
                id=s["id"],
                revision=s["revision"],
                sha256=digest(encode(s)),
                start_s=str(cursor),
                duration_s=s["duration_s"],
            )
        )
        cursor += end
    buses = {e["bus"] for e in events}
    sends = {k: v for k, v in source["sends"].items() if k in buses}
    return performance(
        "two-moons-" + source["ending"] + "-" + (selection or "all"),
        cursor,
        events,
        layout=["L", "R"],
        score=dict(title=source["title"], timeline=timeline, source=source),
        mix=dict(sends=sends, taps=source["room"] if sends else []),
    )
