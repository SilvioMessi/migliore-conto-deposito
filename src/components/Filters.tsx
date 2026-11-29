import { useState } from 'react';
import type { AccountType } from '../lib/calc';
import { AMOUNT_MIN, SLIDER_STEPS, amountToPosition, positionToAmount, scaleMaxFor } from '../lib/amountScale';
import type { Dictionary } from '../i18n/it';

export interface FilterState {
  amount: number;
  types: AccountType[];
  /** Indexes into the sorted list of available terms: both ends included. */
  durationRange: [number, number];
  query: string;
  earlyExitOnly: boolean;
  showExpired: boolean;
}

interface Props {
  state: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
  durations: number[];
  durationLabel: (months: number) => string;
  formatAmount: (n: number) => string;
  t: Dictionary['table'];
}

const TYPE_ORDER: AccountType[] = ['fixed', 'semi_free', 'free'];

export default function Filters({ state, onChange, durations, durationLabel, formatAmount, t }: Props) {
  const [editingAmount, setEditingAmount] = useState(false);
  // Upper end of the amount slider: grows when a larger amount is typed, and shrinks back once typing is done.
  const [scaleMax, setScaleMax] = useState(() => scaleMaxFor(state.amount));
  const last = durations.length - 1;
  const [from, to] = state.durationRange;
  const advancedActive = [state.query.trim() !== '', state.earlyExitOnly, state.showExpired].filter(Boolean).length;

  const finishEditing = () => {
    setEditingAmount(false);
    setScaleMax(scaleMaxFor(state.amount));
  };
  const toggleType = (k: AccountType) => {
    const on = state.types.includes(k);
    if (on && state.types.length === 1) return; // at least one type stays selected
    onChange({ types: on ? state.types.filter(x => x !== k) : [...state.types, k] });
  };
  const pct = (i: number) => (last > 0 ? (i / last) * 100 : 0);

  return (
    <form className="filters" onSubmit={e => e.preventDefault()}>
      <div className="filter">
        <div className="filter-head">
          <label htmlFor="amount-slider">{t.filters.amount}</label>
          {editingAmount ? (
            <input type="number" className="amount-input" min={0} step={1000} autoFocus value={state.amount} aria-label={t.filters.amount}
              onChange={e => {
                const amount = Math.max(0, Number(e.target.value));
                onChange({ amount });
                setScaleMax(max => Math.max(max, scaleMaxFor(amount)));
              }}
              onBlur={finishEditing}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Escape') finishEditing(); }} />
          ) : (
            <button type="button" className="value" title={t.filters.editAmount} onClick={() => setEditingAmount(true)}>
              {formatAmount(state.amount)} <span aria-hidden="true">✎</span><span className="sr-only">{t.filters.editAmount}</span>
            </button>
          )}
        </div>
        <input id="amount-slider" type="range" min={0} max={SLIDER_STEPS} step={1} value={amountToPosition(state.amount, scaleMax)}
          aria-valuetext={formatAmount(state.amount)}
          onChange={e => onChange({ amount: positionToAmount(Number(e.target.value), scaleMax) })} />
        <div className="scale"><span>{formatAmount(AMOUNT_MIN)}</span><span>{formatAmount(scaleMax)}</span></div>
      </div>

      <fieldset className="filter">
        <legend>{t.filters.type}</legend>
        <div className="chips">
          {TYPE_ORDER.map(k => (
            <button key={k} type="button" className="chip" aria-pressed={state.types.includes(k)} onClick={() => toggleType(k)}>
              {t.types[k]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="filter">
        <legend>{t.filters.duration}</legend>
        <div className="filter-head">
          <span className="value static">
            {from === 0 && to === last ? t.filters.durationAny : from === to ? durationLabel(durations[from]) : `${durationLabel(durations[from])} – ${durationLabel(durations[to])}`}
          </span>
        </div>
        {/* A thumb that reaches the other one pushes it along, so two thumbs on the same spot can never get stuck. */}
        <div className="dual">
          <div className="dual-track"><div className="dual-fill" style={{ left: `${pct(from)}%`, right: `${100 - pct(to)}%` }} /></div>
          <input type="range" min={0} max={last} step={1} value={from} aria-label={`${t.filters.duration}: ${t.filters.from}`}
            aria-valuetext={durationLabel(durations[from])}
            onChange={e => onChange({ durationRange: [Number(e.target.value), Math.max(to, Number(e.target.value))] })} />
          <input type="range" min={0} max={last} step={1} value={to} aria-label={`${t.filters.duration}: ${t.filters.to}`}
            aria-valuetext={durationLabel(durations[to])}
            onChange={e => onChange({ durationRange: [Math.min(from, Number(e.target.value)), Number(e.target.value)] })} />
        </div>
        <div className="scale"><span>{durationLabel(durations[0])}</span><span>{durationLabel(durations[last])}</span></div>
      </fieldset>

      <details className="advanced">
        <summary>{t.filters.advanced}{advancedActive > 0 ? ` (${advancedActive})` : ''}</summary>
        <div className="advanced-body">
          <label>{t.filters.searchBank}
            <input type="search" value={state.query} onChange={e => onChange({ query: e.target.value })} placeholder={t.filters.searchPlaceholder} />
          </label>
          <label className="switch"><span>{t.filters.earlyExitOnly}</span>
            <input type="checkbox" role="switch" checked={state.earlyExitOnly} onChange={e => onChange({ earlyExitOnly: e.target.checked })} />
            <span className="track" aria-hidden="true" /></label>
          <label className="switch"><span>{t.filters.showExpired}</span>
            <input type="checkbox" role="switch" checked={state.showExpired} onChange={e => onChange({ showExpired: e.target.checked })} />
            <span className="track" aria-hidden="true" /></label>
        </div>
      </details>
    </form>
  );
}
