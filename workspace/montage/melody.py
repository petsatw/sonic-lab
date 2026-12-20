"""Monophonic melody interchange, local inbox and instrument rendering."""

import argparse
import json
import math
import re
import subprocess
import sys
import threading
import uuid
from pathlib import Path
import numpy as np
from phrase_map import ROOT

sys.path.insert(0, str(ROOT / "crossings"))

SR = 48000
VOICES = {2: "Cedar pipe", 3: "Upper voice", 4: "Lower voice"}
FORMAT = "montage.melody.1"
lock = threading.Lock()


def require(test, message):
    if not test:
        raise ValueError(message)


def num(x, a, b):
    require(
        type(x) in (float, int) and a <= x <= b, f"Expected a number from {a} to {b}."
    )
    return x


def validate(notes, seconds):
    num(seconds, 0.015, 120)
    require(
        isinstance(notes, list) and 0 < len(notes) <= 1200,
        "Use 1 to 1200 notes in a passage.",
    )
    end = 0
    count = 0
    for n in notes:
        start = num(n["at"], 0, seconds)
        require(
            start >= end - 0.00001,
            "Two notes overlap. Choose one melody line or shorten the previous note.",
        )
        end = start + num(n["dur"], 0.005, seconds + 0.00001)
        require(
            end <= seconds + 0.00002, "The phrase runs past the end of the selection."
        )
        num(n["hz"], 16, 2400)
        num(n["force"], 0, 1.5)
        num(n.get("pan", 0), -0.95, 0.95)
        num(n.get("vol", 0.1), 0, 0.32)
        require(type(n.get("join", False)) is bool, "Invalid slide.")
        num(n.get("vibrato", 0), 0, 160)
        if "method" in n:
            require(
                type(n["method"]) is int and 0 <= n["method"] <= 5, "Invalid gesture."
            )
        prev = -1
        for u, x, y in n.get("hand", []):
            require(num(u, 0, 1) > prev, "Touch points must be in time order.")
            prev = u
            num(x, 0, 1)
            num(y, 0, 1)
            count += 1
        prev = -1
        for point in n.get("curve", []):
            u, c, v = point
            require(num(u, 0, 1) > prev, "Contour points must be in time order.")
            prev = u
            num(c, -2400, 2400)
            num(v, 0, 4)
            count += 1
    require(count <= 14000, "Too many contour points.")


def note(at, dur, hz, force=0.78, **kw):
    return dict(at=at, dur=dur, hz=hz, force=force, join=False, **kw)


def midi(path, part):
    import mido

    mf = mido.MidiFile(path)
    require(mf.type != 2 and mf.ticks_per_beat > 0, "Use a synchronous MIDI score.")
    tempo = 500000
    clock = 0
    pressed = {}
    bends = {}
    notes = []
    for msg in mido.merge_tracks(mf.tracks):
        clock += mido.tick2second(msg.time, mf.ticks_per_beat, tempo)
        if msg.type == "set_tempo":
            tempo = msg.tempo
        if not hasattr(msg, "channel") or (
            part is not None and msg.channel + 1 != part
        ):
            continue
        ch = msg.channel
        if msg.type == "pitchwheel":
            bends[ch] = msg.pitch * 200 / 8192
            for (k, _), (_, _, curve) in pressed.items():
                if k == ch:
                    curve[clock] = bends[ch]
        if msg.type not in ("note_on", "note_off"):
            continue
        key = (ch, msg.note)
        if msg.type == "note_on" and msg.velocity:
            require(key not in pressed, "Overlapping notes of the same pitch.")
            pressed[key] = (clock, msg.velocity, {clock: bends.get(ch, 0)})
        elif key in pressed:
            t, v, curve = pressed.pop(key)
            dur = clock - t
            if dur < 0.005:
                continue
            points = [[(a - t) / dur, c, 1] for a, c in curve.items() if a < clock]
            notes.append(
                note(
                    t,
                    dur,
                    440 * 2 ** ((msg.note - 69) / 12),
                    v / 127,
                    curve=points if any(x[1] for x in points) else [],
                )
            )
    require(not pressed, "MIDI has unfinished notes.")
    return sorted(notes, key=lambda n: n["at"])


