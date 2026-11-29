# www.migliorecontodeposito.it

Static comparison of Italian deposit accounts, with net yield recomputed for the amount chosen by the user.

Data source: Excel sheet from the FinanzaOnLine community forum, maintained on a voluntary basis by the forum user Dand.
Latest thread (Cap. 26): <https://forum.finanzaonline.com/threads/conti-deposito-e-correnti-remunerati-foglio-excel-calcolo-interessi-e-rendimenti-confronto-e-strategie-cap-26-info-post-1.2096844/>

> **Always go to the latest page of the thread.** The spreadsheet is attached to the most recent update post, at the
> end of the thread. When a thread reaches its page limit (about 100 pages) a new chapter is opened: follow the link
> to the next chapter (the first post links to the previous and next ones) and check that the link above is still the newest.

---

## Deployment

Pushing to `master` runs `.github/workflows/deploy.yml`, which builds the site and publishes it with GitHub Pages
(*Settings → Pages → Source: GitHub Actions*). The workflow asks GitHub where the site is served
(`actions/configure-pages`) and passes it to the build as `SITE_URL` and `BASE_PATH`:
- with a custom domain set in *Settings → Pages* the site is served at the root of that domain;
- without one it is served at `https://<user>.github.io/<repo>/`, and all links, assets and canonical URLs get the
  `/<repo>` prefix automatically.

So switching between the two needs no code change: only the custom domain setting, then re-run the workflow.
Locally (`npm run dev`, `npm run build`) the variables are unset and the site is served at `/`.

---

## Data pipeline

No backend, no database. One spreadsheet version becomes one JSON file, and the files in git are the history.

```
 forum thread (manual download)  →  data/raw/CDM_YYYYMMDD.xlsx    not tracked by git
                                        │  tools/extract_cdm.py
                                        ▼
                                  data/snapshots/YYYYMMDD.json    tracked: one file per sheet version
                                     │            │
        tools/validate.py (checks)  ◄┘            │  latest file, read at build time
        compares snapshots, the spreadsheet       ▼
        and the site's formula            Astro static site (npm run build)
```

The checks are a separate step: the build never runs them, so run them yourself when you add data.

### Adding a new version of the data

1. Download the latest `CDM_YYYYMMDD.xlsx` (see *Data source* above) into `data/raw/`. This step is manual.
2. One-off setup: `python3 -m venv .venv && .venv/bin/pip install openpyxl`
3. `.venv/bin/python tools/extract_cdm.py data/raw/CDM_YYYYMMDD.xlsx`
   → writes `data/snapshots/<date of the sheet>.json` and prints the number of accounts and banks
   (check that they look plausible).
