import sys
import subprocess
from pathlib import Path

import numpy as np
import pytest

from studio.audio import read
from studio.cli import dispatch
from studio.core import Studio, load, save, plan
from studio.export import export
from studio.piece import compile_score, score, scale_study
from studio.studies import pair


def test_section_constraints():
    p = score()
    with pytest.raises(ValueError, match="unknown section"):
        compile_score(p, "lost")
    p["sections"][1]["duration_s"] = "20"
    with pytest.raises(ValueError, match="effect boundary"):
        compile_score(p)
    p["sections"][1]["duration_s"] = "22.000001"
    with pytest.raises(ValueError, match="whole frames"):
        compile_score(p)
    p = pair(2)
    p["duration_s"] = "180"
    with pytest.raises(ValueError, match="counter limit"):
        plan(p, "supercollider", 96000)


def test_scale_control():
    a, b = scale_study()
    assert [x["id"] for x, y in zip(a["events"], b["events"]) if x != y] == [
        "key3",
        "key5",
    ]
    assert [p["events"][3]["frequency_hz"] for p in (a, b)] == pytest.approx(
        [446.6, 440]
    )
    for p in (a, b):
        assert dispatch(["plan", p["id"]])["voices"] == plan(p)["voices"]


def test_branch(tmp_path):
    source = tmp_path / "source.json"
    save(source, score())
    args = ["--root", str(tmp_path), "--section", "return"]
    home = dispatch(["run", str(source), *args])
    alt = dispatch(["run", "open", *args, "--parent", home["id"]])
    assert alt["parent"] == home["id"]
    for key in ("stem-air.wav", "stem-tide.wav", "stem-glass.wav"):
        assert home["files"][key] == alt["files"][key]
    a, b = [read(Path(t["path"]) / "mix.wav")[1] for t in (home, alt)]
    at = 549600
    assert np.array_equal(a[:at], b[:at])
    assert not np.array_equal(a[at:], b[at:])
    assert not a[-48000:].any() and not b[-48000:].any()
    assert Studio(tmp_path).inspect(home["id"]) == home


def regenerate(bundle, *args):
    # Skip site initialization so the editable installation cannot hide missing modules.
    return Path(
        subprocess.check_output(
            [
                sys.executable,
                "-I",
                "-S",
                "-c",
                "import runpy,sys; sys.path[:0]=[sys.argv.pop(1),sys.argv.pop(1)]; "
                "runpy.run_path(sys.path[0]+'/regenerate.py',run_name='__main__')",
                str(bundle),
                str(Path(np.__file__).resolve().parents[1]),
                *args,
            ],
            cwd=bundle.parent,
            text=True,
        ).strip()
    )


def test_delivery(tmp_path):
    s = Studio(tmp_path)
    take = s.run(compile_score(score()))
    out = tmp_path / "bundle"
    result = dispatch(
        ["export", take["id"], "--root", str(tmp_path), "--out", str(out)]
    )
    assert result["support_added_at_export"] == []
    assert result["frames"] == 79 * 48000
    assert result["last_250ms_peak"] == 0
    assert max(result["mix_sum_max_error"], result["stem_sum_max_error"]) <= 2e-7
    for m in result["delivery"].values():
        assert m["true_peak_dbtp"] <= -1
        assert m["integrated_lufs"] == pytest.approx(-18, abs=0.2)
    with pytest.raises(ValueError, match="new export"):
        export(s, take["id"], out)
    section = regenerate(out, "--section", "return")
    for file in ("dry.wav", "mix.wav", "return.wav", "stem-voice.wav"):
        x = read(Path(take["path"]) / file)[1]
        assert np.array_equal(x[58 * 48000 :], read(section / file)[1])
    full = regenerate(out)
    assert load(full / "receipt.json")["plan_id"] == take["plan_id"]
    (out / "score.json").write_text("{}")
    with pytest.raises(subprocess.CalledProcessError):
        regenerate(out, "--section", "return")


def test_failed_export(tmp_path):
    s = Studio(tmp_path)
    silent = pair(0)
    silent["events"] = []
    key = s.run(silent)["id"]
    with pytest.raises(ValueError, match="silence"):
        export(s, key)
    assert not (tmp_path / "exports").exists()
    assert list((tmp_path / "failed").glob("*/error.json"))


def test_session_and_links(tmp_path):
    import re

    session = dispatch(["session", "--root", str(tmp_path)])
    data = load(Path(session["manifest"]))
    assert data["first_changed_frame"] >= round(69.45 * 48000)
    assert data["last_changed_frame"] < 77 * 48000
    assert set(data["pairs"]) == {"endings", "scale", *[f"E0{i}" for i in range(1, 8)]}
    for item in [session, *data["pairs"].values()]:
        page = Path(item["path"])
        html = page.read_text()
        assert "autoplay" not in html
        for name in re.findall(r'(?:src|href)="([^"]+)"', html):
            assert (page.parent / name).is_file()
    studio = Studio(tmp_path)
    for key in reversed(data["scale"]):
        first = studio.inspect(key)
        again = studio.replay(key)
        assert again["files"]["dry.wav"] == first["files"]["dry.wav"]
