"""Verify isolated prints, reconcile 24-bit rounding, build waveform overviews."""

from print_parts import BASE, OUT, EXTRAS, names, np, sp, json, sys
import time
import hashlib

SR = 48000
FRAMES = SR * 480
SCALE = 1 << 23


def conform(p):
    root = OUT / p
    files = [root / f"{i}.f32" for i in range(len(names(p)))]
    target = root / "parts.json"
    if not all(f.exists() for f in files):
        return False
    if target.exists() and min(
        target.stat().st_mtime,
        *(
            f.with_suffix(".pcm").stat().st_mtime
            if f.with_suffix(".pcm").exists()
            else 0
            for f in files
        ),
    ) > max(
        [f.stat().st_mtime for f in files] + [(BASE / p / "mix.wav").stat().st_mtime]
    ):
        return True
    target.unlink(missing_ok=True)
    score = json.loads((BASE / p / "track.json").read_text())
    raw = sp.check_output(
        ["ffmpeg", "-v", "error", "-i", BASE / p / "mix.wav", "-f", "f32le", "-"]
    )
    assert hashlib.sha256(raw).hexdigest() == score["hash"]
    master = np.frombuffer(raw, "<f4").reshape(FRAMES, 2)
    arrays = [np.memmap(f, "<f4", "r", shape=master.shape) for f in files]
    dest = [
        np.memmap(f.with_suffix(".tmp"), "<i4", "w+", shape=master.shape) for f in files
    ]
    worst = 0
    squares = 0
    peaks = [[] for _ in range(len(arrays) + 1)]
    for j in range(0, FRAMES, SR * 3):
        sl = slice(j, j + SR * 3)
        x = np.stack([a[sl] for a in arrays]).astype(float)
        delta = master[sl] - x.sum(0)
        worst = max(worst, abs(delta).max())
        squares += np.sum(delta**2)
        # Assign only quantization error, at each sample, to the strongest signal.
        quant = np.rint(x * SCALE).astype(np.int32)
        exact = (master[sl] * SCALE).astype(np.int32)
        diff = exact - quant.sum(0)
        i = np.argmax(abs(quant), axis=0)
        for k, out in enumerate(dest):
            quant[k] += np.where(i == k, diff, 0).astype(np.int32)
            out[sl] = quant[k]
        assert np.array_equal(quant.sum(0), exact)
        for row, a in zip(peaks, [*quant, exact]):
            row.extend(np.max(abs(a.reshape(-1, 4800)), axis=1).tolist())
    rms = (squares / (2 * FRAMES)) ** 0.5
    print(
        p,
        "peak error",
        worst,
        "rms",
        rms,
        "loudest",
        [round(max(row) / SCALE, 4) for row in peaks],
        flush=True,
    )
    if worst > 0.00001 or rms > 0.00000025 or not all(max(row) > 0 for row in peaks):
        raise ValueError(f"{p} needs source revision")
    for f, d in zip(files, dest):
        d.flush()
        f.with_suffix(".tmp").replace(f.with_suffix(".pcm"))
    parts = []
    for name, row in zip(names(p) + ["Full mix"], peaks):
        high = max(row)
        parts.append(
            dict(
                name=name,
                peak=high,
                peaks=bytes(
                    min(255, round(255 * (v / high) ** 0.57)) for v in row
                ).hex(),
            )
        )
    tmp = target.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(dict(parts=parts, hash=score["hash"], peakError=worst, rmsError=rms))
    )
    tmp.replace(target)
    return True


if __name__ == "__main__":
    todo = list(EXTRAS)
    while todo:
        for p in todo.copy():
            try:
                if conform(p):
                    todo.remove(p)
            except ValueError as err:
                print(err, flush=True)
                todo.remove(p)
        if "--wait" not in sys.argv:
            break
        if todo:
            time.sleep(6)
