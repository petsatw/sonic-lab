"""Generate editable Salt Embers 3 auditions and an arrangement in the studio."""

from pathlib import Path
import json
import sys
import numpy as np
from studio.core import Studio, save, load, digest
from studio.audio import read, write
from studio.export import export, loudness
from studio.tuning import hz
from studio.listen import compare

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
RATE = 48000


def performance(name, length, events, cue):
    return {
        "schema": "performance/1",
        "id": name,
        "duration_s": str(length),
        "layout": ["L", "R"],
        "events": events,
        "experiment": {"question": cue},
    }


def field(name, start, length, gain=1, ratio="1", **controls):
    pitch = dict(base_hz=22, ratio=ratio)
    return dict(
        id=name,
        start_s=str(start),
        duration_s=str(length),
        instrument="plasma@1",
        bus=name,
        frequency_hz=hz(pitch),
        pitch=pitch,
        peak_linear=gain,
        **controls,
    )


def auditions():
    for g in load(HERE / "gestures.json"):
        voice = field("field", 0, g["duration"], plasma=g["plasma"])
        if "bend" in g:
            voice["bend"] = g["bend"]
        yield performance(g["id"], g["duration"], [voice], g["cue"])
    for ratio in ["3/2", "2061/2000", "7/5"]:
        voices = [
            field("floor", 0, 30, 0.76),
            field(
                "satellite",
                6,
                21,
                0.31,
                ratio,
                fade_in_s="4",
                fade_out_s="5",
                plasma={"cluster": [[0, 8], [1, 8]]},
            ),
        ]
        yield performance(
            "interval-" + ratio.replace("/", "-"),
            30,
            voices,
            "When the second pitch enters, can you still follow the bass?",
        )
    notes = []
    for i, ratio in enumerate(["1", "9/8", "5/4", "3/2", "7/4", "3/2", "5/4", "1"]):
        note = field(
            "key" + str(i), i * 3, 5, 0.78, ratio, fade_in_s="0.16", fade_out_s="2"
        )
        note["bus"] = "keyboard"
        notes.append(note)
    yield performance(
        "steps", 27, notes, "Does the seventh feel like an arrival or a question?"
    )
    yield arrangement()


def arrangement():
    voice = load(HERE / "gestures.json")[6]
    events = [field("field", 0, 90, 0.78, plasma=voice["plasma"])]
    for i, (start, ratio, length) in enumerate(
        [(21, "3/2", 17), (50, "7/5", 16), (68, "3/2", 13)]
    ):
        events.append(
            field(
                f"shadow{i}",
                start,
                length,
                0.16,
                ratio,
                fade_in_s="4",
                fade_out_s="6",
                plasma={"body": [[0, 35], [1, 48]], "surface": [[0, 120], [1, 70]]},
            )
        )
        events[-1]["bus"] = "shadow"
    for i, (start, r) in enumerate(
        [
            (13, "1"),
            (17, "9/8"),
            (23, "3/2"),
            (30, "5/4"),
            (41, "1"),
            (45, "9/8"),
            (51, "7/5"),
            (58, "5/4"),
            (66, "1"),
            (70, "9/8"),
            (76, "3/2"),
        ]
    ):
        pitch = {"base_hz": 176, "ratio": r}
        pan = (-1) ** i * 0.48
        events.append(
            dict(
                id=f"glass{i}",
                instrument="bank@1",
                bus="glass",
                start_s=str(start),
                duration_s="6",
                peak_linear=0.042,
                pitch=pitch,
                frequency_hz=hz(pitch),
                partials=[
                    [1, 1],
                    [2.003, 0.44],
                    [3.01, 0.17],
                    [5.23, 0.051],
                    [8.1, 0.036],
                ],
                fade_in_s="0.12",
                fade_out_s="1.6",
                decay_s=1.71,
                pan=[[0, pan], [1, -pan * 0.35]],
            )
        )
    for i, (start, r, span) in enumerate(
        [(25, "5/4", 6), (32, "1", 5), (54, "7/6", 8), (72, "5/4", 6), (78, "1", 6)]
    ):
        pitch = {"base_hz": 88, "ratio": r}
        events.append(
            dict(
                id=f"reed{i}",
                instrument="reed@2",
                bus="reed",
                start_s=str(start),
                duration_s=str(span),
                peak_linear=0.036,
                pitch=pitch,
                frequency_hz=hz(pitch),
                fade_in_s="1.75",
                fade_out_s="2.5",
                air=0.018,
                pan=[[0, -0.18], [1, 0.24]],
                bend=[[0, -46], [0.3, 0], [0.82, 5], [1, -16]],
            )
        )
    out = performance(
        "low-light",
        90,
        events,
        "Can the field carry a phrase when glass and reed enter, especially at 0:51?",
    )
    out["mix"] = dict(
        sends={"glass": 0.54, "reed": 0.35},
        taps=[
            [0.43, 0.32, True],
            [0.83, 0.21, False],
            [1.27, 0.13, True],
            [2.15, 0.08, False],
        ],
    )
    return out


def main(dest):
    dest.mkdir(parents=True, exist_ok=False)
    studio = Studio(ROOT / "runs")
    index = {}
    for performance_input in auditions():
        name = performance_input["id"]
        r = studio.run(performance_input)
        source = Path(r["path"])
        audio = source / ("mix.wav" if "mix.wav" in r["files"] else "dry.wav")
        levels = loudness(audio)
        gain_db = min(-23.6 - levels["integrated_lufs"], -2 - levels["true_peak_dbtp"])
        rate, x = read(audio)
        write(
            dest / (name + ".wav"),
            x.astype(float) * 10 ** (gain_db / 20),
            rate,
            True,
            dither=177,
        )
        index[name] = dict(
            id=r["id"],
            plan=r["plan_id"],
            metrics=levels,
            trim_db=gain_db,
            prompt=performance_input["experiment"]["question"],
            sha256=digest((dest / (name + ".wav")).read_bytes()),
        )
        print(name, levels, flush=True)
    pair = compare(
        studio, index["interval-3-2"]["id"], index["interval-2061-2000"]["id"]
    )
    package = export(studio, index["low-light"]["id"], dest / "Low-Light-session")
    selection = [
        ("reference", 10),
        ("breath", 6),
        ("opening", 12),
        ("current", 8),
        ("distance", 17),
        ("glide", 9),
    ]
    reel = np.zeros((71 * RATE, 2))
    fade = np.sin(np.linspace(0, np.pi / 2, RATE // 3)) ** 2
    for i, (name, at) in enumerate(selection):
        x = read(dest / (name + ".wav"))[1][at * RATE : (at + 11) * RATE].copy()
        x[: len(fade)] *= fade[:, None]
        x[-len(fade) :] *= fade[::-1, None]
        reel[i * 12 * RATE : (i * 12 + 11) * RATE] = x
    write(dest / "Six-gestures.wav", reel, RATE, True)
    save(
        dest / "auditions.json",
        dict(takes=index, pair=pair, package=package["take"], reel=selection),
    )
    print(json.dumps(pair))


if __name__ == "__main__":
    main(Path(sys.argv[1]).resolve())
