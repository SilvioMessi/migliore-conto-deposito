// Run the website's own yield formula (src/lib/calc.ts) on a snapshot, so tests exercise the real code.
// Usage: node tools/compute_yields.mjs data/snapshots/20261126.json 50000   -> JSON array of {annual, maturity}
import { readFileSync } from 'node:fs';
import { compute } from '../src/lib/calc.ts';

const [file, amount] = process.argv.slice(2);
const { accounts } = JSON.parse(readFileSync(file, 'utf-8'));
const results = accounts.map(a => {
  const { annual, maturity } = compute(a, Number(amount));
  return { annual, maturity };
});
console.log(JSON.stringify(results));