def musicxml(path, part):
    from defusedxml.ElementTree import parse

    root = parse(path).getroot()
    for node in root.iter():
        node.tag = node.tag.split("}")[-1]
    parts = root.findall("part")
    require(
        parts and (part or len(parts) == 1),
        "Choose a MusicXML part with --part (starting at 1).",
    )
    require(1 <= (part or 1) <= len(parts), "No such MusicXML part.")
    beat = 0
    div = 1
    events = []
    changes = {0: 120}
    tied = {}
    for m in parts[(part or 1) - 1].findall("measure"):
        for el in m:
            if el.tag == "attributes":
                div = float(el.findtext("divisions", str(div)))
                require(
                    div > 0 and el.find("transpose") is None,
                    "Use concert pitch MusicXML.",
                )
            if el.tag == "direction":
                mark = el.find("sound")
                if mark is not None and "tempo" in mark.attrib:
                    changes[beat + float(el.findtext("offset", "0")) / div] = num(
                        float(mark.get("tempo")), 5, 1000
                    )
            if el.tag not in ["note", "forward", "backup"]:
                continue
            require(
                el.tag != "backup" and el.find("chord") is None,
                "Choose or extract a single MusicXML voice.",
            )
            d = float(el.findtext("duration", "0")) / div
            if el.tag == "note" and d > 0 and el.find("pitch") is not None:
                p = el.find("pitch")
                key = (
                    "C D EF G A B".index(p.findtext("step"))
                    + 12 * (1 + int(p.findtext("octave")))
                    + float(p.findtext("alter", "0"))
                )
                ties = {k.get("type") for k in el.findall("tie")}
                if "stop" in ties and key in tied:
                    e = tied.pop(key)
                    e[1] = beat + d
                else:
                    e = [beat, beat + d, key]
                    events.append(e)
                if "start" in ties:
                    tied[key] = e
            beat += d

    def sec(t):
        return sum(
            (min(t, b) - a) * 60 / changes[a] for a, b in zip(times, times[1:]) if a < t
        )

    times = sorted(changes) + [math.inf]
    return [
        note(sec(a), sec(b) - sec(a), 440 * 2 ** ((key - 69) / 12))
        for a, b, key in events
    ]


def audio(path):
    # Preserve the unsnapped trajectory. Split rests before compressing the pitch curve.
    raw = subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-protocol_whitelist",
            "file,pipe",
            "-i",
            str(path),
            "-t",
            "121",
            "-ar",
            "12000",
            "-ac",
            "1",
            "-f",
            "f32le",
            "-",
        ],
        check=True,
        capture_output=True,
        timeout=45,
    ).stdout
    x = np.frombuffer(raw, "<f4").astype(float)
    require(
        900 <= len(x) <= 12000 * 120,
        "Choose a recording between 75 ms and 120 seconds.",
    )
    samples = []
    for i in range(0, len(x) - 839, 120):
        y = x[i : i + 840]
        y = y - y.mean()
        rms = np.std(y)
        if rms < 1e-5:
            continue
        e = np.r_[0, np.cumsum(y * y)]
        n = np.arange(232)
        r = (
            2
            * np.correlate(y, y, "full")[839:1071]
            / (e[-1 - n] + e[-1] - e[n] + 1e-12)
        )
        peaks = np.flatnonzero((r[1:-1] > r[:-2]) & (r[1:-1] >= r[2:])) + 1
        peaks = peaks[peaks >= 10]
        if not len(peaks):
            continue
        p = peaks[np.argmax(r[peaks] >= 0.94 * r[peaks].max())]
        if r[p] < 0.66:
            continue
        k = p + 0.5 * (r[p - 1] - r[p + 1]) / (r[p - 1] - 2 * r[p] + r[p + 1])
        samples.append((i / 12000 + 0.035, 1200 * np.log2(12000 / k), rms, r[p]))
    require(
        len(samples) > 5, "No clear melody found. Try a single voice or instrument."
    )
    a = np.array(samples)
    ref = np.percentile(a[:, 2], 95)
    a = a[a[:, 2] > 0.052 * ref]
    notes = []
    for phrase in np.split(a, np.flatnonzero(np.diff(a[:, 0]) > 0.062) + 1):
        if len(phrase) < 5:
            continue
        t, c, v, q = phrase.T
        smooth = np.median(
            np.pad(c, 2, mode="edge")[np.arange(len(c))[:, None] + np.arange(5)], 1
        )
        # Adjacent stable regions are handles. Keep the measured bends within each handle.
        cuts = [0]
        for i in range(4, len(t) - 4):
            if (
                i - cuts[-1] >= 8
                and abs(
                    np.median(smooth[i : i + 5]) - np.median(smooth[max(0, i - 5) : i])
                )
                > 67
            ):
                cuts.append(i)
        cuts += [len(t)]
        for j, (lo, hi) in enumerate(zip(cuts, cuts[1:])):
            b = t[lo] if lo else t[lo] - 0.022
            end = t[hi] if hi < len(t) else t[-1] + 0.022
            center = float(np.median(smooth[lo:hi]))
            amp = float(np.percentile(v[lo:hi], 80))
            curve = [
                [
                    float((t[k] - b) / (end - b)),
                    float(np.clip(smooth[k] - center, -2400, 2400)),
                    float(min(2, v[k] / amp)),
                ]
                for k in range(lo, hi)
            ]
            notes.append(
                note(
                    float(b),
                    float(end - b),
                    float(2 ** (center / 1200)),
                    float(min(1, 0.95 * amp / ref) ** 0.64),
                    curve=curve,
                    confidence=float(q[lo:hi].mean()),
                )
            )
            notes[-1]["join"] = hi < len(t)
    return notes


