/** Formatting helpers. Weights are metric tonnes (MT); money is USD. */

const usd = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

export function formatUSD(amount: number): string {
  return `USD ${usd.format(amount)}`;
}

export function formatPricePerMT(amount: number): string {
  return `USD ${whole.format(amount)} / MT`;
}

export function formatMT(tonnes: number): string {
  return `${whole.format(tonnes)} MT`;
}

/** Trade references are always shown in capitals, e.g. RFQ#105. */
export function formatRef(ref: string): string {
  return ref.toUpperCase();
}

export function pluralise(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
