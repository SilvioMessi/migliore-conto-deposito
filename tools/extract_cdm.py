#!/usr/bin/env python3
"""Convert a CDM_YYYYMMDD.xlsx spreadsheet (FinanzaOnLine forum) into a dated JSON snapshot.

Usage: .venv/bin/python tools/extract_cdm.py data/raw/CDM_20261126.xlsx
Output: data/snapshots/<sheet update date>.json  (e.g. 20261126.json)

One snapshot per spreadsheet version is kept in git: the website reads the latest one,
and the full set of files is the rate history.
"""
import argparse, json, re
from datetime import datetime, date
from pathlib import Path
import openpyxl

# Spreadsheet columns (Italian headers) -> keys. Only the columns we need are read.
COLS = {
    "Banca": "bank", "Conto": "account", "Tipo": "type", "Svincolabile": "early_exit",
    "Mesi": "months", "Giorni": "days", "Interessi": "interest_paid", "Capitalizzazione": "capitalization",
    "Inserimento Tasso annuo lordo": "gross_rate_input", "Tasso annuo lordo": "gross_rate",
    "Bolli": "stamp_duty", "Importo Bolli (annuale)": "stamp_duty_annual",
    "Rend. Netto Scadenza": "net_yield_maturity", "Classifica": "rank",
    "Edizione F.I.": "info_sheet_date", "Scadenza promo": "promo_end",
    "Note (verificare sempre corrispondenza col foglio informativo)": "notes",
}

# Spreadsheet values (Italian) -> language-neutral values used by the site
TYPES = {"vincolato": "fixed", "libero": "free", "semi": "semi_free"}
INTEREST_PAID = {"Post": "arrears", "Ant": "advance"}

TAX = 0.26  # substitute tax on interest, as used by the spreadsheet

# Keys written to the snapshot, in this order. Everything else is only used while processing.
SNAPSHOT_KEYS = ["bank", "account", "type", "early_exit", "months", "days", "interest_paid",
                 "capitalization", "gross_rate", "max_amount", "min_amount", "stamp_duty", "stamp_fixed_eur",
                 "stamp_count", "promo_end", "info_sheet_date", "notes"]


def clean(v):
    """Trim strings (empty -> None) and turn dates into ISO strings."""
    if isinstance(v, str):
        return v.strip() or None
    if isinstance(v, datetime):
        return v.date().isoformat()
    if isinstance(v, date):
        return v.isoformat()
    return v


def yes_no(v):
    """'Sì' / 'Sì (cc)' -> True, 'No' -> False, anything else is kept as is."""
    if v and str(v).startswith("S"):
        return True
    return False if v == "No" else v


def parse_account(row, idx, amount, stamp_pct):
    """Clean one spreadsheet row and add the fields needed to recompute yields for any amount."""
    d = {k: clean(row[i]) for k, i in idx.items()}
    d["early_exit"] = yes_no(d["early_exit"])
    d["stamp_duty"] = yes_no(d["stamp_duty"])
    d["type"] = TYPES[(d["type"] or "").lower().split()[0]]
    d["interest_paid"] = INTEREST_PAID[d["interest_paid"]]

    # Amount limits: the sheet writes "Max 15.000" (rate valid up to that amount) or "Min. 50.000" (rate valid
    # from that amount) in the rate column; the real rate is then in "Inserimento Tasso annuo lordo".
    d["max_amount"] = d["min_amount"] = None
    if isinstance(d["gross_rate"], str):
        m = re.fullmatch(r"(Max|Min)\.?\s*([\d.]+)", d["gross_rate"], re.IGNORECASE)
        assert m, f"unrecognised text in the rate column for {d['bank']} / {d['account']}: {d['gross_rate']!r}"
        limit = int(m.group(2).replace(".", ""))
        d["max_amount" if m.group(1).lower() == "max" else "min_amount"] = limit
        rate = d["gross_rate_input"]
        d["gross_rate"] = rate if isinstance(rate, (int, float)) else None

    # The sheet is typed by hand: a promo end that is not a real date (e.g. text like "31/09/2027") is dropped,
    # not guessed, and reported so that it can be checked against the bank's information sheet.
    if isinstance(d["promo_end"], str) and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d["promo_end"]):
        print(f"warning: invalid promo end {d['promo_end']!r} ignored for {d['bank']} / {d['account']}")
        d["promo_end"] = None

    # Stamp duty is 0.2% of the amount, except a fixed amount on current accounts.
    annual_stamp = d["stamp_duty_annual"] or 0
    is_fixed = annual_stamp and abs(annual_stamp - amount * stamp_pct / 100) > 0.01
    d["stamp_fixed_eur"] = annual_stamp if is_fixed else None

    # How many times stamp duty is charged over the term (can be fractional, pro-rata):
    # (interest after tax - sheet's net yield at maturity) / annual stamp, at the sheet's reference amount.
    interest_after_tax = amount * (d["gross_rate"] or 0) / 100 * (1 - TAX) * d["days"] / 365
    if annual_stamp and not (d["max_amount"] or d["min_amount"]):
        d["stamp_count"] = round((interest_after_tax - d["net_yield_maturity"]) / annual_stamp, 3)
    elif annual_stamp:
        # Rows with an amount limit: the sheet shows a yield of 0, so there is nothing to derive the count from.
        # Estimate one charge per year of the term (one for free accounts).
        d["stamp_count"] = round(d["months"] / 12, 3) if d["months"] else 1.0
    else:
        d["stamp_count"] = 0.0
    return d


def write_snapshot(path, updated, source_file, accounts):
    """One account per line, so that a git diff between two snapshots shows what changed."""
    lines = ",\n".join("  " + json.dumps(a, ensure_ascii=False) for a in accounts)
    head = f'{{"updated": {json.dumps(updated)}, "source_file": {json.dumps(source_file)}, "accounts": [\n'
    path.write_text(head + lines + "\n]}\n", encoding="utf-8")


def extract(xlsx):
    """Read the Classifica sheet; return (sheet update date, reference amount, accounts)."""
    rows = list(openpyxl.load_workbook(xlsx, data_only=True)["Classifica"].iter_rows(values_only=True))
    updated = clean(rows[1][1])                       # B2: date of the sheet update
    amount, stamp_pct = rows[0][3], rows[1][3]        # D1: reference amount, D2: stamp duty %
    header = [(h or "").strip() for h in rows[2]]
    idx = {COLS[h]: i for i, h in enumerate(header) if h in COLS}
    missing = set(COLS.values()) - set(idx)
    assert not missing, f"missing columns in the Classifica sheet: {missing}"

    accounts = [parse_account(r, idx, amount, stamp_pct)
                for r in rows[3:] if r[0] and r[idx["rank"]] is not None]
    # Stable order (not the sheet's ranking) so that diffs between snapshots stay small.
    accounts.sort(key=lambda a: (a["bank"], a["account"], a["months"]))
    return updated, amount, [{k: a[k] for k in SNAPSHOT_KEYS} for a in accounts]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("xlsx", type=Path)
    ap.add_argument("--out-dir", type=Path, default=Path("data/snapshots"))
    args = ap.parse_args()

    updated, _, accounts = extract(args.xlsx)
    args.out_dir.mkdir(parents=True, exist_ok=True)
    out = args.out_dir / f"{updated.replace('-', '')}.json"
    write_snapshot(out, updated, args.xlsx.name, accounts)
    print(f"{out}: {len(accounts)} accounts, {len({a['bank'] for a in accounts})} banks, sheet dated {updated}")


if __name__ == "__main__":
    main()
