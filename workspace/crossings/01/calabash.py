"""An inverted half-gourd, struck on water, and a net of dried seeds."""

import numpy as np

SR = 48000
TAU = np.pi * 2


def smooth(t):
    a = np.clip(t, 0, 1)
    return a * a * (3 - 2 * a)


def grain(t, rng, color):
    # Broad filtered friction noise for palm and water.
    n = len(t)
    f = np.fft.rfftfreq(n, 1 / SR)
    w = rng.normal(size=n)
    y = np.fft.irfft(
        np.fft.rfft(w) * sum(a / (1 + ((f - hz) / q) ** 2) for hz, q, a in color), n
    )
    return y / np.std(y)


def bowl(rng, frequency, edge, tilt):
    """edge=0 presses the crown. With edge=1, fingertips graze the rim."""
    length = (2.4 - 1.45 * edge) * rng.uniform(0.88, 1.14)
    t = np.arange(round(SR * length)) / SR
    f = frequency * rng.uniform(0.993, 1.006)
    # Water line rebounds after the strike. At the rim the cavity barely moves.
    dr = (1 - edge * 0.81) * (
        0.24 * np.exp(-t / 0.019) + tilt * np.sin(19 * t - 0.6) * np.exp(-t / 0.155)
    )
    y = np.zeros_like(t)
    for mode, amp, decay, bend in [
        (1, 1 - 0.76 * edge, 0.38, 1),
        (2.021, 0.29, 0.23, 0.80),
        (2.925, 0.15, 0.14, 0.6),
        (3.96, 0.16 + 0.43 * edge, 0.161, 0.14),
        (5.32, 0.08 + 0.22 * edge, 0.099, 0.15),
        (6.74, 0.083 + 0.13 * edge, 0.052, 0.03),
        (9.22, 0.044 + 0.072 * edge, 0.04, 0.02),
        (14.8, 0.04 + 0.044 * edge, 0.025, 0.0),
    ]:
        phi = TAU * f * mode * np.cumsum(1 + dr * bend) / SR
        y += (
            amp
            * np.sin(phi + rng.uniform(-1, 1))
            * np.exp(-t / decay * (1 + 0.81 * edge))
        )
    x = t[: int(0.24 * SR)]
    y[: len(x)] += (
        (0.26 + 0.37 * edge)
        * np.exp(-x / (0.021 + 0.01 * edge))
        * grain(
            x,
            rng,
            [(404, 194, 0.55), (830, 287, 1), (1720, 416, 0.38), (3080, 783, 0.21)],
        )
    )
    return y * smooth(t / (0.014 - 0.01 * edge)) * smooth((length - t) / 0.1)


def water(rng, length):
    # Sweep of water displaced as the drum is raised. The tiniest
    # air pockets disappear first, singing upwards as they close.
    t = np.arange(round(length * SR)) / SR
    y = grain(
        t, rng, [(349, 144, 0.48), (795, 182, 1), (1351, 513, 0.6), (3936, 1242, 0.16)]
    )
    y *= np.interp(
        t,
        np.linspace(0, length, int(length * 21)),
        rng.uniform(0.28, 0.92, int(length * 21)),
    )
    for _ in range(int(49 * length)):
        a = rng.integers(0, len(y) - 5000)
        f = rng.uniform(530, 2630)
        x = t[:5000]
        y[a : a + len(x)] += (
            rng.uniform(0.22, 1.17)
            * np.sin(TAU * f * (x + 0.69 * x * x))
            * smooth(x / 0.002)
            * np.exp(-x * f / 14)
        )
    return y * smooth(t / (length * 0.34)) * smooth((length - t) / (length * 0.74))


def seeds(rng, length, density):
    # A loose net shaken once. Bearings shift together, then scatter.
    t = np.arange(round(length * SR)) / SR
    y = np.zeros_like(t)
    for _ in range(int(length * density) + 8):
        a = int((len(t) - 3000) * rng.beta(1.32, 2.15))
        x = t[:3000]
        f0 = rng.uniform(780, 2190)
        v = rng.uniform(0.22, 1)
        clack = sum(
            np.sin(TAU * x * f0 * k) * np.exp(-x / d) * w
            for k, w, d in (
                (1, 0.77, 0.008),
                (1.41, 0.57, 0.005),
                (2.6, 0.30, 0.003),
                (3.23, 0.14, 0.003),
            )
        )
        y[a : a + len(x)] += (
            v
            * smooth(x / 0.0018)
            * (clack + 0.31 * rng.normal(size=len(x)) * np.exp(-x / 0.004))
        )
    return y * smooth(t / (length * 0.19)) * smooth((length - t) / (length * 0.57))
