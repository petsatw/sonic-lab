"""Across the Inlet. A hand-stopped cedar pipe calls to water glasses."""

from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[2] / "runs" / "ghosts"
OUT.mkdir(parents=True, exist_ok=True)
SR = 48000
T = 80
R = 44 * 2 ** (-727 / 1200) * 7.5
rng = np.random.default_rng(1628)
tau = 2 * np.pi
N = T * SR
dry = np.zeros((2, N))
send = np.zeros(N)
# The lowered second is a limma, the step remaining after taking
# two whole tones out of a perfect fourth.
tonic, ii, III, IV, V, vii, VIII = 1, 256 / 243, 5 / 4, 4 / 3, 3 / 2, 16 / 9, 2


def cos(u):
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(u, 0, 1))


def path(t, pairs):
    z = np.full_like(t, pairs[0][1])
    for (a, left), (b, r) in zip(pairs, pairs[1:]):
        j = (a < t) & (t < b)
        z[j] = left + (r - left) * cos((t[j] - a) / (b - a))
        z[t >= b] = r
    return z


def wander(t, rate):
    x = np.linspace(0, t[-1], int(1 + rate * t[-1]) + 1)
    return np.interp(t, x, rng.standard_normal(len(x)))


def noise(t, *bands):
    x = rng.standard_normal(len(t))
    f = np.fft.rfftfreq(len(x), 1 / SR)
    response = sum(
        gain * np.exp(-0.5 * ((f - f0) / width) ** 2) for f0, width, gain in bands
    )
    y = np.fft.irfft(np.fft.rfft(x) * response, n=len(t))
    return y / np.std(y)


def place(start, wave, pan, room):
    idx = slice(round(SR * start), round(SR * start) + len(wave))
    dry[0, idx] += np.sqrt(1 - pan) * wave
    dry[1, idx] += np.sqrt(1 + pan) * wave
    send[idx] += room * wave


def pipe(start, pitch, flow, level, pan):
    t = np.arange(round(flow[-1][0] * SR)) / SR
    f = R * np.exp2(path(t, [(k, np.log2(r)) for k, r in pitch]))
    pressure = path(t, flow)
    pressure *= np.clip(1 + 0.031 * wander(t, 3.7) + 0.012 * wander(t, 17), 0.83, 1.12)
    # Each change of fingering lets the jet briefly spill over the lip.
    leak = np.minimum(1, np.abs(np.gradient(np.log2(f))) * SR * 1.6)
    tongue = cos(t / 0.29) * cos((t[-1] - t) / 0.42)
    force = pressure * (1 - 0.21 * leak) * tongue
    phase = tau * np.cumsum(f) / SR
    edge = noise(
        t, (715, 312, 0.36), (1560, 480, 1), (3620, 1140, 0.68), (6050, 1530, 0.18)
    )
    rush = noise(t, (670, 135, 0.41), (1040, 180, 0.34), (1980, 660, 0.28))
    body = (1 + 0.19 * pressure) * np.sin(phase)
    color = 0.5 + 0.35 * np.sin(tau * t * 0.136 - 1.16) + 0.1 * wander(t, 1.9)
    for k, (g, p) in enumerate(
        [
            (0.35, 0.4),
            (0.192, -0.9),
            (0.067, -1.1),
            (0.049, 1.6),
            (0.031, 1.8),
            (0.012, -0.7),
            (0.007, 1.5),
        ],
        2,
    ):
        # A mouth that opens with pressure and a broad, fixed bore resonance.
        seat = 0.57 + 0.71 * np.exp(-(((k * f - 913) / 314) ** 2))
        exc = 0.28 + 0.79 * force**1.55 + 0.045 * wander(t, 7)
        aperture = 0.70 + 0.54 * (color if k % 2 == 0 else 1 - color)
        body += g * aperture * seat * exc * np.sin(k * phase + p)
    air = 0.066 * edge * (0.64 + 0.24 * np.sin(phase + 0.5)) + 0.043 * rush
    onset = cos(t / 0.08) * cos((t[-1] - t) / 0.30)
    sound = (
        force * body
        + air
        * (pressure**0.72 + 0.59 * leak + 0.52 * np.exp(-(((t - 0.28) / 0.19) ** 2)))
        * onset
    )
    place(start, level * sound, pan + 0.07 * np.sin(tau * t / 14), 0.52)


