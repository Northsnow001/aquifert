/** Fertiliser prices are stored as integer minor units (cents) and shown as "USD 412.50 / t". */

const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);

export function minorFactor(currency: string) {
  return ZERO_DECIMAL.has(currency.trim().toUpperCase()) ? 1 : 100;
}

export function toMinor(major: number, currency: string) {
  if (!Number.isFinite(major)) return 0;
  return Math.round(major * minorFactor(currency));
}

export function fromMinor(minor: number, currency: string) {
  return minor / minorFactor(currency);
}

export function formatTonnePrice(minor: number, currency: string) {
  const code = currency.trim().toUpperCase() || "USD";
  const digits = minorFactor(code) === 1 ? 0 : 2;
  const amount = new Intl.NumberFormat("en-GB", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(fromMinor(minor, code));
  return `${code} ${amount} / t`;
}

export type PriceMove = {
  direction: "up" | "down" | "flat";
  words: "up" | "down" | "no change";
  amountMinor: number;
  percent: number;
};

export function priceMove(currentMinor: number, previousMinor: number | null): PriceMove {
  if (previousMinor == null || currentMinor === previousMinor) {
    return { direction: "flat", words: "no change", amountMinor: 0, percent: 0 };
  }
  const amountMinor = currentMinor - previousMinor;
  const percent = previousMinor === 0 ? 0 : (amountMinor / previousMinor) * 100;
  return {
    direction: amountMinor > 0 ? "up" : "down",
    words: amountMinor > 0 ? "up" : "down",
    amountMinor,
    percent,
  };
}
