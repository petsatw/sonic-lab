from copy import deepcopy
from pathlib import Path
import pytest
import numpy as np
from studio.core import Studio, plan, load
from studio.studies import study, phrase, variants
from studio.audio import read, rms
from studio.listen import compare, ballot


def test_phase_attacks_partial_and_am(tmp_path):
    s = Studio(tmp_path)

    def results(name):
        return study(s, name)["measurements"]

    assert [d["steady_peak"] for d in results("E02")] == pytest.approx(
        [0.15, 0.15 / np.sqrt(2), 0], abs=1e-6
    )
    a = results("E03")
    assert [d["rise_ms"] for d in a] == pytest.approx([2.95, 23.6, 106.3], abs=0.1)
    assert (
        a[0]["first_50ms_sum_spectral_power"] > a[-1]["first_50ms_sum_spectral_power"]
    )
    h, g = results("E04")
    assert h["peaks_hz"] == [220, 440, 660, 880]
    assert g["peaks_hz"] == pytest.approx([220, 446.6, 684.2, 939.4], abs=1 / 6)
    for d, m in zip(results("E05"), [2, 8, 40], strict=True):
        assert d["peaks_hz"] == [440 - m, 440, 440 + m]


def test_gestures_and_randomized_note(tmp_path):
    s = Studio(tmp_path)
    a = phrase()
    b = phrase("reed@2")
    changed = deepcopy(a)
    changed["events"][2]["level"][1][1] = 0.3
    keys = [s.run(p)["id"] for p in [a, b, changed]]
    x, y, z = [read(s.artifact(k))[1] for k in keys]
    assert not np.array_equal(x, y)
    assert np.array_equal(x[:139200], z[:139200]) and np.array_equal(
        x[247200:], z[247200:]
    )
    assert not np.array_equal(x, z)
    c = compare(s, *keys[:2])
    folder = Path(c["path"]).parent
    left, right = [rms(read(folder / f"{letter}.wav")[1]) for letter in "AB"]
    assert abs(left - right) < 1e-6
    for choice in ["A", "B", "Tie", "Skip"]:
        entry = ballot(s, dict(comparison=c["id"], choice=choice, note="test only"))
        rec = load(tmp_path / "notes" / (entry["id"] + ".json"))
        assert rec["takes"] == c["order"]
        assert Studio(tmp_path).inspect(rec["takes"][0])["id"] in keys


def test_pitch(tmp_path):
    s = Studio(tmp_path)
    a, b = study(s, "E06")["measurements"]
    assert a["resolved_hz"][2] == 330
    assert b["resolved_hz"][2] == pytest.approx(220 * 3 ** (5 / 13))
    assert b["cents_from_control"][2] == pytest.approx(29.566, abs=0.001)
    a, b = study(s, "E07")["measurements"]
    assert a["model"][0]["interval"] == 2.03
    assert [a["predicted_gap_hz"], b["predicted_gap_hz"]] == pytest.approx([0, 6.6])
    p = phrase()
    p["events"][0]["frequency_hz"] = 330
    with pytest.raises(ValueError, match="disagree"):
        plan(p)


def test_capabilities_and_alias():
    p = variants("E04")[1]
    with pytest.raises(ValueError):
        plan(p, "supercollider")
    p["events"][0]["frequency_hz"] = 6000
    with pytest.raises(ValueError, match="Nyquist"):
        plan(p)
    plan(p, rate=96000)