4. Recommended, not run by the build: `.venv/bin/python tools/validate.py` (see *Validation* below). It should end
   with 0 errors; read the warnings too. Needs `node` and `npm ci` (it runs the site's formula).
5. Commit the new snapshot. Pushing to `master` builds and deploys to GitHub Pages.

To redo everything at once (extract every spreadsheet in `data/raw/`, then validate the whole history), for example
after changing a script: `.venv/bin/python tools/rebuild_all.py`.

The site always shows the snapshot with the highest date. **Do not delete old snapshots: they are the rate history.**
Snapshots are sorted by bank, account and term (not by the sheet's ranking) and written one account per line,
so `git diff` between two snapshots shows exactly which rates changed.

### What the script does (`tools/extract_cdm.py`)

Only the `Classifica` sheet is read; the other sheets (change log, links, notes) are ignored.
The sheet is read with cached formula results (`data_only=True`), so its yield columns are computed for the
sheet's reference amount (`D1`, 50 000 € at the time of writing) and are not stored: the site recomputes them.

1. **Column check.** Italian headers are mapped to English keys (`COLS`). If a needed column is renamed or
   removed the script stops with `missing columns in the Classifica sheet` instead of producing wrong data.
2. **Row selection.** Rows without a bank name or without a rank value (empty/separator rows) are dropped.
3. **Value cleaning.**

   | Field | Sheet value | Result |
   | --- | --- | --- |
   | text cells | spaces, empty strings | trimmed; empty → `null` |
   | date cells | Excel datetimes | ISO strings (`2026-11-26`) |
   | `early_exit`, `stamp_duty` | `Sì` / `Sì (cc)` / `No` | `true` / `false` |
   | `type` | `Vincolato`, `Libero`, `Semi libero` | `fixed`, `free`, `semi_free` |
   | `interest_paid` | `Post`, `Ant` | `arrears`, `advance` |
   | `gross_rate` | number, or text like `Max 15.000` / `Min. 50.000` | see below |

   *Amount limits:* some rates only apply up to a maximum amount (`Max 15.000`) or from a minimum amount
   (`Min. 50.000`), and the sheet writes the limit in the rate column. It goes to `max_amount` or `min_amount` and the
   real rate is taken from `Inserimento Tasso annuo lordo`. Any other text in that column makes the script stop with
   an error naming the account, instead of guessing.
4. **Derived fields**, needed to recompute yields for any amount:
   - `stamp_fixed_eur`: stamp duty is normally 0.2 % of the amount; current accounts pay a fixed amount (34.20 €)
     that must not scale with the amount and, as in the sheet, is due only when the amount is above 5 000 €
     (`STAMP_FIXED_MIN_AMOUNT` in `src/lib/calc.ts`). `null` when the normal rule applies; deposits pay 0.2 % at any amount.
   - `stamp_count`: how many times stamp duty is charged over the whole term. It depends on the bank (per
     statement period, pro-rata on the days, once at closing…), so it is inferred per row as
     `(interest after 26 % tax − sheet's net yield at maturity) / annual stamp`, e.g. `0`, `1`, `5.003` or
     `1.499` (pro-rata). `0` when no stamp applies. For rows with `max_amount` / `min_amount` the sheet shows no
     yield to derive it from, so it is estimated as one charge per year of the term (`months / 12`, 1 for free accounts).
5. **Sorting and writing** the snapshot (see above).

### Snapshot schema

`{"updated": "2026-11-26", "source_file": "CDM_20261126.xlsx", "accounts": [ … ]}`, each account:

| Field | Type | Meaning |
| --- | --- | --- |
| `bank`, `account` | string | Bank and product name, as written in the sheet |
| `type` | `fixed` \| `free` \| `semi_free` | Locked term, freely withdrawable, or in between |
| `early_exit` | boolean | Money can be withdrawn before maturity |
| `months`, `days` | number | Term (`0` months = free account); `days` is the exact length used for pro-rata interest |
| `interest_paid` | `arrears` \| `advance` | Interest paid at the end / at the start |
| `capitalization` | string | Sheet code: `G` daily, `M` monthly, `T` quarterly, `S` half-yearly, `A` annual, `FV` end of term, `IV` start of term; combinations like `T/FV` also exist. Informational only |
| `gross_rate` | number (%) | Gross annual rate |
| `max_amount` | number \| null | Amount above which the promotional rate does not apply |
| `min_amount` | number \| null | Minimum amount needed to get the rate; the site hides the offer below it |
| `stamp_duty` | boolean | Stamp duty paid by the customer |
| `stamp_fixed_eur`, `stamp_count` | number | See *Derived fields* |
| `promo_end` | ISO date \| null | End of the promotion; `null` = no end date |
| `info_sheet_date` | ISO date | Date of the bank's information sheet used for the rate |
| `notes` | string \| null | Free-text notes from the sheet (Italian, not translated) |

To follow one product over time, match accounts across snapshots on the identity key
`bank` + `account` + `months` + `early_exit` + `capitalization`. The first three are **not** enough: the same product
can appear twice with the same term, differing only in early withdrawal or capitalisation. The validator fails if the key is not unique inside a snapshot. A change in `early_exit` or
`capitalization` makes a product look like a new one.

### How the yield is recomputed (`src/lib/calc.ts`)

```
base        = min(amount, max_amount)            (amount if there is no cap)
stamp       = stamp_fixed_eur (only above 5 000 €) ?? 0.2 % × amount   (only if stamp_duty is true)
net annual  = base × gross_rate × (1 − 26 %) − stamp
net at end  = base × gross_rate × (1 − 26 %) × days / 365 − stamp_count × stamp
```

Simple interest only: compounding is not modelled, like the sheet's `Rend. Netto Annuo` / `Rend. Netto Scadenza`.

### Validation (`tools/validate.py`)

```
.venv/bin/python tools/validate.py          # needs node (to run src/lib/calc.ts) and the spreadsheets in data/raw
```

It re-checks **every snapshot in `data/snapshots/`**, so adding a new file also re-validates the history.
Errors make the exit code 1; warnings are printed but do not fail. It is not part of the build or of the deploy
workflow: run it when adding data, or after changing `tools/extract_cdm.py` or `src/lib/calc.ts`.

**Why a JavaScript file (`tools/compute_yields.mjs`)?** The yield shown to users is computed only in the browser
code (`src/lib/calc.ts`); the Python scripts never compute it. To check that formula against the spreadsheet, the
validator runs `compute_yields.mjs` with node: a tiny wrapper that imports the real `calc.ts`, applies it to every
account of a snapshot at the sheet's reference amount and prints the results as JSON, which `validate.py` then
compares with the figures written in the Excel. This tests the code the site really uses (a Python copy of the
formula could silently drift from it). It is not a comparison between JavaScript and Python: the reference is the Excel.

| Check | Applies to | Fails when |
| --- | --- | --- |
| Structure | every snapshot | file name ≠ sheet date; missing/extra fields; bad `type`/`interest_paid`; booleans that are not booleans; implausible rate (outside 0–15 %), `days` not matching `months`, `stamp_count`; information-sheet date later than the snapshot; **duplicate identity key** |
| History | consecutive snapshots | *warning only*: number of accounts changes by more than 20 %, or a gross rate moves by more than 2 points |
| Rebuild | snapshots whose `source_file` is still in `data/raw/` | re-running the extraction does not give exactly the committed snapshot (e.g. the file was edited by hand, or the script changed). The message names the first differing row and field |
| Yields | same | the **website's own formula** (`src/lib/calc.ts`, executed with node through `tools/compute_yields.mjs`) does not reproduce the spreadsheet's `Rend. Netto Annuo` (±0.01 €) and `Rend. Netto Scadenza` (±0.05 €) for a row, at the sheet's reference amount |

What the checks do **not** prove:
- Spreadsheets that are no longer in `data/raw/` can only be structure- and history-checked (this is said in the output).
  Keep the `.xlsx` files locally if you want the full check on the whole history; they are not tracked by git.
- Rows with a `max_amount` or `min_amount` are **skipped** in the
  yield check: the sheet shows a yield of 0 for them (its rate cell is text), so the site's figure for them is our own
  estimate, not verified.
- A `promo_end` that is not a real date (a typo in the sheet, e.g. a non-existent day) is dropped with a warning printed by
  the extraction, so that product looks like it has no end date. An information-sheet date later than the snapshot
  date is only a warning in the validator (editions with a future effective date exist).
- `stamp_count` is derived from the sheet's "net at maturity", so the maturity check cannot catch a wrong
  derivation; the *annual* check is independent, and `stamp_count` is only range-checked (at most one stamp per year
  for deposits, up to four for current accounts, which the sheet charges more often).
- Everything is checked at the sheet's reference amount (50 000 €). Other amounts rely on the formula being linear
  in the amount, as described above.

### Known limits

- **Expired promotions are kept in the snapshot** (the sheet lists them with rate `0`). The site hides rows with
  `promo_end` before the **visitor's current date** (checked in the browser, not the snapshot date, so a promotion that
  ended after the last data update stops showing) and rows with rate `0`. The rates themselves still age until a new
  snapshot is added (the update is manual), so the site shows a warning when the data is at least 14 days old
  (`STALE_AFTER_DAYS` in `src/components/AccountsTable.tsx`).
- **`stamp_count` is inferred, not read.** If the sheet changes how it charges stamp duty, check the new file.
- **The 26 % tax is hard-coded** in the script and in `src/lib/calc.ts`; the stamp-duty percentage is read from the sheet.
- Data is community-maintained and must be checked against each bank's information sheet; the site credits the
  source and says so in the footer.
