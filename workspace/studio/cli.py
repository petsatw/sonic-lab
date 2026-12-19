"""JSON in and out. The same operations are callable from Python."""

import argparse
import json
import sys
from pathlib import Path
from .core import Studio, describe, load, plan
from .studies import study
from .piece import compile_score, score, scale_study
from .export import export
from .listen import compare, ballot, serve


def dispatch(argv=None):
    parser = argparse.ArgumentParser(prog="studio")
    sub = parser.add_subparsers(dest="action", required=True)
    for op in [
        "session",
        "export",
        "describe",
        "plan",
        "run",
        "list",
        "inspect",
        "artifact",
        "observe",
        "replay",
        "compare",
        "ballot",
        "serve",
        "notes",
    ]:
        cmd = sub.add_parser(op)
        cmd.add_argument("--root", default="runs")
        if op in ("plan", "run", "describe"):
            cmd.add_argument("--backend", choices=["numpy", "supercollider"])
        if op in ("plan", "run"):
            cmd.add_argument(
                "source",
                help="E01–E07, home, open, scale-aligned, scale-clash, or a performance/score JSON path",
            )
            cmd.add_argument("--section")
            cmd.add_argument("--rate", type=int, default=48000)
            cmd.add_argument("--seed", type=int, default=177)
        if op == "run":
            cmd.add_argument("--parent")
        if op in ("run", "replay", "export"):
            cmd.add_argument("--out")
        if op in ("export", "inspect", "artifact", "observe", "replay"):
            cmd.add_argument("take")
        if op == "compare":
            cmd.add_argument("a")
            cmd.add_argument("b")
        if op in ("ballot", "serve"):
            cmd.add_argument("source")
        if op == "artifact":
            cmd.add_argument("--name", default="dry.wav")
        if op == "observe":
            cmd.add_argument("--note", required=True)
            cmd.add_argument("--observer", required=True)
    a = parser.parse_args(argv)
    s = Studio(a.root)
    match a.action:
        case "session":
            from .session import build_session

            return build_session(s)
        case "export":
            return export(s, a.take, a.out)
        case "describe":
            return describe(a.backend or "numpy")
        case "plan" | "run":
            dry = a.action == "plan"
            s = Studio(getattr(a, "out", None) or a.root)
            args = (
                a.backend or ("supercollider" if a.source == "E01" else "numpy"),
                a.rate,
                a.seed,
            )
            if a.source.startswith("E") and a.source[1:].isdigit():
                if a.section or getattr(a, "parent", None):
                    raise ValueError(
                        "section and parent require an individual performance"
                    )
                return study(s, a.source, *args, dry=dry)
            if a.source in ("home", "open"):
                p = score(a.source)
            elif a.source in ("scale-aligned", "scale-clash"):
                p = next(v for v in scale_study() if v["id"] == a.source)
            else:
                p = load(Path(a.source))
            if p.get("schema") == "score/1":
                p = compile_score(p, a.section)
            elif a.section:
                raise ValueError("section selection requires a score")
            if dry:
                return plan(p, *args)
            if a.parent:
                Studio(a.root).inspect(a.parent)
            return s.run(p, *args, parent=a.parent)
        case "compare":
            return compare(s, a.a, a.b)
        case "ballot":
            return ballot(s, load(Path(a.source)))
        case "serve":
            return serve(s, a.source)
        case "notes":
            return dict(
                notes=[load(f) for f in sorted((s.root / "notes").glob("*.json"))]
            )
        case "list":
            return dict(takes=s.list())
        case "inspect":
            return s.inspect(a.take)
        case "artifact":
            return dict(path=str(s.artifact(a.take, a.name)))
        case "observe":
            return s.observe([a.take], a.note, a.observer)
        case "replay":
            return s.replay(a.take, a.out)


def main():
    try:
        result = dispatch()
        print(json.dumps(dict(status="ok") | result, allow_nan=False))
    except Exception as exc:
        print(
            json.dumps(dict(status="error", type=type(exc).__name__, error=str(exc))),
            file=sys.stderr,
        )
        return 1
