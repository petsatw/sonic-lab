"""Keep exact ratio notation or period/step coordinates alongside Hz."""

import math
from fractions import Fraction
from .audio import check
from .core import fields, number


def hz(pitch):
    base = number(pitch["base_hz"], 0.01, 100000)
    if "ratio" in pitch:
        fields(pitch, ["base_hz", "ratio"])
        ratio = Fraction(pitch["ratio"])
        check(ratio > 0, "positive pitch ratio required")
        return base * float(ratio)
    fields(pitch, ["base_hz", "period", "divisions", "step"])
    div = pitch["divisions"]
    check(
        type(div) is int and div > 0 and type(pitch["step"]) is int,
        "integer divisions and step required",
    )
    return base * number(pitch["period"], 1.000001, 100) ** (pitch["step"] / div)


def validate(e):
    if "pitch" in e:
        check(
            math.isclose(e["frequency_hz"], hz(e["pitch"]), rel_tol=1e-12),
            "pitch and frequency disagree",
        )


def rank(partials, base=220):
    """Heuristic shared-partial weight. 3 Hz width here is an experiment parameter."""
    result = []
    candidates = {
        round(a / b, 9) for a, _ in partials for b, _ in partials if 1 < a / b <= 3
    } | {2.0}
    for interval in candidates:
        pairs = []
        for a, x in partials:
            for b, y in partials:
                delta = base * abs(a - b * interval)
                if delta <= 15:
                    pairs.append(
                        dict(
                            lower=a,
                            upper=b,
                            gap_hz=delta,
                            weight=x * y * math.exp(-((delta / 3) ** 2)),
                        )
                    )
        result.append(
            dict(interval=interval, pairs=pairs, score=sum(p["weight"] for p in pairs))
        )
    return sorted(result, key=lambda r: (-r["score"], r["interval"]))
