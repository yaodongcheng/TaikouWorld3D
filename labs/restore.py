"""Check or restore local-only lab inputs without fetching or replacing files."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from", dest="source", type=Path,
                        help="Folder containing the original Front and Emberfall directories")
    parser.add_argument("--lab", choices=("front", "emberfall"))
    parser.add_argument("--previews", action="store_true", help="Also restore missing screenshot links")
    args = parser.parse_args()
    manifest = json.loads((ROOT / "inputs.json").read_text(encoding="utf8"))
    copies, errors = [], []
    checked = 0
    for name, spec in manifest.items():
        if args.lab and args.lab != name:
            continue
        lab = ROOT / name
        source = args.source / spec["folder"] if args.source else None
        if source and not source.is_dir():
            source = args.source / name
        for rel, expected in spec["inputs"].items():
            dest = lab / rel
            if not dest.resolve().is_relative_to(lab) or ":" in rel:
                raise ValueError(rel)
            if dest.exists():
                if not dest.is_file() or digest(dest) != expected:
                    errors.append(f"{name}/{rel} differs, preserving the local copy")
            elif source:
                src = source / rel
                if not src.is_file() or digest(src) != expected:
                    errors.append(f"Missing or mismatched source {src}")
                else:
                    copies.append((src, dest, expected))
            else:
                errors.append(f"Missing {name}/{rel}")
            checked += 1
        if args.previews and source:
            for folder in (".", "weather") if name == "emberfall" else (".",):
                for image in (source / folder).glob("*.jpg"):
                    dest = lab / folder / image.name
                    if image.is_file() and not dest.exists() and dest.resolve().is_relative_to(lab):
                        copies.append((image, dest, digest(image)))
    if errors:
        raise SystemExit("\n".join(errors[:10]) + f"\n{len(errors)} issues. No files written.")
    for src, dest, expected in copies:
        dest.parent.mkdir(parents=True, exist_ok=True)
        with src.open("rb") as original, dest.open("xb") as target:
            shutil.copyfileobj(original, target)
        if digest(dest) != expected:
            raise SystemExit(f"Copy changed during transfer: {dest}")
    print(f"Verified {checked} build inputs. Restored {len(copies)} files.")


if __name__ == "__main__":
    main()
