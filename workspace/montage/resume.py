"""Resume missing Crossings instrument sets with exclusive access. Run separately from the editor."""

import fcntl
import shutil
import sys
from print_parts import OUT, EXTRAS, names, prepare
from conform import conform, FRAMES


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    guard = (OUT / ".preparation.lock").open("a")
    fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    todo = sys.argv[1:] or list(EXTRAS)
    failed = []
    for p in todo:
        if p not in EXTRAS:
            raise ValueError("Expected a two-digit Crossings ID")
        folder = OUT / p
        if (folder / "parts.json").is_file():
            print(p, "already prepared. Start Montage to verify the audio.")
            continue
        try:
            if shutil.disk_usage(OUT).free < 8 * 1024**3:
                raise OSError("Keep at least 8 GiB free to continue preparation.")
            files = [folder / f"{i}.f32" for i in range(len(names(p)))]
            if not all(f.is_file() and f.stat().st_size == FRAMES * 8 for f in files):
                prepare(p)
            if not conform(p):
                raise ValueError("Missing instrument print")
        except Exception as error:
            print(p, error, flush=True)
            failed.append(p)
    if failed:
        raise SystemExit("Review " + ", ".join(failed))


if __name__ == "__main__":
    main()
