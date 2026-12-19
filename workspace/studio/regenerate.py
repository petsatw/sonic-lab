"""Rebuild a delivered take using only the exported package and its dependencies."""

import argparse
from pathlib import Path

from studio.core import Studio, load, digest
from studio.audio import check


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--section", help="Render just one section by ID")
    parser.add_argument("--out", help="Destination take store")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    report = load(root / "export.json")
    for name, expected in report["files"].items():
        check(digest((root / name).read_bytes()) == expected, f"changed file {name}")
    spec = load(root / "plan.json")
    performance = load(root / "performance.json")
    if args.section:
        check((root / "score.json").exists(), "this delivery has no score")
        from studio.piece import compile_score

        performance = compile_score(load(root / "score.json"), args.section)
    rec = Studio(args.out or root / "regenerated").run(
        performance,
        spec["engine"]["backend"],
        spec["rate"],
        spec["seed"],
        report["take"],
    )
    if not args.section:
        for name in ["dry.wav", "mix.wav"]:
            expected = load(root / "receipt.json")["files"].get(name)
            if expected:
                check(
                    rec["files"][name] == expected,
                    f"replay differs for {name} in {rec['path']}",
                )
    print(rec["path"])


if __name__ == "__main__":
    main()