def glass(start, note, level, length, pan):
    t = np.arange(round(length * SR)) / SR
    ring = np.zeros(len(t))
    # The rim, its two nodal pairs and a faint inharmonic body.
    for i, (ratio, g, decay) in enumerate(
        [
            (1, 1, 1),
            (2, 0.20, 0.62),
            (2.71, 0.061, 0.26),
            (4.01, 0.061, 0.21),
            (5.11, 0.014, 0.18),
        ]
    ):
        strike = 0.028 + 0.19 / (1 + i)
        a = (
            cos(t / strike)
            * np.exp(-3 * t / (length * decay))
            * cos((length - t) / 1.46)
        )
        a *= 1 + 0.09 * np.sin(1.85 * t + 0.82 * i)
        ring += a * g * np.sin(tau * (R * note * ratio) * t + 0.4 * i)
    wash = (
        noise(t, (1510, 450, 0.8), (3030, 790, 0.4))
        * cos(t / 0.2)
        * cos((1.54 - t) / 1.16)
    )
    place(start, level * (ring + 0.011 * wash), pan, 0.74)


# A question, given before the air has really cleared.
pipe(
    8.46,
    [(0, IV), (2.19, IV), (2.81, III), (4.32, III), (4.62, IV), (5.11, V)],
    [
        (0, 0),
        (0.7, 0.29),
        (1.73, 0.79),
        (2.72, 0.61),
        (4.14, 0.34),
        (5.7, 0.84),
        (6.72, 0.68),
        (9.34, 0),
    ],
    0.88,
    -0.28,
)
glass(17.25, V, 0.55, 8.7, 0.43)
glass(19.73, VIII, 0.72, 9.1, 0.27)
glass(22.04, vii, 0.48, 7.6, 0.36)
# The first answer does not sound its destination until after the breath.
pipe(
    25.40,
    [
        (0, IV),
        (2.08, IV),
        (2.70, III),
        (5.72, III),
        (6.44, ii),
        (9.79, ii),
        (10.65, tonic),
    ],
    [
        (0, 0),
        (1.34, 0.75),
        (2.84, 0.53),
        (4.46, 0.9),
        (6.79, 0.57),
        (9.2, 0.92),
        (10.9, 0.73),
        (12.46, 0.52),
        (14.85, 0),
    ],
    0.97,
    -0.19,
)
glass(39.39, VIII, 0.45, 7.83, 0.23)
glass(41.22, 2 * IV, 0.55, 9.02, 0.48)
glass(43.51, 2 * III, 0.42, 7.83, 0.31)
# The same exchange crosses the water in the upper octave.
pipe(
    46.28,
    [
        (0, V),
        (2.32, V),
        (2.94, vii),
        (4.22, vii),
        (4.88, VIII),
        (7.55, VIII),
        (8.38, 2 * ii),
        (10.75, 2 * ii),
        (11.66, VIII),
    ],
    [
        (0, 0),
        (1.13, 0.45),
        (2.1, 0.38),
        (3.76, 0.72),
        (5.77, 0.89),
        (7.99, 0.56),
        (10.25, 0.68),
        (12.12, 0.61),
        (15.62, 0),
    ],
    0.75,
    -0.07,
)
glass(58.83, VIII, 0.35, 9.92, 0.25)
glass(60.70, tonic, 0.45, 9.14, 0.18)

# A dark return across still water, with a gap before the first reflection.
t = np.arange(7 * SR) / SR
M = 1 << (N + len(t) - 1).bit_length()
signal = np.fft.rfft(send, n=M)
for j in range(2):
    h = (
        rng.standard_normal(len(t))
        * np.exp(-1.03 * t)
        * (1 - np.exp(-13 * t))
        * (t > 0.135)
    )
    h /= np.linalg.norm(h)
    for delay, g in [
        (0.196, 0.24),
        (0.297, -0.194),
        (0.442, 0.157),
        (0.772, 0.148),
        (1.65, 0.096),
    ]:
        h[round(SR * delay * (1 + j * 0.093))] += g
    freq = np.fft.rfftfreq(M, 1 / SR)
    spec = np.fft.rfft(h, n=M) * signal
    spec *= np.exp(-((freq / 2480) ** 1.63))
    dry[j] += np.fft.irfft(spec, n=M)[:N]
x = np.arange(N) / SR
dry *= cos((x - 8) / 1.65) * cos((70.96 - x) / 5.5)
dry *= 0.0315 / np.sqrt(np.mean(dry[:, 9 * SR : 65 * SR] ** 2))
print(
    "peak",
    abs(dry).max(),
    "max 1s rms",
    np.max(np.sqrt((dry.reshape(2, T, SR) ** 2).mean((0, 2)))),
)
assert (
    abs(dry).max() < 0.30 and not dry[:, : 8 * SR].any() and not dry[:, 71 * SR :].any()
)
dry.T.astype("<f4").tofile(OUT / "02.raw")
