#!/usr/bin/env python3
"""Validate the data snapshots. Run it after adding a new snapshot.

Usage: .venv/bin/python tools/validate.py [--raw-dir data/raw] [--snapshots-dir data/snapshots]

Checks, for EVERY snapshot in data/snapshots (so history is re-checked too):
  1. structure   file name matches the sheet date, required fields, allowed values, plausible ranges,
                 and the identity key (bank, account, months, early_exit, capitalization) is unique
  2. history     consecutive snapshots: no sudden drop/jump in the number of accounts or in a rate
and, when the original spreadsheet is still in data/raw (named in the snapshot's `source_file`):
  3. rebuild     re-running the extraction gives exactly the committed snapshot
  4. yields      the website's formula (src/lib/calc.ts, run with node) reproduces the spreadsheet's own
                 "Rend. Netto Annuo" and "Rend. Netto Scadenza" for every row, at the sheet's reference amount
                 (rows with a `max_amount` or `min_amount` are skipped: the sheet shows 0 for them)

Errors make the exit code 1; warnings are only printed (look at them, they may be real data changes).
"""
import argparse, json, re, subprocess, sys
from datetime import date
from pathlib import Path

import openpyxl
import extract_cdm as ex   # same folder

ROOT = Path(__file__).resolve().parent.parent
IDENTITY = ("bank", "account", "months", "early_exit", "capitalization")
ANNUAL_TOLERANCE_EUR = 0.01      # the sheet's formula is reproduced exactly
MATURITY_TOLERANCE_EUR = 0.05    # stamp_count is stored rounded to 3 decimals
MAX_ACCOUNT_COUNT_CHANGE = 0.20  # warn if the number of accounts changes by more than 20 %
PER_SNAPSHOT = 6               # errors printed per snapshot
MAX_RATE_JUMP = 2.0              # warn if a gross rate moves by more than 2 points between snapshots


class Report:
    def __init__(self):
        self.errors, self.warnings = [], []

    def error(self, where, msg):
        self.errors.append(f"{where}: {msg}")

    def warn(self, where, msg):
        self.warnings.append(f"{where}: {msg}")


def key(a):
    return tuple(a[k] for k in IDENTITY)


def is_iso_date(v):
    try:
        date.fromisoformat(v)
        return True
    except (TypeError, ValueError):
        return False


def check_structure(name, snap, rep):
    if not re.fullmatch(r"\d{8}", name) or not is_iso_date(snap.get("updated")) or snap["updated"].replace("-", "") != name:
        rep.error(name, f"file name must be the sheet date (updated={snap.get('updated')!r})")
    accounts = snap["accounts"]
    if not accounts:
        rep.error(name, "no accounts")
    seen = set()
    for i, a in enumerate(accounts):
        w = f"{name} #{i} {a.get('bank')} / {a.get('account')} / {a.get('months')}m"
        if set(a) != set(ex.SNAPSHOT_KEYS):
            rep.error(w, f"fields differ from the schema: {sorted(set(a) ^ set(ex.SNAPSHOT_KEYS))}")
            continue
        if a["type"] not in ("fixed", "free", "semi_free"): rep.error(w, f"bad type {a['type']!r}")
        if a["interest_paid"] not in ("arrears", "advance"): rep.error(w, f"bad interest_paid {a['interest_paid']!r}")
        for f in ("early_exit", "stamp_duty"):
            if not isinstance(a[f], bool): rep.error(w, f"{f} must be true/false, got {a[f]!r}")
        if not a["bank"] or not a["account"]: rep.error(w, "empty bank or account name")
        if not isinstance(a["months"], int) or a["months"] < 0: rep.error(w, f"bad months {a['months']!r}")
        elif a["months"] > 0 and abs(a["days"] - a["months"] * 365 / 12) > 5: rep.error(w, f"days={a['days']} inconsistent with months={a['months']}")
        elif a["months"] == 0 and a["days"] != 365: rep.warn(w, f"free account with days={a['days']}")
        rate = a["gross_rate"]
        if not isinstance(rate, (int, float)) or not 0 <= rate <= 15: rep.error(w, f"implausible gross_rate {rate!r}")
        for f in ("max_amount", "min_amount"):
            if a[f] is not None and not a[f] > 0: rep.error(w, f"bad {f} {a[f]!r}")
        # Stamp duty is charged at most once a year on deposits; current accounts (fixed stamp) are charged
        # more often by the sheet (e.g. quarterly), so allow up to 4 charges a year for them.
        count = a["stamp_count"]
        per_year = 4 if a["stamp_fixed_eur"] else 1
        if not isinstance(count, (int, float)) or not 0 <= count <= a["days"] / 365 * per_year + 1.01:
            rep.error(w, f"implausible stamp_count {count!r} for {a['days']} days")
        if a["stamp_fixed_eur"] is not None and not a["stamp_fixed_eur"] > 0: rep.error(w, f"bad stamp_fixed_eur {a['stamp_fixed_eur']!r}")
        for f in ("promo_end", "info_sheet_date"):
            if a[f] is not None and not is_iso_date(a[f]): rep.error(w, f"{f} is not an ISO date: {a[f]!r}")
        if a["info_sheet_date"] and a["info_sheet_date"] > snap["updated"]:
            # legitimate: an information sheet already published with a future effective date
            rep.warn(w, f"information sheet ({a['info_sheet_date']}) newer than the snapshot ({snap['updated']})")
        if key(a) in seen: rep.error(w, f"duplicate identity key {key(a)}")
        seen.add(key(a))


