import numpy as np
from hearing import RATE, analyze


def tone(hz):
    t = np.arange(RATE) / RATE
    y = 0.2 * np.sin(2 * np.pi * hz * t)
    return np.column_stack([y, -y])


def test_roughness():
    a = tone(440)
    result = analyze(a, tone(440 * 2 ** (50 / 1200)))
    assert abs(result["windows"][0]["peaksHz"][0] - 440) < 0.1
    assert abs(result["rms"] - 0.2 / np.sqrt(2)) < 1e-6
    # A close beating pair aligns when the higher member drops by 50 cents.
    assert result["shiftOtherCents"][np.argmin(result["roughness"])] == -50
    assert result["windows"][0]["sharedBands"] == [2]


def test_silence():
    result = analyze(np.zeros((RATE, 2)), tone(220))
    assert result["rmsDbFS"] is None
    assert result["roughness"] is None and result["jointWindows"] == 0
