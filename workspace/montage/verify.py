"""Check every available instrument set and a cross-piece edit. No session changes."""

import sys
import hashlib
import subprocess
import numpy as np
import server as s


def clip(p, i):
    return dict(
        p=p, i=i, at=0, len=s.N, head=0, tail=0, gain=0, offset=0, span=s.N, **{"in": 0}
    )


def row(c):
    return dict(gain=0, solo=False, mute=False, clips=[c])


def original(p):
    return dict(length=s.N, rows=[row(clip(p, i)) for i in range(len(s.tracks[p]))])


def main():
    s.load()
    s.refresh()
    data = s.catalog()
    print(len(data["works"]), "works", len(data["marks"]), "marks")
    for p in s.tracks:
        project = original(p)
        s.validate(project)
        digest = hashlib.sha256()
        for t in range(0, s.N, s.SR * 4):
            x = s.render(project, t, s.SR * 4)
            digest.update(s.packed(x))
        decoded = subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                str(s.BASE / p / "mix.wav"),
                "-f",
                "s24le",
                "-",
            ]
        )
        assert (
            len(decoded) == s.N * 6
            and digest.digest() == hashlib.sha256(decoded).digest()
        ), p
        del decoded
        print(p, len(project["rows"]), "tracks, 24-bit export null passed", flush=True)
    if len(s.tracks) > 1:
        a, b = list(s.tracks)[:2]
        base = original(a)
        c = clip(b, 0)
        c.update({"in": s.SR * 52, "at": s.SR * 15, "len": s.SR * 12})
        base["rows"].append(row(c))
        s.validate(base)
        out = s.render(base, s.SR * 14, s.SR * 15)
        ref = s.render(original(a), s.SR * 14, s.SR * 15)
        ref[s.SR : 13 * s.SR] += s.tracks[b][0][52 * s.SR : 64 * s.SR]
        assert np.array_equal(out, ref)
        print("Cross-piece instrument layer passed.")
    if len(s.tracks) != len(s.works) or s.notes:
        print("Stereo only or missing", s.notes, list(set(s.works) - set(s.tracks)))
        sys.exit(1)


if __name__ == "__main__":
    main()
