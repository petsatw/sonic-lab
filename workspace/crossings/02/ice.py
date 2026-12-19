"""Two contact sounds from the same plate. Stereo output at 48 kHz."""

import numpy as np

turn = 2 * np.pi


def rise(u):
    x = np.clip(u, 0, 1)
    return x * x * (3 - 2 * x)


def sheet(rng, length, hz, contour, pan, pressure):
    # A large sheet in bending. Each mode couples differently to tension.
    # Work at 6 kHz since even the highest excited mode is below 1500 Hz.
    sr = 6000
    t = np.arange(round(length * sr)) / sr
    x = np.zeros((len(t), 2))
    strain = np.interp(t, *zip(*contour))
    strain = np.convolve(np.pad(strain, 360, mode="edge"), np.hanning(721) / 360, "valid")
    modes = [1, 1.012, 1.49, 2, 2.061, 2.578, 2.996, 3.58, 4.017, 4.177, 4.966]
    modes += list(5 + rng.exponential(4.2, 44))
    for k, ratio in enumerate(modes):
        f = hz * ratio
        if f > 1350:
            continue
        coupling = 1 if k in (0, 3, 6) else rng.uniform(0.57, 1.32)
        wobble = np.sin(turn * t * rng.uniform(0.24, 2.3) + k)
        rate = f * np.exp2((strain * coupling + wobble * pressure * 9) / 1200)
        phase = turn / sr * np.cumsum(rate) + rng.uniform(-np.pi, np.pi)
        # A moving friction band picks out the higher modes.
        bow = hz * (3.8 + 2.2 * pressure * np.sin(1.6 + t * 0.51) + 4.3 * t / length)
        grid = np.arange(0, length + 0.41, 0.41)
        level = np.interp(t, grid, rng.uniform(0.13, 1, len(grid)))
        grit = np.arange(0, length + 0.021, 0.021)
        level *= 1 + pressure * np.interp(t, grit, rng.normal(0, 0.35, len(grit)))
        level *= 0.3 + 0.7 * np.sin(t * rng.uniform(0.35, 1.3) + k) ** 2
        level *= 1 / ratio**0.85 + pressure * (0.37 * np.exp(-(((bow - f) / 87) ** 2)) + 0.05)
        p = np.clip(pan + min(0.062 * ratio, 0.64) * rng.uniform(-1, 1), -0.86, 0.86)
        x += (level * np.sin(phase))[:, None] * np.sqrt([1 - p, 1 + p])
    x *= (rise(t / (0.15 + length * 0.26)) * rise((length - t) / (0.42 * length)))[:, None]
    x /= np.max(np.sqrt((x[: len(x) // 600 * 600].reshape(-1, 600, 2) ** 2).mean((1, 2))))
    # Eight-phase windowed sinc interpolator.
    u = np.arange(-96, 97) / 8
    kernel = np.sinc(u * 0.83) * np.hanning(len(u)) * 0.83
    out = np.zeros((8 * len(t), 2), dtype="f")
    out[::8] = x
    for c in range(2):
        out[:, c] = np.convolve(out[:, c], kernel.astype("f"), "same")
    return out


def crack(rng, travel, pitch, pan):
    # Group delay inversely proportional to the square root of frequency.
    # Several paths arrive in a loose fan, then two discrete reflections.
    sr = 48000
    n = 2 ** int(np.ceil(np.log2((travel * 4 + 0.42) * sr)))
    f = np.fft.rfftfreq(n, 1 / sr)
    out = np.zeros((n, 2))
    shape = (1 - np.exp(-((f / 210) ** 4))) * np.exp(-f / (pitch * 1.15))
    shape *= 0.065 + 0.53 / (1 + ((f - pitch) / 185) ** 2) + 1 / (1 + ((f - pitch * 0.39) / 124) ** 2)
    for dt, size, p in [(0, 1, pan), (0.021, 0.45, pan * 0.5), (0.054, 0.25, -pan), (0.133, 0.21, -pan * 0.4)]:
        h = 0
        for j in range(12):
            delay = travel * (1 + dt * 5 + rng.normal(0, 0.19))
            phase = f * (0.014 + dt + j * rng.uniform(0.0004, 0.003)) + 2 * delay * np.sqrt(f * 310)
            h += np.exp(-1j * turn * phase) / np.sqrt(1 + j)
        out += (np.fft.irfft(shape * h) * size)[:, None] * np.sqrt([1 - p, 1 + p])
    # A spray of grains at the point of contact.
    tg = np.arange(12000) / sr
    grains = rng.normal(size=len(tg)) * rise(tg / 0.002) * np.exp(-tg / 0.016)
    fg = np.fft.rfftfreq(len(tg), 1 / sr)
    grain = np.fft.irfft(np.fft.rfft(grains) * np.exp(-(((fg - pitch) / 2600) ** 2)))
    out[520 : 520 + len(tg)] += (grain * abs(out).max() * 0.7)[:, None] * np.sqrt([1 - pan, 1 + pan])
    out[:480] *= rise(np.arange(480) / 480)[:, None]
    out[-480:] *= rise(np.arange(480)[::-1] / 480)[:, None]
    return (out / abs(out).max()).astype("f")
