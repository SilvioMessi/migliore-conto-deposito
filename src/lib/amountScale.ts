// Logarithmic scale for the amount slider: most people compare amounts between a few thousand and a few
// hundred thousand euros, so a linear slider would waste almost all of its length on huge amounts.
// The upper end is 1M by default and grows when the user types a larger amount.
export const AMOUNT_MIN = 1_000;
export const AMOUNT_MAX = 1_000_000;
export const SLIDER_STEPS = 1_000;

/** Round to a "nice" amount, coarser as the amount grows (1 500, 52 000, 235 000, 780 000, 2 350 000). */
const snap = (v: number) => {
  const step = v < 10_000 ? 500 : v < 100_000 ? 1_000 : v < 500_000 ? 5_000 : v < 1_000_000 ? 10_000 : 50_000;
  return Math.round(v / step) * step;
};

/** Upper end of the slider needed to show `amount`: 1M, or the amount rounded up to 2 significant digits. */
export const scaleMaxFor = (amount: number) => {
  if (amount <= AMOUNT_MAX) return AMOUNT_MAX;
  const unit = 10 ** (Math.floor(Math.log10(amount)) - 1);
  return Math.ceil(amount / unit) * unit;
};

export const positionToAmount = (position: number, max = AMOUNT_MAX) =>
  Math.min(max, Math.max(AMOUNT_MIN, snap(AMOUNT_MIN * Math.exp((position / SLIDER_STEPS) * Math.log(max / AMOUNT_MIN)))));

export const amountToPosition = (amount: number, max = AMOUNT_MAX) =>
  Math.round(Math.min(1, Math.max(0, Math.log(Math.max(amount, AMOUNT_MIN) / AMOUNT_MIN) / Math.log(max / AMOUNT_MIN))) * SLIDER_STEPS);
