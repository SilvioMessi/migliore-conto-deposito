export type AccountType = 'fixed' | 'free' | 'semi_free';

export interface Account {
  bank: string; account: string; type: AccountType; early_exit: boolean;
  months: number; days: number; interest_paid: 'arrears' | 'advance'; capitalization: string;
  gross_rate: number | null; max_amount: number | null; min_amount: number | null;
  stamp_duty: boolean; stamp_fixed_eur: number | null; stamp_count: number;
  promo_end: string | null; info_sheet_date: string | null; notes: string | null;
}

export const TAX = 0.26;        // substitute tax on interest
export const STAMP_PCT = 0.002; // annual stamp duty on deposits
// The fixed stamp duty of current accounts is due only above this balance, as in the spreadsheet.
export const STAMP_FIXED_MIN_AMOUNT = 5000;

export interface Result {
  annual: number; maturity: number; netRate: number;
  // Intermediate steps, shown to the user to explain the figures above.
  base: number;           // amount the rate applies to (capped by max_amount)
  grossAnnual: number;    // yearly interest before tax
  taxAnnual: number;      // substitute tax on the yearly interest
  stampAnnual: number;    // stamp duty charged per year (0 when the bank pays it)
  grossMaturity: number;  // interest over the whole term before tax
  taxMaturity: number;
  stampMaturity: number;  // stamp duty over the whole term (stamp_count charges)
}

/** Recompute net yield for a given amount, reproducing the spreadsheet's logic. */
export function compute(a: Account, amount: number): Result {
  const g = (a.gross_rate ?? 0) / 100;
  const base = a.max_amount ? Math.min(amount, a.max_amount) : amount;
  const stampUnit = a.stamp_fixed_eur != null
    ? (amount > STAMP_FIXED_MIN_AMOUNT ? a.stamp_fixed_eur : 0)
    : (a.stamp_duty ? amount * STAMP_PCT : 0);
  const stampAnnual = a.stamp_duty ? stampUnit : 0;
  const stampMaturity = a.stamp_count * stampUnit;
  const grossAnnual = base * g;
  const grossMaturity = grossAnnual * (a.days / 365);
  const annual = grossAnnual * (1 - TAX) - stampAnnual;
  const maturity = grossMaturity * (1 - TAX) - stampMaturity;
  return {
    annual, maturity, netRate: amount > 0 ? (annual / amount) * 100 : 0,
    base, grossAnnual, taxAnnual: grossAnnual * TAX, stampAnnual,
    grossMaturity, taxMaturity: grossMaturity * TAX, stampMaturity,
  };
}

export const isExpired = (a: Account, today: string) => !!a.promo_end && a.promo_end < today;
