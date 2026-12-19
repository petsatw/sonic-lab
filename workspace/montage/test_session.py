"""Local session tests. Run from the workspace with .venv/bin/python montage/test_session.py."""

from tempfile import TemporaryDirectory
from pathlib import Path
from copy import deepcopy
import json
import struct
import numpy as np
import server as s
from verify import clip, row


def check():
    with TemporaryDirectory() as folder:
        s.SAVE = Path(folder)
        s.session_file = s.SAVE / "montage-v1.json"
        s.load()
        original = s.session()
        assert original == dict(rev=0, projects={})
        c = clip("07", 5)
        c.update({"in": 133 * s.SR + 21, "len": 73113, "offset": 133 * s.SR + 21})
        pr = dict(length=c["len"], rows=[row(c)], markers=[], title="A tape gesture")
        pr["rows"][0]["name"] = "Tape returns"
        saved = dict(
            title=pr["title"],
            project=pr,
            scope="Tape returns",
            origin="07",
            a=c["in"],
            b=c["in"] + c["len"],
            note="Independent session test",
            sourceTitle="A Copy of a Copy",
        )
        session = dict(
            rev=0,
            projects={},
            passages={"passage-test": saved},
            favorites={"07": True, "02": False},
        )
        assert s.store(deepcopy(session)) == 1
        assert s.store(deepcopy(session)) is None
        session["rev"] = 1
        assert s.session() == session
        bad = deepcopy(session)
        bad["passages"]["passage-test"]["b"] += 1
        try:
            s.store(bad)
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid length was saved")
        assert s.session() == session
        next_session = deepcopy(session)
        next_session["projects"]["edit-test"] = deepcopy(pr)
        next_session["projects"]["edit-test"]["rows"][0]["gain"] = -4
        assert s.store(next_session) == 2
        assert json.loads((s.SAVE / "previous.json").read_text()) == session
        assert s.session()["passages"] == session["passages"]
        meta = {"piece": "07", "frames": 64, "events": [{"frame": 4, "type": "bow"}]}
        header = json.dumps(meta).encode()
        audio = np.linspace(-0.1, 0.1, 128, dtype="<f4").reshape(64, 2)
        payload = struct.pack("<I", len(header)) + header + audio.tobytes()
        key = s.keep_take(payload)["key"]
        assert json.loads(s.take_path(key).with_suffix(".json").read_text()) == meta
        for bad_payload in (payload[:-1], payload[:-512] + bytes(512)):
            try:
                s.keep_take(bad_payload)
            except ValueError:
                pass
            else:
                raise AssertionError("Invalid take accepted")
        s.tracks["07"] = [np.full((64, 2), 331, dtype=np.int32)] * 2
        take = clip("07", 1)
        take.update(at=5, len=37, take=key, start=6)
        before = dict(clip("07", 1), len=5)
        after = dict(clip("07", 1), at=42, len=22)
        part = dict(row(take), clips=[before, take, after])
        project = dict(length=64, rows=[part], title="Performance")
        s.validate(project)
        current = s.session()
        current["projects"]["edit-take"] = project
        assert s.store(current) == 3
        restored = s.session()["projects"]["edit-take"]
        out = s.render(restored, 0, 64)
        assert np.all(out[:5] == 331) and np.all(out[42:] == 331)
        np.testing.assert_array_equal(out[5:42] / s.SCALE, audio[6:43])
        assert s.packed(out[7:24]) == s.packed(s.render(restored, 7, 17))
        print("Takes survive reload and preserve the surrounding audio.")
        print(
            "Saved passages, independent edits, conflicts, rollback and backups passed."
        )


if __name__ == "__main__":
    check()
