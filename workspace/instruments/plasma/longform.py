"""Render an uninterrupted 10 minute gesture without materializing the entire buffer."""

import json
import subprocess
import sys
import wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).parent
ENGINE = HERE.parents[1] / "studio" / "plasma.cjs"


def main(output):
    spec = HERE / "long.json"
    frames = json.loads(spec.read_text())["frames"]
    with output.open("xb") as f, wave.open(f, "wb") as wav, spec.open("rb") as source:
        wav.setparams((2, 3, 48000, frames, "NONE", "raw"))
        with subprocess.Popen(
            ["node", str(ENGINE)], stdin=source, stdout=subprocess.PIPE
        ) as proc:
            for i in range(0, frames, 65536):
                n = min(frames - i, 65536)
                x = np.frombuffer(proc.stdout.read(n * 8), "<f4")
                if x.size != 2 * n or not np.all(np.abs(x) < 1):
                    raise ValueError("invalid audio block")
                pcm = np.rint(x.astype(float) * 8388608).astype("<i4")
                wav.writeframesraw(pcm.view("u1").reshape(-1, 4)[:, :3].tobytes())
            if proc.stdout.read(1) or proc.wait() != 0:
                raise ValueError("unexpected output")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
