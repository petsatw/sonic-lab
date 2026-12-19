"""Two independent listening references. Run with Python 3.10+ and NumPy."""
from pathlib import Path
import hashlib
import json
import platform
import wave

import numpy as np

ROOT = Path(__file__).resolve().parent
SR = 48_000
TAU = 2 * np.pi
SEED = 177
RATIOS = (1, 9/8, 3/2, 5/4, 1)
STEPS = (0, 1, 5, 3, 0)
ONSETS = (0, 1.48, 2.53, 4.92, 6.42)
LENGTHS = (1.36, .92, 2.22, 1.35, 2.64)
OFFSETS = (0, 1, 2, 5)


def rise(x):
    return .5 - .5 * np.cos(np.pi * np.clip(x, 0, 1))


def beats():
    result = np.zeros(19 * SR)
    t = np.arange(4 * SR) / SR
    for i, delta in enumerate(OFFSETS):
        tone = .075 * (np.sin(TAU * 220 * t) + np.sin(TAU * (220 + delta) * t))
        a = i * 5 * SR
        result[a:a+len(t)] = tone * rise(t/.05) * rise((t[-1]-t)/.05)
    return result[:, None]


def afterimage():
    # The same five gestures in three settings. Phrase 3 keeps phrase 2's timbre.
    out = np.zeros((36*SR, 2))
    for p in range(3):
        rng = np.random.default_rng(SEED)
        for j, (start, length) in enumerate(zip(ONSETS, LENGTHS)):
            f = 220 * (RATIOS[j] if p < 2 else 3**(STEPS[j]/13))
            a = round((p*12 + .42 + start) * SR)
            t = np.arange(round((length+2.15)*SR))/SR
            cents = -22*np.exp(-t/.065) + 9*rise(t/.53)*np.sin(TAU*4.78*t) - 13*rise((t-length+.24)/.24)
            cycles = np.cumsum(f * 2**(cents/1200))/SR
            gate = rise(t/.145)*rise((length-t)/.31)
            breath = .84 + .16*np.sin(np.pi*t/length)
            body = np.sin(TAU*cycles) + .35*np.sin(TAU*2*cycles) + .19*np.sin(TAU*3*cycles)
            air = rng.normal(size=len(t))
            air = np.convolve(air, np.hanning(13)/13, mode="same")
            mono = gate*breath*(body + .20*air)
            part = np.column_stack([mono,mono]) * (.83 if p == 0 else .55)
            if p:
                for k, ratio in enumerate([1.0, 1.00909, 1.407, 2.31, 3.0, 4.219, 5.18, 6.93]):
                    env = rise(t/(.08+k*.044))*np.exp(-t/(2.75-.16*k))*rise((t[-1]-t)/.7)
                    env *= np.exp(-np.maximum(0,t-length)/.74)
                    v = env * np.sin(TAU*cycles*ratio + .21*k) * (.44/(1+.32*k))
                    x = .5 + .43*np.sin(.77*t+2.37*k+j)
                    part += v[:,None] * np.column_stack([np.sqrt(1-x),np.sqrt(x)])
            out[a:a+len(t)] += part * [.88,.72,1,.78,.9][j]
    # Equalize phrase RMS for audition. Preserve within-phrase dynamics.
    for phrase in np.split(out,3):
        phrase *= .082/np.sqrt(np.mean(phrase**2))
    return out


def save(name, x):
    assert np.isfinite(x).all() and np.max(np.abs(x)) < .9
    # Round to signed 24-bit PCM, retaining deterministic digital silence.
    ints = np.rint(x*2**23).astype('<i4')
    raw = ints.view('u1').reshape(-1,4)[:,:3].tobytes()
    path = ROOT / (name + '.wav')
    with wave.open(str(path), 'wb') as w:
        w.setparams((x.shape[1],3,SR,0,'NONE','not compressed'))
        w.writeframes(raw)
    return dict(file=path.name, sample_rate_hz=SR, channels=x.shape[1], frames=len(x),
                peak_dbfs=round(float(20*np.log10(abs(ints).max()/2**23)),4),
                sha256=hashlib.sha256(path.read_bytes()).hexdigest())


if __name__ == '__main__':
    report = dict(python=platform.python_version(), numpy=np.__version__, platform=platform.system(),
                  source_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  seed=SEED, beat_offsets_hz=OFFSETS, first_two_tunings=RATIOS,
                  third_steps_in_13_divisions_of_3=STEPS, onsets_s=ONSETS,
                  outputs=[save("Beating",beats()),save("Afterimage",afterimage())])
    (ROOT/'reference.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
