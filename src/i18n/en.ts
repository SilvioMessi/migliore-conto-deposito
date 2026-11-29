import type { Dictionary } from './it';

export const en: Dictionary = {
  htmlLang: 'en',
  numberLocale: 'en-GB',
  languageName: 'English',
  switchTo: { label: 'Italiano', title: 'Passa all’italiano' },
  theme: { toDark: 'Switch to dark theme', toLight: 'Switch to light theme' },
  meta: {
    title: '{site}: compare Italian deposit account rates and net yields',
    description:
      'Compare Italian deposit accounts and interest-bearing current accounts: net yield for your amount, term, early withdrawal and stamp duty.',
  },
  header: {
    intro:
      'Compare Italian deposit account rates and see what they really earn on your amount, after tax and stamp duty.',
    updated: 'Data updated on {date}.',
  },
  footer: {
    source:
      'Data source: Excel sheet from the {forum} community, maintained on a voluntary basis by {curator}. Independent site, not affiliated.',
    disclaimer:
      'Information is indicative and is not financial advice: always check the data against the bank’s information sheet. Yields are computed with a {tax}% substitute tax and {stamp}% stamp duty.',
  },
  table: {
    filters: {
      amount: 'Amount',
      editAmount: 'Edit the amount',
      type: 'Type',
      duration: 'Term',
      durationAny: 'Any term',
      from: 'from',
      to: 'to',
      advanced: 'Advanced filters',
      searchBank: 'Search bank',
      searchPlaceholder: 'e.g. Illimity',
      earlyExitOnly: 'Early withdrawal allowed only',
      showExpired: 'Show expired promos',
    },
    types: { fixed: 'Fixed term', free: 'Free', semi_free: 'Semi-free' },
    duration: { free: 'Free', months: '{n} months' },
    resultsOne: '{n} offer found',
    resultsOther: '{n} offers found',
    columns: {
      bank: 'Bank / account',
      type: 'Type',
      duration: 'Term',
      grossRate: 'Gross rate',
      netAnnual: 'Net per year',
      netMaturity: 'Net at maturity',
      stamp: 'Stamp duty',
      details: 'Calculation',
    },
    stamp: { none: 'No', perYear: '{amount}/year', title: 'Stamp duty paid by the customer: it lowers the net yield' },
    staleData: 'This data is {n} days old: rates and promotions may have changed. Always check on the bank’s website.',
    showCalc: 'Show the calculation',
    hideCalc: 'Hide the calculation',
    calc: {
      annualTitle: 'Over one year',
      maturityTitle: 'At maturity ({days} days)',
      base: 'Amount the rate applies to',
      baseCapped: 'Amount the rate applies to (limited by the cap)',
      gross: 'Gross interest ({rate}%)',
      tax: 'Substitute tax ({tax}%)',
      stampPct: 'Stamp duty ({pct}% of the amount)',
      stampFixed: 'Stamp duty (fixed amount)',
      stampBelowMin: 'Stamp duty (not due up to {amount})',
      stampTimes: '{times} × {unit}',
      noStamp: 'Stamp duty (paid by the bank)',
      stampNote: 'The number of charges ({times}) is not whole because the stamp duty is calculated in proportion to the length of the deposit.',
      stampTiming: 'The actual stamp duty depends on the bank and on when it closes the account statement (often 31 December): the figure shown is an estimate and may differ, especially for short deposits opened close to the end of the year.',
      net: 'Net',
    },
    earlyExit: 'early withdrawal',
    detail: {
      noNotes: 'No notes.',
      interestArrears: 'Interest paid in arrears',
      interestAdvance: 'Interest paid in advance',
      cap: 'cap {amount}',
      promoUntil: 'promo until {date}',
      infoSheet: 'information sheet dated {date}',
    },
  },
};
