"""Small, strict WAV boundary. DSP arrays always have (frames, channels)."""

import struct
import wave
import numpy as np


def check(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    with path.open("rb") as f:
        magic, size, kind = struct.unpack("<4sI4s", f.read(12))
        check(
            (magic, kind) == (b"RIFF", b"WAVE") and size + 8 == path.stat().st_size,
            "invalid RIFF length or format",
        )
        fmt = data = None
        while header := f.read(8):
            name, n = struct.unpack("<4sI", header)
            chunk = f.read(n)
            check(len(chunk) == n, "truncated WAV")
            if n % 2:
                f.read(1)
            if name == b"fmt ":
                fmt = struct.unpack("<HHIIHH", chunk[:16])
            if name == b"data":
                data = chunk
    check(fmt and data, "missing WAV data")
    code, c, sr, _, stride, bits = fmt
    check(
        c in (1, 2) and stride == c * bits // 8 and len(data) % stride == 0,
        "bad WAV shape",
    )
    if (code, bits) == (3, 32):
        x = np.frombuffer(data, "<f4")
    elif (code, bits) == (1, 24):
        a, b, d = np.frombuffer(data, "u1").reshape(-1, 3).astype("i4").T
        x = (((a | (b << 8) | (d << 16)) ^ 8388608) - 8388608) / 8388608
    else:
        raise ValueError("expected float32 or PCM24 WAV")
    check(np.isfinite(x).all(), "non-finite WAV samples")
    return sr, x.reshape(-1, c)


def write(path, x, sr, pcm=False, dither=None):
    check(np.isfinite(x).all(), "invalid samples")
    n, c = x.shape
    if pcm:
        y = x * 8388608.0
        if dither is not None:
            rng = np.random.default_rng(dither)
            y = y + (rng.random(x.shape) - rng.random(x.shape)) * (x != 0)
        y = np.rint(y)
        check(y.min() >= -8388608 and y.max() < 8388608, "PCM clipping")
        with wave.open(str(path), "wb") as out:
            out.setparams((c, 3, sr, n, "NONE", "raw"))
            out.writeframes(y.astype("<i4").view("u1").reshape(-1, 4)[:, :3].tobytes())
    else:
        with path.open("wb") as out:
            out.write(
                struct.pack(
                    "<4sI4s4sIHHIIHH4sII4sI",
                    b"RIFF",
                    48 + x.size * 4,
                    b"WAVE",
                    b"fmt ",
                    16,
                    3,
                    c,
                    sr,
                    sr * c * 4,
                    c * 4,
                    32,
                    b"fact",
                    4,
                    n,
                    b"data",
                    x.size * 4,
                )
            )
            out.write(x.astype("<f4").tobytes())


def rms(x):
    return float(np.sqrt(np.mean(np.square(x, dtype=float))))


def measure(x):
    peak = float(np.max(abs(x)))
    return dict(
        frames=len(x),
        channels=x.shape[1],
        peak_linear=peak,
        rms_linear=rms(x),
        peak_dbfs=float(20 * np.log10(peak)) if peak else None,
        mono_rms=rms(x.mean(axis=1)),
    )
