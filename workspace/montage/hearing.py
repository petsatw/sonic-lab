"""Passage measurements from stereo renders. No target aesthetic or ranking."""

import numpy as np

RATE = 48000
EDGES = [20, 80, 200, 600, 1500, 4000, 10000, 20000]


def levels(audio):
    rms = float(np.sqrt(np.mean(np.square(audio, dtype=float))))
    return dict(
        peak=float(np.abs(audio).max()),
        rms=rms,
        rmsDbFS=float(20 * np.log10(rms)) if rms else None,
    )


def spectrum(audio):
    # Average power across channels before peak picking so antiphase survives.
    n = 32768
    x = audio[:n]
    spec = np.fft.rfft(x * np.hanning(len(x))[:, None], n=n, axis=0)
    power = np.mean(abs(spec) ** 2, axis=1)
    f = np.fft.rfftfreq(n, 1 / RATE)
    bands = np.histogram(f, EDGES, weights=power)[0]
    bands /= max(float(bands.sum()), 1e-30)
    peaks = np.flatnonzero((power[1:-1] > power[:-2]) & (power[1:-1] >= power[2:])) + 1
    peaks = peaks[(f[peaks] >= 20) & (f[peaks] <= 20000)]
    peaks = peaks[np.argsort(power[peaks])[::-1][:16]]
    amp = np.sqrt(power[peaks])
    amp /= max(float(amp.sum()), 1e-15)
    # Parabolic interpolation on the log spectrum.
    left, center, right = np.log(
        power[peaks[None, :] + np.arange(-1, 2)[:, None]] + 1e-30
    )
    hz = (
        (peaks + 0.5 * (left - right) / np.minimum(left - 2 * center + right, -1e-15))
        * RATE
        / n
    )
    return hz, amp, bands


def interaction(a, b, ratios):
    # Sethares approximation to pairwise sensory roughness, cross-source only.
    f, x, _ = a
    g, y, _ = b
    low = f[:, None, None]
    high = g[None, :, None] * ratios
    d = abs(low - high) * 0.24 / (0.0207 * np.minimum(low, high) + 18.96)
    return np.sum(
        x[:, None, None] * y[None, :, None] * (np.exp(-3.5 * d) - np.exp(-5.75 * d)),
        axis=(0, 1),
    )


def analyze(audio, other=None):
    result = dict(**levels(audio), bandEdgesHz=EDGES, windows=[])
    cents = np.arange(-100, 101, 5)
    total = np.zeros(len(cents))
    active = 0
    for i in range(0, len(audio), 32768):
        x = audio[i : i + 32768]
        if len(x) < 4096:
            continue
        a = spectrum(x)
        row = dict(
            at=i / RATE,
            **levels(x),
            peaksHz=a[0][:6].round(2).tolist(),
            bandFractions=a[2].round(5).tolist(),
        )
        if other is not None:
            y = other[i : i + 32768]
            b = spectrum(y)
            if min(row["rms"], levels(y)["rms"]) > 1e-6 and len(a[0]) and len(b[0]):
                scores = interaction(a, b, 2 ** (cents / 1200))
                total += scores
                active += 1
                row.update(
                    roughness=float(scores[len(cents) // 2]),
                    sharedBands=np.flatnonzero((a[2] > 0.1) & (b[2] > 0.1)).tolist(),
                )
        result["windows"].append(row)
    if other is not None:
        result.update(
            other=levels(other),
            jointWindows=active,
            shiftOtherCents=cents.tolist(),
            roughness=(total / active).tolist() if active else None,
        )
    return result