def check_history(snaps, rep):
    for (n0, s0), (n1, s1) in zip(snaps, snaps[1:]):
        c0, c1 = len(s0["accounts"]), len(s1["accounts"])
        if c0 and abs(c1 - c0) / c0 > MAX_ACCOUNT_COUNT_CHANGE:
            rep.warn(f"{n0} -> {n1}", f"number of accounts went from {c0} to {c1}")
        old = {key(a): a for a in s0["accounts"]}
        for a in s1["accounts"]:
            b = old.get(key(a))
            if b and abs(a["gross_rate"] - b["gross_rate"]) > MAX_RATE_JUMP:
                rep.warn(f"{n0} -> {n1}", f"{a['bank']} / {a['account']} / {a['months']}m: rate {b['gross_rate']} -> {a['gross_rate']}")


def sheet_yields(xlsx):
    """Net yields as computed by the spreadsheet itself, by identity key."""
    rows = list(openpyxl.load_workbook(xlsx, data_only=True)["Classifica"].iter_rows(values_only=True))
    header = [(h or "").strip() for h in rows[2]]
    col = {h: i for i, h in enumerate(header)}
    out = {}
    for r in rows[3:]:
        if not r[0] or r[col["Classifica"]] is None:
            continue
        k = (ex.clean(r[col["Banca"]]), ex.clean(r[col["Conto"]]), ex.clean(r[col["Mesi"]]),
             ex.yes_no(ex.clean(r[col["Svincolabile"]])), ex.clean(r[col["Capitalizzazione"]]))
        out[k] = (r[col["Rend. Netto Annuo"]], r[col["Rend. Netto Scadenza"]])
    return out


def check_against_excel(name, snap_path, snap, xlsx, rep):
    updated, amount, rebuilt = ex.extract(xlsx)
    if updated != snap["updated"] or rebuilt != snap["accounts"]:
        detail = f"{len(rebuilt)} rows in the spreadsheet vs {len(snap['accounts'])} in the snapshot"
        for fresh, saved in zip(rebuilt, snap["accounts"]):
            if fresh != saved:
                fields = {f: (saved[f], fresh[f]) for f in fresh if fresh[f] != saved.get(f)}
                detail = f"first difference at {key(saved)}: field -> (snapshot, spreadsheet) {fields}"
                break
        rep.error(name, f"snapshot does not match a fresh extraction of {xlsx.name}: {detail}. Re-run extract_cdm.py")
        return 0, 0
    node = subprocess.run(["node", str(ROOT / "tools/compute_yields.mjs"), str(snap_path), str(amount)],
                          capture_output=True, text=True, cwd=ROOT)
    if node.returncode != 0:
        rep.error(name, f"could not run src/lib/calc.ts with node: {node.stderr.strip()[:300]}")
        return 0, 0
    site = json.loads(node.stdout)
    sheet = sheet_yields(xlsx)
    checked = skipped = 0
    for a, r in zip(snap["accounts"], site):
        if a["max_amount"] or a["min_amount"]:
            skipped += 1   # rows with a max/min amount: the sheet shows 0 (its rate cell is text), nothing to compare
            continue
        expected = sheet.get(key(a))
        w = f"{name} {a['bank']} / {a['account']} / {a['months']}m"
        if expected is None:
            rep.error(w, "not found in the spreadsheet")
            continue
        annual, maturity = expected
        if abs(r["annual"] - annual) > ANNUAL_TOLERANCE_EUR:
            rep.error(w, f"net annual: site {r['annual']:.2f} vs sheet {annual:.2f} (at {amount} EUR)")
        if abs(r["maturity"] - maturity) > MATURITY_TOLERANCE_EUR:
            rep.error(w, f"net at maturity: site {r['maturity']:.2f} vs sheet {maturity:.2f} (at {amount} EUR)")
        checked += 1
    return checked, skipped


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--snapshots-dir", type=Path, default=ROOT / "data/snapshots")
    ap.add_argument("--raw-dir", type=Path, default=ROOT / "data/raw")
    args = ap.parse_args()

    paths = sorted(args.snapshots_dir.glob("*.json"))
    if not paths:
        sys.exit(f"no snapshots in {args.snapshots_dir}")
    rep, snaps = Report(), []
    for p in paths:
        try:
            snap = json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            rep.error(p.name, f"invalid JSON: {e}")
            continue
        snaps.append((p.stem, snap))
        check_structure(p.stem, snap, rep)
        xlsx = args.raw_dir / snap.get("source_file", "")
        if xlsx.is_file():
            n, skipped = check_against_excel(p.stem, p, snap, xlsx, rep)
            print(f"{p.name}: {len(snap['accounts'])} accounts; compared with {xlsx.name}: "
                  f"{n} rows checked, {skipped} rows with a min/max amount skipped")
        else:
            print(f"{p.name}: {len(snap['accounts'])} accounts; {snap.get('source_file')} not in {args.raw_dir}, spreadsheet checks skipped")
    check_history(snaps, rep)

    for w in rep.warnings[:30]: print("WARNING", w)
    if len(rep.warnings) > 30: print(f"... and {len(rep.warnings) - 30} more warnings")
    # Show at most PER_SNAPSHOT errors for each snapshot, so one bad file cannot hide the others.
    shown = {}
    for e in rep.errors:
        snapshot = e.split(" ")[0]
        shown[snapshot] = shown.get(snapshot, 0) + 1
        if shown[snapshot] <= PER_SNAPSHOT:
            print("ERROR  ", e)
        elif shown[snapshot] == PER_SNAPSHOT + 1:
            print(f"ERROR   {snapshot}: ... more errors in this snapshot not shown")
    print(f"\n{len(snaps)} snapshot(s), {len(rep.errors)} error(s), {len(rep.warnings)} warning(s)")
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main())
