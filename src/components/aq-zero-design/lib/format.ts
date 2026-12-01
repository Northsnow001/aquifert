/** Formatting helpers. Weights are metric tonnes (MT); prices are USD per MT. */

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const twoDp = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatNumber = (n: number): string => whole.format(n);
export const formatMoney2 = (n: number): string => twoDp.format(n);

export type ChangeTone = 'up' | 'down' | 'flat';

export function changeTone(change: number): ChangeTone {
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'flat';
}

/** "▲ +4 w/w", "▼ -6 w/w" or "◆ Unchanged". */
export function formatChange(change: number, short = false): string {
  if (change === 0) return short ? '◆ 0' : '◆ Unchanged';
  const text = change > 0 ? `▲ +${change}` : `▼ ${change}`;
  return short ? text : `${text} w/w`;
}

/** Parse a typed amount ("1,234.50") into a number; empty or invalid counts as 0. */
export function parseAmount(value: string): number {
  const n = parseFloat(value.replace(/,/g, ''));
  return Number.isNaN(n) ? 0 : n;
}

export function pluralise(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
