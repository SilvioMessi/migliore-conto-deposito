#!/usr/bin/env python3
"""Re-run the extraction on every spreadsheet in data/raw/, then validate all snapshots.

Usage: .venv/bin/python tools/rebuild_all.py [--raw-dir data/raw] [--snapshots-dir data/snapshots]
Exit code is 1 if an extraction fails or the validation reports errors.
"""
import argparse, subprocess, sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--raw-dir", type=Path, default=Path("data/raw"))
    ap.add_argument("--snapshots-dir", type=Path, default=Path("data/snapshots"))
    args = ap.parse_args()

    files = sorted(args.raw_dir.glob("CDM_*.xlsx"))
    if not files:
        sys.exit(f"no CDM_*.xlsx files in {args.raw_dir}")
    print(f"== extraction: {len(files)} spreadsheets")
    failed = [f.name for f in files if subprocess.run(
        [sys.executable, str(TOOLS / "extract_cdm.py"), str(f), "--out-dir", str(args.snapshots_dir)]).returncode]
    print("== validation")
    code = subprocess.run([sys.executable, str(TOOLS / "validate.py"), "--raw-dir", str(args.raw_dir),
                           "--snapshots-dir", str(args.snapshots_dir)]).returncode
    if failed:
        print(f"extraction failed for: {', '.join(failed)}")
    sys.exit(1 if failed or code else 0)


if __name__ == "__main__":
    main()
