import json
from pathlib import Path
import numpy as np
import pytest
from studio import sc
from studio.core import Studio, plan
from studio.audio import read
from studio.studies import pair, study


@pytest.mark.parametrize(
    "key,value",
    [
        ("instrument", "alien"),
        ("frequency_hz", float("nan")),
        ("duration_s", "0.000001"),
        ("start_s", "-0.1"),
        ("frequency_hz", 24000),
        ("fade_out_s", "5"),
        ("unknown", 12),
    ],
)
def test_invalid(key, value, tmp_path):
    p = pair(2)
    p["events"][0][key] = value
    with pytest.raises(ValueError):
        Studio(tmp_path).run(p)
    assert not list(tmp_path.rglob("receipt.json"))


def test_rates_and_dependency(monkeypatch):
    with pytest.raises(ValueError):
        plan(pair(1), rate=42)
    monkeypatch.setenv("SCSYNTH", "/no/such/synth")
    with pytest.raises(ValueError, match="SCSYNTH"):
        plan(pair(1), "supercollider")


def test_interrupted(tmp_path, monkeypatch):
    def interrupt(*args):
        raise KeyboardInterrupt

    monkeypatch.setattr(sc, "render", interrupt)
    with pytest.raises(KeyboardInterrupt):
        Studio(tmp_path).run(pair(0), "supercollider")
    assert not Studio(tmp_path).list()
    assert list((tmp_path / "failed").glob("*/error.json"))


@pytest.mark.parametrize("frame", [63, 64, 65, 48017])
def test_impulse(tmp_path, frame):
    p = dict(
        schema="performance/1",
        id="probe",
        duration_s="1.1",
        events=[
            dict(
                id="i",
                instrument="impulse@1",
                peak_linear=0.3,
                start_s=f"{frame / 48000:.10f}",
                duration_s="0.000021",
            )
        ],
    )
    t = Studio(tmp_path).run(p, "supercollider")
    x = read(Path(t["path"]) / "dry.wav")[1]
    assert np.flatnonzero(x).tolist() == [frame]


def test_e01(tmp_path):
    s = Studio(tmp_path)
    r = study(s, "E01", "supercollider")
    assert [m["pulse_hz"] for m in r["measurements"]] == [0, 1, 2, 5]
    path = Path(r["path"])
    x = read(path / "reel.wav")[1]
    ref = read(Path("examples/Beating.wav"))[1]
    assert x.shape == (912000, 1) and abs(x - ref).max() < 0.001
    assert all(not x[i * 48000 : (i + 1) * 48000].any() for i in (4, 9, 14))
    t = s.inspect(r["takes"][2])
    replay = s.replay(t["id"], tmp_path / "other")
    assert (
        replay["plan_id"] == t["plan_id"]
        and replay["files"]["dry.wav"] == t["files"]["dry.wav"]
    )
    assert json.loads((Path(t["path"]) / "plan.json").read_text())["layout"] == ["M"]
    (Path(t["path"]) / "dry.wav").write_bytes(b"bad")
    with pytest.raises(ValueError, match="integrity"):
        s.inspect(t["id"])


@pytest.mark.parametrize("rate", [48000, 96000])
def test_fractional_pitch_and_off_block_fades(tmp_path, rate):
    from studio.studies import tone, performance

    voice = tone(
        "short",
        220.37,
        "0.00135",
        "0.125",
        phase_rad=1.2,
        fade_in_s="0.01",
        fade_out_s="0.008",
    )
    p = performance("offset", "0.5", [voice])
    s = Studio(tmp_path)
    a, b = [
        read(Path(s.run(p, engine, rate)["path"]) / "dry.wav")[1]
        for engine in ("supercollider", "numpy")
    ]
    assert np.flatnonzero(a)[[0, -1]].tolist() == [
        round(rate * 0.00135) + 1,
        round(rate * 0.12635) - 2,
    ]
    assert np.max(abs(a - b)) < 5e-6
