"""Extract phrase data from the trusted Crossings 07 score, without running its audio production."""

import ast
from pathlib import Path
from functools import lru_cache
import math

ROOT = Path(__file__).resolve().parents[1]
HOME = 44 * 2 ** (-727 / 1200) * 7.5
VOICES = {"p": 2, "h": 3, "l": 4}


@lru_cache
def phrases():
    # Only the local project score is read here. User imports have separate data parsers.
    score = ROOT / "crossings/07/score.py"
    tree = ast.parse(score.read_text())
    result = {i: [] for i in VOICES.values()}

    def phrase(part, start, vol, pan, *notes):
        for j, (at, ratio, dur, force) in enumerate(notes):
            result[VOICES[part]].append(
                dict(
                    at=start + at,
                    hz=ratio * HOME,
                    dur=dur,
                    force=force,
                    join=j + 1 < len(notes),
                    vol=vol,
                    pan=pan,
                )
            )

    def value(node):
        if isinstance(node, ast.Constant):
            return node.value
        if isinstance(node, ast.Name):
            return vars_[node.id]
        if isinstance(node, (ast.Tuple, ast.List)):
            return [value(v) for v in node.elts]
        if isinstance(node, ast.BinOp):
            import operator

            return {
                ast.Add: operator.add,
                ast.Mult: operator.mul,
                ast.Div: operator.truediv,
                ast.Mod: operator.mod,
            }[type(node.op)](value(node.left), value(node.right))
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
            return -value(node.operand)
        if isinstance(node, ast.Subscript):
            return value(node.value)[value(node.slice)]
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            return {"range": range, "enumerate": enumerate}[node.func.id](
                *(value(x) for x in node.args)
            )
        raise ValueError(ast.dump(node))

    vars_ = {"U": math.exp2(110 / 1200)}

    def read(lines):
        for line in lines:
            if isinstance(line, ast.For) and any(is_phrase(c) for c in line.body):
                for x in value(line.iter):
                    if isinstance(line.target, ast.Name):
                        vars_[line.target.id] = x
                    else:
                        vars_["j"], (vars_["at"], vars_["r"]) = x
                    read(line.body)
            if (
                isinstance(line, ast.Assign)
                and getattr(line.targets[0], "id", "") == "d"
            ):
                vars_["d"] = value(line.value)
            if is_phrase(line):
                phrase(*(value(a) for a in line.value.args))

    def is_phrase(line):
        return (
            isinstance(line, ast.Expr)
            and isinstance(line.value, ast.Call)
            and getattr(line.value.func, "id", "") == "phrase"
        )

    read(tree.body)
    return result


if __name__ == "__main__":
    for i, notes in phrases().items():
        print(
            i,
            len(notes),
            [
                (n["at"], m["at"])
                for n, m in zip(notes, notes[1:])
                if m["at"] < n["at"] + n["dur"] - 1e-6
            ],
        )
