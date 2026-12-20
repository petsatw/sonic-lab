"""Run with .venv/bin/python montage/test_melody.py. No user session writes."""

from pathlib import Path
from tempfile import TemporaryDirectory
import json
import math
import struct
import wave

import mido
import numpy as np
from melody import SR, deliver, read, validate, inbox
from melody_render import synth
from phrase_map import phrases, HOME
import server


def run(folder):
    f = HOME * 2 ** (110 / 1200)
    audio = folder / "solo.wav"
    t = np.arange(7200) / 12000
    raw = np.r_[np.sin(2 * np.pi * f * t), np.zeros(2400), np.sin(2 * np.pi * HOME * t)]
    with wave.open(str(audio), "wb") as stream:
        stream.setparams((1, 2, 12000, 0, "NONE", ""))
        stream.writeframes((raw * 16384).astype("<i2").tobytes())
    voice = read(audio)
    assert len(voice) == 2
    cents = 1200 * math.log2(voice[0]["hz"] / voice[1]["hz"])
    assert abs(cents - 110) < 0.2, cents
    assert len(voice[0]["curve"]) > 40
    assert voice[0]["at"] + voice[0]["dur"] < voice[1]["at"]
    xml = folder / "score.musicxml"
    xml.write_text("""<score-partwise><part id="p"><measure>
    <attributes><divisions>2</divisions></attributes>
    <direction><sound tempo="60"/></direction><note><rest/><duration>1</duration></note>
    <note><pitch><step>A</step><alter>0.1</alter><octave>4</octave></pitch>
    <duration>2</duration><tie type="start"/></note><direction><sound tempo="120"/></direction>
    <note><pitch><step>A</step><alter>0.1</alter><octave>4</octave></pitch>
    <duration>2</duration><tie type="stop"/></note>
    </measure></part></score-partwise>""")
    (x,) = read(xml)
    assert (x["at"], x["dur"]) == (0.5, 1.5)
    assert abs(x["hz"] - 440 * 2 ** (10 / 1200)) < 1e-6
    mid = folder / "line.mid"
    song = mido.MidiFile(ticks_per_beat=480)
    track = song.add_track()
    track.extend(
        [
            mido.Message("note_on", note=69, velocity=85),
            mido.Message("pitchwheel", pitch=4096, time=480),
            mido.MetaMessage("set_tempo", tempo=1000000),
            mido.Message("note_off", note=69, time=480),
        ]
    )
    song.save(mid)
    (m,) = read(mid)
    assert (m["hz"], m["dur"]) == (440, 1.5) and m["curve"][-1] == [1 / 3, 100, 1]
    try:
        validate([m, m], 2)
    except ValueError:
        pass
    else:
        raise AssertionError("Polyphony accepted")
    assert {k: len(v) for k, v in phrases().items()} == {2: 76, 3: 46, 4: 54}
    for v, score in phrases().items():
        validate(score[:2], score[1]["at"] + score[1]["dur"])
        line = deliver(
            folder,
            voice,
            "Test",
            voice=v,
            at=3,
            piece="passage-test",
            seconds=2,
            source="Montage",
            track="07/2",
        )
        assert (
            line == inbox(folder)[0]
            and line["trackId"] == "07/2"
            and line["seconds"] == 2
        )
        y = synth(line)
        assert y.shape == (SR * 2, 2) and np.isfinite(y).all() and y.max() > 0.001
        assert np.array_equal(y, synth(line))
        line["notes"][0]["vibrato"] = 35
        assert not np.array_equal(y, synth(line))
        line["notes"][0].pop("vibrato")
    assert not (folder / "montage-v1.json").exists()
    server.SAVE = folder
    server.session_file = folder / "montage-v1.json"
    server.works = {"07": {}}
    server.tracks = {"07": [None] * 5}
    meta = dict(piece="07", melody=line, frames=len(y), events=[dict(frame=0)])
    header = json.dumps(meta).encode()
    result = server.keep_take(
        struct.pack("<I", len(header)) + header + y.astype("<f4").tobytes()
    )
    key = result["key"]
    assert (
        json.loads(server.take_path(key).with_suffix(".json").read_text())["melody"]
        == line
    )
    clip = {
        "p": "07",
        "i": 4,
        "in": 0,
        "span": len(y),
        "offset": 0,
        "len": len(y),
        "at": 0,
        "gain": 0,
        "head": 0,
        "tail": 0,
        "start": 0,
        "take": key,
        "melodyVoice": 4,
    }
    pr = dict(length=len(y), rows=[dict(gain=0, mute=False, solo=False, clips=[clip])])
    assert server.store(dict(rev=0, projects={"test-edit": pr})) == 1
    loaded = server.session()["projects"]["test-edit"]
    assert np.array_equal(server.render(loaded, 0, len(y)) / server.SCALE, y)
    print("Audio, MIDI, MusicXML, drafts, three instruments, save and reload passed.")


if __name__ == "__main__":
    with TemporaryDirectory() as d:
        run(Path(d))
