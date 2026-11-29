/** AQ Zero price rules. The published price is the sum of the cost lines. No margin is added. */

export type CostKind = "PRODUCT" | "FREIGHT" | "INSURANCE" | "PORT_HANDLING" | "INSPECTION" | "FINANCE" | "DUTIES_TAXES" | "OTHER";

export type CostLine = { kind: CostKind; label: string; amountMinor: number };

export const COST_KINDS: { kind: CostKind; label: string }[] = [
  { kind: "PRODUCT", label: "Product cost" },
  { kind: "FREIGHT", label: "Freight" },
  { kind: "INSURANCE", label: "Insurance" },
  { kind: "PORT_HANDLING", label: "Port, handling and storage" },
  { kind: "INSPECTION", label: "Inspection and testing" },
  { kind: "FINANCE", label: "Finance and bank charges" },
  { kind: "DUTIES_TAXES", label: "Duties and taxes" },
  { kind: "OTHER", label: "Other" },
];

export function costTotal(lines: { amountMinor: number }[]) {
  return lines.reduce((sum, line) => sum + (Number.isFinite(line.amountMinor) ? line.amountMinor : 0), 0);
}

export type QuotePick = { id: string; unitMinor: number; status: string };

/** Default published product cost is the lowest accepted supplier price. */
export function lowestAccepted(quotes: QuotePick[]) {
  const accepted = quotes.filter((quote) => quote.status === "firm" && quote.unitMinor > 0);
  accepted.sort((a, b) => a.unitMinor - b.unitMinor);
  return accepted[0] ?? null;
}

export function priceFlags(input: {
  unitMinor: number | null;
  lastMinor: number | null;
  currency: string;
  defaultCurrency: string;
  basis: string;
  location: string;
  validUntil: string | null;
  weekValidUntil: string | null;
  confidence: number | null;
  alertPercent: number;
}) {
  const flags: string[] = [];
  if (input.lastMinor != null && input.lastMinor > 0 && input.unitMinor != null && input.unitMinor > 0) {
    const move = Math.abs((input.unitMinor - input.lastMinor) / input.lastMinor) * 100;
    if (move > input.alertPercent) flags.push("big_move");
  }
  if (input.currency.trim().toUpperCase() !== input.defaultCurrency.trim().toUpperCase()) flags.push("currency");
  if (!input.basis.trim()) flags.push("missing_basis");
  if (!input.location.trim()) flags.push("missing_location");
  if (input.validUntil && input.weekValidUntil && new Date(input.validUntil).getTime() < new Date(input.weekValidUntil).getTime()) {
    flags.push("short_validity");
  }
  if (input.confidence != null && input.confidence < 0.6) flags.push("low_confidence");
  return flags;
}

export type PublishLine = {
  included: boolean;
  priceMinor: number | null;
  currency: string;
  validUntil: string | null;
  flagged: boolean;
};

export function publishBlockers(lines: PublishLine[], now: Date, flagsConfirmed: boolean) {
  const blocks: string[] = [];
  let flagged = false;
  for (const line of lines) {
    if (!line.included) continue;
    if (line.priceMinor == null || line.priceMinor <= 0) blocks.push("Every included line needs a price greater than zero.");
    if (!line.currency.trim()) blocks.push("Every included line needs a currency.");
    if (!line.validUntil || new Date(line.validUntil).getTime() <= now.getTime()) blocks.push("Valid until must be in the future.");
    if (line.flagged) flagged = true;
  }
  if (flagged && !flagsConfirmed) blocks.push("Tick that you have checked the flagged prices.");
  return [...new Set(blocks)];
}

export type AqzAccess = "active" | "past_due" | "none";

/** Existing AQ Zero members (enterprise) keep access until a Stripe status says otherwise. */
export function aqzAccess(input: { plan: string; status?: string | null; suspended?: boolean }): AqzAccess {
  if (input.suspended || input.status === "canceled") return "none";
  if (input.status === "past_due") return "past_due";
  if (input.status === "active" || input.plan === "enterprise") return "active";
  return "none";
}

export function canBuy(access: AqzAccess, priceStatus: string, validUntil: string | null, now: Date) {
  if (access !== "active") return false;
  if (priceStatus !== "LIVE") return false;
  if (!validUntil || new Date(validUntil).getTime() <= now.getTime()) return false;
  return true;
}

export function isLateSubmission(receivedAt: Date, deadlineAt: Date | null) {
  if (!deadlineAt) return false;
  return receivedAt.getTime() > deadlineAt.getTime();
}
