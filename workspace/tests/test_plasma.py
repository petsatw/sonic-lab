from pathlib import Path
import numpy as np
import pytest
from studio.audio import read
from studio.core import Studio, plan, load
from studio.export import export
from test_delivery import regenerate

ROOT = Path(__file__).parents[1] / "instruments" / "plasma"


def event(seconds=5, **controls):
    p = load(ROOT / "reference.json")
    p["duration_s"] = p["events"][0]["duration_s"] = str(seconds)
    p["events"][0].update(controls)
    return p


def samples(s, p):
    rec = s.run(p)
    return read(s.artifact(rec["id"]))[1]


def test_plasma_sound_and_time(tmp_path):
    s = Studio(tmp_path)
    y = samples(s, event(33))
    reference = samples(s, event(30))
    assert np.array_equal(y[: 29 * 48000], reference[: 29 * 48000])
    assert np.std(y[30 * 48000 : 32 * 48000]) > 0.03
    assert np.max(np.abs(np.diff(y, axis=0))) < 0.1
    assert np.std(y[:, 0] - y[:, 1]) > 0.001
    assert np.array_equal(samples(s, event(30)), reference)


def test_plasma_pressure_and_room(tmp_path):
    s = Studio(tmp_path)
    gate = [[0, 1], [0.18, 1], [0.2, 0], [1, 0]]
    dry = samples(s, event(plasma={"pressure": gate, "space": [[0, 0], [1, 0]]}))
    wet = samples(s, event(plasma={"pressure": gate}))
    assert not dry[50000:].any()
    assert np.std(wet[50000:96000]) > 0.005
    silent = samples(s, event(plasma={"pressure": [[0, 0], [1, 0]]}))
    assert not silent.any()


def test_plasma_tuning(tmp_path):
    s = Studio(tmp_path)
    bend = [[0, 0], [0.35, 0], [0.65, 1200], [1, 1200]]
    y = samples(s, event(10, bend=bend, plasma={"space": [[0, 0], [1, 0]]})).mean(
        axis=1
    )
    for start, hz in [(1, 22), (7, 44)]:
        region = y[start * 48000 : (start + 2) * 48000]
        spectrum = abs(np.fft.rfft(region * np.hanning(len(region))))
        assert spectrum.argmax() / 2 == hz
    assert abs(np.diff(y)).max() < 0.07


@pytest.mark.parametrize(
    "args",
    [
        {"plasma": {"bad": 5}},
        {"plasma": {"pressure": [[0, 2], [1, 1]]}},
        {"plasma": {"speed": 0}},
        {"frequency_hz": 97},
        {"bend": [[0, 0], [1, 3000]]},
        {"instrument": "sine@1", "plasma": {}},
        {"phase_rad": 1},
    ],
)
def test_reject_invalid_plasma(args):
    with pytest.raises(ValueError):
        plan(event(**args))


def test_plasma_package(tmp_path):
    with pytest.raises(ValueError, match="48 kHz"):
        plan(event(), rate=96000)
    p = event(3)
    p["events"].append(
        dict(
            id="other",
            start_s="1",
            duration_s="1",
            frequency_hz=220,
            instrument="sine@1",
            bus="other",
            peak_linear=0.01,
        )
    )
    s = Studio(tmp_path)
    r = s.run(p)
    report = export(s, r["id"])
    assert report["node_version"]
    assert report["stem_sum_max_error"] < 2e-7
    assert "studio/plasma.cjs" in report["files"]
    out = regenerate(Path(report["path"]))
    assert load(out / "receipt.json")["plan_id"] == r["plan_id"]
