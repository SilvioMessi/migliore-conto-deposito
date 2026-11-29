import { Fragment, useMemo, useState } from 'react';
import { compute, isExpired, type Account, type AccountType } from '../lib/calc';
import type { Dictionary } from '../i18n/it';
import { format } from '../i18n';

type SortKey = 'annual' | 'maturity' | 'gross' | 'months' | 'bank';
type SortDir = 1 | -1;

interface Props {
  accounts: Account[];
  updated: string;
  t: Dictionary['table'];
  numberLocale: string;
}

export default function AccountsTable({ accounts, updated, t, numberLocale }: Props) {
  const eur = useMemo(() => new Intl.NumberFormat(numberLocale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }), [numberLocale]);
  const pct = useMemo(() => new Intl.NumberFormat(numberLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), [numberLocale]);
  const plural = useMemo(() => new Intl.PluralRules(numberLocale), [numberLocale]);
  const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString(numberLocale) : '—');
  const durationLabel = (months: number) => (months === 0 ? t.duration.free : format(t.duration.months, { n: months }));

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
        (showExpired || !isExpired(a, updated)) &&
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
  }, [accounts, amount, type, months, query, earlyExitOnly, showExpired, sort, updated]);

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

      <p className="count" role="status">{resultsLabel}</p>

      <div className="table-wrap">
        <table>
          <thead><tr>
            {sortableHeader('bank', t.columns.bank)}<th scope="col">{t.columns.type}</th>
            {sortableHeader('months', t.columns.duration)}{sortableHeader('gross', t.columns.grossRate)}
            {sortableHeader('annual', t.columns.netAnnual)}{sortableHeader('maturity', t.columns.netMaturity)}
          </tr></thead>
          <tbody>
            {rows.map(({ account: a, index, result: r }) => (
              <Fragment key={index}>
                <tr onClick={() => setOpenRow(openRow === index ? null : index)} className="row">
                  <td><strong>{a.bank}</strong><br /><span className="muted">{a.account}</span></td>
                  <td>{t.types[a.type]}{a.early_exit ? ` · ${t.earlyExit}` : ''}</td>
                  <td>{durationLabel(a.months)}</td>
                  <td>{pct.format(a.gross_rate ?? 0)}%</td>
                  <td><strong>{eur.format(r.annual)}</strong><br /><span className="muted">{pct.format(r.netRate)}%</span></td>
                  <td>{eur.format(r.maturity)}</td>
                </tr>
                {openRow === index && (
                  <tr className="detail"><td colSpan={6}>
                    <p>{a.notes ?? t.detail.noNotes}</p>
                    <p className="muted">
                      {[
                        a.interest_paid === 'advance' ? t.detail.interestAdvance : t.detail.interestArrears,
                        a.stamp_duty ? t.detail.stampClient : t.detail.stampBank,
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
