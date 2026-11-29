import { Fragment, useEffect, useMemo, useState } from 'react';
import { compute, isExpired, STAMP_FIXED_MIN_AMOUNT, STAMP_PCT, TAX, type Account, type AccountType, type Result } from '../lib/calc';
import type { Dictionary } from '../i18n/it';
import { format } from '../i18n';

// Show a warning when the data is older than this: rates and promotions may have changed since.
const STALE_AFTER_DAYS = 14;
const STAMP_PCT_DISPLAY = STAMP_PCT * 100;

type SortKey = 'annual' | 'maturity' | 'gross' | 'months' | 'bank';
type SortDir = 1 | -1;

interface Props {
  accounts: Account[];
  updated: string;
  t: Dictionary['table'];
  numberLocale: string;
}

export default function AccountsTable({ accounts, updated, t, numberLocale }: Props) {
  const eur = useMemo(() => new Intl.NumberFormat(numberLocale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' }), [numberLocale]);
  const eur2 = useMemo(() => new Intl.NumberFormat(numberLocale, { style: 'currency', currency: 'EUR', useGrouping: 'always' }), [numberLocale]);
  const pct = useMemo(() => new Intl.NumberFormat(numberLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), [numberLocale]);
  const stampCountFmt = useMemo(() => new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 3 }), [numberLocale]);
  const plural = useMemo(() => new Intl.PluralRules(numberLocale), [numberLocale]);
  const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString(numberLocale) : '—');
  const durationLabel = (months: number) => (months === 0 ? t.duration.free : format(t.duration.months, { n: months }));

  // Start from the snapshot date so the server-rendered page and the first browser render match,
  // then use the visitor's real date: promotions that ended after the snapshot must not show as valid.
  const [today, setToday] = useState(updated);
  useEffect(() => setToday(new Date().toLocaleDateString('sv-SE')), []);

  const dataAgeDays = Math.round((Date.parse(today) - Date.parse(updated)) / 86_400_000);

  const [amount, setAmount] = useState(50000);
  const [type, setType] = useState<'all' | AccountType>('all');
  const [months, setMonths] = useState<'all' | number>('all');
  const [query, setQuery] = useState('');
  const [earlyExitOnly, setEarlyExitOnly] = useState(false);
  const [showExpired, setShowExpired] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'annual', dir: -1 });
  const [openRow, setOpenRow] = useState<number | null>(null);

  const durations = useMemo(() => [...new Set(accounts.map(a => a.months))].sort((x, y) => x - y), [accounts]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = accounts
      .map((account, index) => ({ account, index, result: compute(account, amount) }))
      .filter(({ account: a }) =>
        (a.gross_rate ?? 0) > 0 &&
        (a.min_amount == null || amount >= a.min_amount) &&
        (showExpired || !isExpired(a, today)) &&
        (type === 'all' || a.type === type) &&
        (months === 'all' || a.months === months) &&
        (!earlyExitOnly || a.early_exit) &&
        (!q || `${a.bank} ${a.account}`.toLowerCase().includes(q)));
    const sortValue = ({ account: a, result: r }: (typeof list)[number]) => {
      switch (sort.key) {
        case 'annual': return r.annual;
        case 'maturity': return r.maturity;
        case 'gross': return a.gross_rate ?? 0;
        case 'months': return a.months;
        case 'bank': return a.bank;
      }
    };
    return list.sort((x, y) => {
      const vx = sortValue(x), vy = sortValue(y);
      const cmp = typeof vx === 'string' ? vx.localeCompare(vy as string) : (vx as number) - (vy as number);
      return cmp * sort.dir;
    });
  }, [accounts, amount, type, months, query, earlyExitOnly, showExpired, sort, today]);

  // One line of the calculation: label, signed amount. `strong` marks the final result.
  const calcLine = (label: string, value: string, strong = false) => (
    <tr className={strong ? 'total' : undefined}><th scope="row">{label}</th><td>{value}</td></tr>
  );
  const calcTable = (title: string, lines: ReturnType<typeof calcLine>[], notes: string[] = []) => (
    <div className="calc"><h4>{title}</h4><table><tbody>{lines}</tbody></table>
      {notes.map(n => <p key={n} className="muted">* {n}</p>)}</div>
  );
  const calcPanel = (a: Account, r: Result) => {
    const rate = a.gross_rate ?? 0;
    const stampLabel = !a.stamp_duty ? t.calc.noStamp
      : a.stamp_fixed_eur != null
        ? (amount > STAMP_FIXED_MIN_AMOUNT ? t.calc.stampFixed : format(t.calc.stampBelowMin, { amount: eur.format(STAMP_FIXED_MIN_AMOUNT) }))
      : format(t.calc.stampPct, { pct: pct.format(STAMP_PCT_DISPLAY) });
    const capped = a.max_amount != null && amount > a.max_amount;
    const common = (gross: number, tax: number, stampTotal: number, net: number, stampText?: string, marked = false) => [
      calcLine(capped ? t.calc.baseCapped : t.calc.base, eur2.format(r.base)),
      calcLine(format(t.calc.gross, { rate: pct.format(rate) }), `+ ${eur2.format(gross)}`),
      calcLine(format(t.calc.tax, { tax: TAX * 100 }), `− ${eur2.format(tax)}`),
      calcLine(marked ? `${stampLabel} *` : stampLabel, stampText ?? `− ${eur2.format(stampTotal)}`),
      calcLine(t.calc.net, eur2.format(net), true),
    ];
    const timesText = (n: number) => (n === 0 ? `− ${eur2.format(0)}` : `− ${format(t.calc.stampTimes, { times: stampCountFmt.format(n), unit: eur2.format(r.stampAnnual) })} = ${eur2.format(r.stampMaturity)}`);
    return (
      <div className="calc-grid">
        {calcTable(t.calc.annualTitle, common(r.grossAnnual, r.taxAnnual, r.stampAnnual, r.annual))}
        {calcTable(format(t.calc.maturityTitle, { days: a.days }), common(r.grossMaturity, r.taxMaturity, r.stampMaturity, r.maturity, r.stampAnnual > 0 ? timesText(a.stamp_count) : undefined, r.stampAnnual > 0),
          r.stampAnnual > 0 ? [
            ...(Number.isInteger(a.stamp_count) ? [] : [format(t.calc.stampNote, { times: stampCountFmt.format(a.stamp_count) })]),
            t.calc.stampTiming,
          ] : [])}
      </div>
    );
  };

  const sortableHeader = (key: SortKey, label: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => setSort(s => ({ key, dir: s.key === key ? (-s.dir as SortDir) : -1 }))}>
        {label} {sort.key === key ? (sort.dir === 1 ? '▲' : '▼') : ''}
      </button>
    </th>
  );

  const resultsLabel = format(plural.select(rows.length) === 'one' ? t.resultsOne : t.resultsOther, { n: rows.length });

  return (
    <section>
      <form className="filters" onSubmit={e => e.preventDefault()}>
        <label>{t.filters.amount}
          <input type="number" min={1000} step={1000} value={amount}
            onChange={e => setAmount(Math.max(0, Number(e.target.value)))} />
        </label>
        <label>{t.filters.type}
          <select value={type} onChange={e => setType(e.target.value as 'all' | AccountType)}>
            <option value="all">{t.filters.all}</option>
            {(Object.keys(t.types) as AccountType[]).map(k => <option key={k} value={k}>{t.types[k]}</option>)}
          </select>
        </label>
        <label>{t.filters.duration}
          <select value={months} onChange={e => setMonths(e.target.value === 'all' ? 'all' : Number(e.target.value))}>
            <option value="all">{t.filters.allDurations}</option>
            {durations.map(m => <option key={m} value={m}>{durationLabel(m)}</option>)}
          </select>
        </label>
        <label>{t.filters.searchBank}
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t.filters.searchPlaceholder} />
        </label>
        <label className="check"><input type="checkbox" checked={earlyExitOnly} onChange={e => setEarlyExitOnly(e.target.checked)} /> {t.filters.earlyExitOnly}</label>
        <label className="check"><input type="checkbox" checked={showExpired} onChange={e => setShowExpired(e.target.checked)} /> {t.filters.showExpired}</label>
      </form>

      {dataAgeDays >= STALE_AFTER_DAYS && <p className="stale" role="note">{format(t.staleData, { n: dataAgeDays })}</p>}
      <p className="count" role="status">{resultsLabel}</p>

      <div className="table-wrap">
        <table>
          <thead><tr>
            {sortableHeader('bank', t.columns.bank)}<th scope="col">{t.columns.type}</th>
            {sortableHeader('months', t.columns.duration)}{sortableHeader('gross', t.columns.grossRate)}
            <th scope="col">{t.columns.stamp}</th>
            {sortableHeader('annual', t.columns.netAnnual)}{sortableHeader('maturity', t.columns.netMaturity)}
            <th scope="col"><span className="sr-only">{t.columns.details}</span></th>
          </tr></thead>
          <tbody>
            {rows.map(({ account: a, index, result: r }) => (
              <Fragment key={index}>
                <tr onClick={() => setOpenRow(openRow === index ? null : index)} className="row">
                  <td><strong>{a.bank}</strong><br /><span className="muted">{a.account}</span></td>
                  <td>{t.types[a.type]}{a.early_exit ? ` · ${t.earlyExit}` : ''}</td>
                  <td>{durationLabel(a.months)}</td>
                  <td>{pct.format(a.gross_rate ?? 0)}%</td>
                  <td>{r.stampAnnual > 0
                    ? <span className="badge stamp" title={t.stamp.title}>{format(t.stamp.perYear, { amount: eur.format(r.stampAnnual) })}</span>
                    : <span className="badge nostamp">{t.stamp.none}</span>}</td>
                  <td><strong>{eur.format(r.annual)}</strong><br /><span className="muted">{pct.format(r.netRate)}%</span></td>
                  <td>{eur.format(r.maturity)}</td>
                  <td>
                    <button type="button" className="toggle" aria-expanded={openRow === index}
                      aria-label={openRow === index ? t.hideCalc : t.showCalc} title={openRow === index ? t.hideCalc : t.showCalc}
                      onClick={e => { e.stopPropagation(); setOpenRow(openRow === index ? null : index); }}>
                      {openRow === index ? '▾' : '▸'}
                    </button>
                  </td>
                </tr>
                {openRow === index && (
                  <tr className="detail"><td colSpan={8}>
                    {calcPanel(a, r)}
                    <p>{a.notes ?? t.detail.noNotes}</p>
                    <p className="muted">
                      {[
                        a.interest_paid === 'advance' ? t.detail.interestAdvance : t.detail.interestArrears,
                        a.max_amount ? format(t.detail.cap, { amount: eur.format(a.max_amount) }) : null,
                        a.promo_end ? format(t.detail.promoUntil, { date: fmtDate(a.promo_end) }) : null,
                        format(t.detail.infoSheet, { date: fmtDate(a.info_sheet_date) }),
                      ].filter(Boolean).join(' · ')}
                    </p>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
