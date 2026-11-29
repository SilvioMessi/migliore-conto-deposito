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

export interface Result { annual: number; maturity: number; netRate: number; }

/** Recompute net yield for a given amount, reproducing the spreadsheet's logic. */
export function compute(a: Account, amount: number): Result {
  const g = (a.gross_rate ?? 0) / 100;
  const base = a.max_amount ? Math.min(amount, a.max_amount) : amount;
  const stampUnit = a.stamp_fixed_eur ?? (a.stamp_duty ? amount * STAMP_PCT : 0);
  const annual = base * g * (1 - TAX) - (a.stamp_duty ? stampUnit : 0);
  const maturity = base * g * (1 - TAX) * (a.days / 365) - a.stamp_count * stampUnit;
  return { annual, maturity, netRate: amount > 0 ? (annual / amount) * 100 : 0 };
}

export const isExpired = (a: Account, today: string) => !!a.promo_end && a.promo_end < today;
