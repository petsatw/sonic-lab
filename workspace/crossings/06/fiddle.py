"""Bowed strings with sympathetic wires below the fingerboard."""

import numpy as np

rate = 24000
tau = 2 * np.pi
home = 44 * 2 ** (-727 / 1200) * 7.5
rand = np.random.default_rng(21684)


def ease(x):
    a = np.clip(x, 0, 1)
    return a * a * (3 - 2 * a)


def drift(t, hz):
    grid = np.arange(0, t[-1] + 2 / hz, 1 / hz)
    return np.interp(t, grid, rand.normal(size=len(grid)))


def wire(t, f0, j):
    # The same physical modes accept either a pluck or energy from the bridge.
    freq = home * f0 * (1 + 0.00041 * (j - 2))
    y = np.zeros_like(t)
    for k in range(1, 7):
        pole = tau * 1j * freq * k * (1 + 0.000089 * k * k) - 1.11 - 0.14 * k**1.66
        y += np.exp(t * pole).imag * (np.sin(np.pi * k * (0.25 + j * 0.037)) / k**1.23)
    return y * ease((t[-1] - t) / 0.46)


def double(x, n):
    # Reconstruct at 48 kHz without images in the high end.
    return 2 * np.fft.irfft(np.fft.rfft(x), len(x) * 2)[:n]


def pluck(ratio, index):
    t = np.arange(5 * rate) / rate
    y = wire(t, ratio, index) * ease(t / 0.004)
    return double(y, len(y) * 2)


def draw(keys, stops, under, weight):
    duration = stops[-1]
    t = np.arange(round(rate * duration)) / rate
    length = 1 << (len(t) + rate * 5 - 1).bit_length()
    times, freq = np.array(keys).T
    f = np.interp(t, times, np.log2(freq))
    # Changes of bow reverse the force through the bridge. The catch at each
    # change is noisier, and pitch vibrato starts anew on a long stopped note.
    articulation = np.zeros_like(t)
    vibrato = np.ones_like(t)
    for at in stops[:-1]:
        v = t - at
        articulation += np.exp(-(((v - 0.021) / 0.036) ** 2))
        vibrato *= 1 - np.exp(-((v / 0.31) ** 2))
    phase = tau * (5.21 * t + 0.086 * drift(t, 1.4))
    slip = drift(t, 2600)
    cents = (
        (14 * weight + 5) * vibrato * np.sin(phase)
        + 2.7 * drift(t, 9)
        + 1.5 * slip
        - 16 * articulation
    )
    f = home * np.exp2(f + cents / 1200)
    x = tau * np.cumsum(f) / rate
    gain = ease(t / (0.29 - 0.21 * weight)) * ease((duration - t) / 0.39)
    pressure = (
        0.76
        + 0.125 * np.sin(3.02 * t + 0.33)
        + 0.05 * drift(t, 3.9)
        + 0.026 * drift(t, 72)
    )
    gain *= np.maximum(0.15, pressure - 0.46 * articulation)
    contact = 0.119 + 0.018 * drift(t, 1.8) + 0.022 * np.cos(t * 3.91)
    y = np.zeros_like(t)
    for k in range(1, min(30, int(9500 / f.min())) + 1):
        # Moving contact notches and a shorter slipping phase with a heavy arm.
        shape = (0.9 - 0.42 * np.cos(tau * k * contact)) / k ** (1.09 - 0.28 * weight)
        rolloff = ease((10800 - k * f) / 2200)
        y += shape * rolloff * np.sin(k * x + 0.23 * np.sin(k * 2.3))
    y += slip * (0.076 + 0.38 * articulation) * (0.87 + 0.43 * np.cos(x))
    # The low air resonance and the two lobes of the back, then the bridge hill.
    hz = np.fft.rfftfreq(length, 1 / rate)
    body = 0.45 + 0j
    for center, width, amp in [
        (285, 36, 0.66),
        (427, 43, 0.68),
        (535, 63, 1.05),
        (738, 56, 0.37),
        (953, 86, 0.56),
        (1368, 93, 0.46),
        (1710, 146, 0.36),
        (2445, 410, 0.61),
        (3070, 260, 0.37),
    ]:
        body += amp / (1 + 1j * (hz - center) / width)
    body *= hz / (hz + 128) / (1 + (hz / 4780) ** 3)
    sound = np.fft.rfft(y * gain, length) * body
    dry = np.fft.irfft(sound)
    scale = 1 / np.sqrt(np.mean(dry[: len(t)] ** 2))
    n = 2 * (len(t) + 5 * rate)
    stereo = np.empty((n, 2), "f")
    tu = np.arange(5 * rate) / rate
    strings = [wire(tu, r, i) for i, r in enumerate(under)]
    for ch in range(2):
        ir = sum(y * (1 + 0.46 * (-1) ** (k + ch)) for k, y in enumerate(strings))
        wet = np.fft.irfft(sound * np.fft.rfft(ir, length))
        resonance = np.sqrt(np.mean(wet**2) / np.mean(dry**2))
        coupling = 0.43 / (resonance + 135)
        stereo[:, ch] = double((dry + coupling * wet) * scale, n)
    return stereo