def read(path, part=None):
    ext = path.suffix.lower()
    if ext in (".mid", ".midi"):
        return midi(path, part)
    if ext in (".musicxml", ".xml"):
        return musicxml(path, part)
    if ext == ".json":
        data = json.loads(path.read_text())
        return data["notes"] if isinstance(data, dict) else data
    require(
        ext
        in (
            ".wav",
            ".aif",
            ".aiff",
            ".flac",
            ".mp3",
            ".ogg",
            ".m4a",
            ".webm",
            ".aac",
            ".mp4",
        ),
        "Use a solo recording, MIDI, MusicXML or a melody JSON.",
    )
    return audio(path)


def shelf(save):
    d = save / "melodies"
    d.mkdir(parents=True, exist_ok=True)
    return d


def deliver(
    save,
    notes,
    name,
    voice=2,
    at=0,
    piece="07",
    source="Chat",
    *,
    seconds=None,
    track=None,
    patch=None,
):
    require(
        (voice in VOICES or re.fullmatch(r"lab:(0[1-9]|[1-3][0-9]|40)", str(voice)))
        and re.fullmatch("[0-9a-zA-Z-]{2,80}", piece),
        "Unknown destination.",
    )
    require(notes, "No notes in the chosen part.")
    length = max(n["at"] + n["dur"] for n in notes)
    if seconds is None:
        seconds = min(120, length + 0.6)
    validate(notes, seconds)
    num(at, 0, 3600 - seconds)
    key = uuid.uuid4().hex
    item = dict(
        format=FORMAT,
        id=key,
        name=name[:96],
        piece=piece,
        at=at,
        voice=voice,
        source=source,
        seconds=seconds,
        notes=notes,
    )
    if patch is not None:
        require(
            voice == "lab:" + patch["id"] and len(patch["c"]) == 4,
            "Invalid instrument.",
        )
        for value in patch["c"]:
            num(value, 0, 1)
        for key in ("position", "depth", "wet", "rate"):
            num(patch[key], 0, 1)
        num(patch["home"], 16, 2400)
        limit = 5 if int(patch["id"]) <= 10 else 2
        require(
            type(patch["method"]) is int and 0 <= patch["method"] <= limit,
            "Invalid gesture.",
        )
        item["patch"] = patch
    if source == "Montage":
        require(
            track is None or isinstance(track, str) and len(track) <= 96,
            "Invalid track.",
        )
        item["trackId"] = track
    p = shelf(save) / (key + ".json")
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(item, allow_nan=False))
    tmp.replace(p)
    return item


def inbox(save):
    return [
        json.loads(p.read_text())
        for p in sorted(
            shelf(save).glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True
        )
    ]


if __name__ == "__main__":
    import os

    cli = argparse.ArgumentParser()
    cli.add_argument("file", type=Path)
    cli.add_argument("--part", type=int, help="1-based MIDI channel or MusicXML part")
    cli.add_argument(
        "--voice",
        type=lambda x: x if x.startswith("lab:") else int(x),
        default=2,
        help="2, 3, 4 or lab:01 through lab:40",
    )
    cli.add_argument("--piece", default="07")
    cli.add_argument("--at", type=float, default=0)
    cli.add_argument("--name")
    cli.add_argument(
        "--transpose", type=float, default=0, help="uniform shift in cents"
    )
    cli.add_argument("--stretch", type=float, default=1)
    args = cli.parse_args()
    line = read(args.file, args.part)
    for n in line:
        n["hz"] *= 2 ** (args.transpose / 1200)
        n["at"] *= args.stretch
        n["dur"] *= args.stretch
    item = deliver(
        Path(os.getenv("MONTAGE_SAVE", ROOT / "runs/montage/sessions")),
        line,
        args.name or args.file.stem,
        args.voice,
        args.at,
        args.piece,
        args.file.suffix[1:].upper(),
    )
    print(f"{len(line)} notes · {item['seconds']:.3f}s · #{args.piece}~{item['id']}")
