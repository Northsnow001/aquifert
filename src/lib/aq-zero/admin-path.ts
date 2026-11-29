/** The admin path through a price week, and the checks on a supplier reply. */

export type ReplyCheck = "unmatched" | "no_price" | "far_below" | "far_above" | "location_missing" | "location_differs";

export const REPLY_CHECK_LABEL: Record<ReplyCheck, string> = {
  unmatched: "Unmatched supplier",
  no_price: "No price",
  far_below: "Far below other replies",
  far_above: "Far above other replies",
  location_missing: "Location missing",
  location_differs: "Location differs",
};

type Reply = {
  id: string;
  productLabel: string;
  unitPrice: number | null;
  location: string;
  unmatched: boolean;
  currency: string;
};

export function replyChecks(quote: Reply, peers: Reply[], alertPercent: number): ReplyCheck[] {
  const checks: ReplyCheck[] = [];
  if (quote.unmatched) checks.push("unmatched");
  if (quote.unitPrice == null || quote.unitPrice <= 0) checks.push("no_price");
  if (!quote.location.trim()) checks.push("location_missing");
  const same = peers.filter((peer) =>
    peer.id !== quote.id
    && peer.productLabel.trim().toLowerCase() === quote.productLabel.trim().toLowerCase()
    && peer.currency.trim().toUpperCase() === quote.currency.trim().toUpperCase()
    && peer.unitPrice != null
    && peer.unitPrice > 0,
  );
  if (quote.unitPrice != null && quote.unitPrice > 0 && same.length) {
    const prices = same.map((peer) => peer.unitPrice ?? 0).sort((a, b) => a - b);
    const middle = prices[Math.floor((prices.length - 1) / 2)];
    if (middle > 0) {
      const move = ((quote.unitPrice - middle) / middle) * 100;
      if (move <= -alertPercent) checks.push("far_below");
      if (move >= alertPercent) checks.push("far_above");
    }
    const locations = same.map((peer) => peer.location.trim().toLowerCase()).filter(Boolean);
    const here = quote.location.trim().toLowerCase();
    if (here && locations.length && !locations.includes(here)) checks.push("location_differs");
  }
  return checks;
}

export function replyWindow(submittedAt: string | null, hours: number, now = new Date()) {
  if (!submittedAt) return "No request time is stored.";
  const end = new Date(submittedAt).getTime() + hours * 60 * 60 * 1000;
  if (!Number.isFinite(end)) return "No request time is stored.";
  const left = end - now.getTime();
  if (left <= 0) return "The reply window has passed.";
  const wholeHours = Math.floor(left / (60 * 60 * 1000));
  const minutes = Math.floor((left % (60 * 60 * 1000)) / 60000);
  return `${wholeHours}h ${minutes}m left to reply`;
}

export function nextAdminStep(input: { weekOpen: boolean; received: number; accepted: number; live: number }) {
  if (!input.weekOpen) return { href: "/admin/aq-zero/weeks", label: "Open a price week", detail: "No price week is open." };
  if (input.received > 0) return { href: "/admin/aq-zero/supplier-prices", label: "Check supplier prices", detail: `${input.received} ${input.received === 1 ? "reply needs" : "replies need"} a check.` };
  if (input.accepted > 0 && input.live === 0) return { href: "/admin/aq-zero/publish", label: "Review and publish", detail: "Accepted prices are waiting to be published." };
  if (input.live > 0) return { href: "/admin/aq-zero/prices", label: "Published prices", detail: `${input.live} live ${input.live === 1 ? "price is" : "prices are"} on the subscriber board.` };
  return { href: "/admin/aq-zero/weeks", label: "Send the WeChat price request", detail: "The week is open and no reply has arrived." };
}
