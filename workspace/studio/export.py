"""Audited delivery. The production mix stays untouched in the source take."""

import math
import re
import shutil
import subprocess
from pathlib import Path
import numpy as np
from .audio import read, write, check, measure, rms
from .core import load, save, hashes, uid


def ffmpeg(path, *args):
    return subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-nostdin", "-i", str(path), *args],
        capture_output=True,
        check=True,
        timeout=120,
    )


def loudness(path):
    text = ffmpeg(path, "-af", "ebur128=peak=true", "-f", "null", "-").stderr.decode()
    summary = text.rsplit("Summary:", 1)[-1]

    def value(key):
        m = re.search(r"\b" + key + r":\s+(-?\d+(?:\.\d+)?)", summary)
        check(m, "FFmpeg could not measure " + key)
        return float(m[1])

    return dict(
        integrated_lufs=value("I"), range_lu=value("LRA"), true_peak_dbtp=value("Peak")
    )


def verify(path, sr, x):
    rate, decoded = read(path)
    check(rate == sr and decoded.shape == x.shape, "delivery dimensions")
    raw = ffmpeg(path, "-f", "f32le", "-").stdout
    check(
        np.array_equal(np.frombuffer(raw, "<f4"), decoded.ravel()),
        "independent decode mismatch",
    )
    check(float(np.max(np.abs(decoded - x))) <= 2e-7, "unexpected sample error")
    result = loudness(path)
    check(result["true_peak_dbtp"] <= -1, "true peak exceeds delivery ceiling")
    return result


def export(studio, key, out=None):
    rec = studio.inspect(key)
    source = Path(rec["path"])
    work = studio.root / ".pending" / uid()
    dest = Path(out).resolve() if out else studio.root / "exports" / work.name
    check(not dest.exists(), "choose a new export directory")
    work.mkdir(parents=True)
    try:
        return _deliver(rec, source, work, dest)
    except BaseException as exc:
        if work.exists():
            save(work / "error.json", dict(status="failed", take=key, error=repr(exc)))
            failed = studio.root / "failed"
            failed.mkdir(exist_ok=True)
            work.rename(failed / work.name)
        raise


def _deliver(rec, source, work, dest):
    key = rec["id"]
    sr, dry = read(source / "dry.wav")
    stems = sorted(
        source / f for f in rec["files"] if f.startswith("stem-") and f.endswith(".wav")
    )
    summed = np.zeros_like(dry, dtype=float)
    for path in stems or [source / "dry.wav"]:
        rate, x = read(path)
        check(rate == sr and x.shape == dry.shape, "unaligned stem")
        summed += x
        shutil.copyfile(path, work / (path.name if stems else "stem-main.wav"))
    dry_error = float(abs(summed - dry).max())
    if "return.wav" in rec["files"]:
        rate, wet = read(source / "return.wav")
        check(rate == sr and wet.shape == dry.shape, "unaligned return")
        summed += wet
        shutil.copyfile(source / "return.wav", work / "return.wav")
    mix = source / ("mix.wav" if "mix.wav" in rec["files"] else "dry.wav")
    rate, audio = read(mix)
    check(rate == sr and audio.shape == dry.shape, "unaligned mix")
    error = float(abs(summed - audio).max())
    check(max(error, dry_error) <= 2e-7, "stem sum over tolerance")
    check(
        rms(audio) > 1e-6 and float(abs(audio).max()) < 1,
        "review silence or overload before export",
    )
    before = loudness(mix)
    db = min(-18 - before["integrated_lufs"], -1.5 - before["true_peak_dbtp"], 12)
    gain = 10 ** (db / 20)
    master = audio.astype(float) * gain
    metrics = {}
    for filename, pcm in [("master-float.wav", False), ("master-24.wav", True)]:
        path = work / filename
        write(path, master, sr, pcm, dither=177 if pcm else None)
        metrics[filename] = verify(path, sr, master)
    p = load(source / "performance.json")
    if "score" in p and "source" in p["score"]:
        save(work / "score.json", p["score"]["source"])
    # Freeze the take's renderer code, not whatever code happens to be installed now.
    package = work / "studio"
    package.mkdir()
    (package / "__init__.py").touch()
    for f in rec["files"]:
        if f.endswith((".py", ".cjs")):
            shutil.copyfile(source / f, package / f)
    # The first NumPy receipts imported sc eagerly but never called that adapter.
    support = []
    if "from . import sc" in (package / "core.py").read_text().splitlines():
        support.append("sc.py")
    if (work / "score.json").exists():
        support.extend(["piece.py", "studies.py"])
    added = []
    for f in support:
        if not (package / f).exists():
            shutil.copyfile(Path(__file__).with_name(f), package / f)
            added.append(f)
    for f in ["plan.json", "performance.json", "receipt.json"]:
        shutil.copyfile(source / f, work / f)
    plan = load(work / "plan.json")
    (work / "requirements.txt").write_text("numpy==" + plan["engine"]["numpy"] + "\n")
    shutil.copyfile(Path(__file__).with_name("regenerate.py"), work / "regenerate.py")
    report = dict(
        schema="delivery/1",
        node_version=plan["engine"].get("node"),
        support_added_at_export=added,
        take=key,
        rate_hz=sr,
        layout=rec["layout"],
        start_frame=0,
        frames=len(master),
        stem_sum_max_error=dry_error,
        mix_sum_max_error=error,
        tolerance=2e-7,
        gain_db=db,
        gain_linear=gain,
        mix=before,
        delivery=metrics,
        statistics=measure(master),
        mono_change_db=20 * math.log10(rms(master.mean(axis=1)) / rms(master))
        if rms(master.mean(axis=1))
        else None,
        last_250ms_peak=float(abs(master[-sr // 4 :]).max()),
        decoder=subprocess.check_output(["ffmpeg", "-version"], text=True).splitlines()[
            0
        ],
        processing="Add all float stems and return once. Apply gain_linear once. Zero added latency. No SRC or limiting.",
        conversion="24-bit nearest with TPDF (seed 177), exact zero samples preserved",
        limits="WAV freezes tuning, gestures, automation and effects. Use performance.json for editable controls. No MIDI or plugin mapping. Loudness matching is approximate.",
        files=hashes(work) | {"studio/" + k: v for k, v in hashes(package).items()},
    )
    save(work / "export.json", report)
    dest.parent.mkdir(parents=True, exist_ok=True)
    work.rename(dest)
    return dict(report, path=str(dest))
