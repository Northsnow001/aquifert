import type { ReplyFlag, SupplierReply } from '@/components/aq-zero-design/types';

/**
 * Automatic checks on a weekly WeChat reply, as in the design:
 * - supplier not matched; no price read (price 0);
 * - far below other replies (under half the middle price for that product);
 * - far above (over 1.5 × the middle price, only with 3 or more replies to compare);
 * - location differs from the message, or location not read.
 * TODO: run the same checks on the server and store them with the reply.
 */
export function medianByProduct(replies: SupplierReply[]): Record<string, { median: number; count: number }> {
  const byProduct: Record<string, number[]> = {};
  replies.forEach((r) => {
    if (r.price > 0 && r.id.startsWith('r')) (byProduct[r.product] ??= []).push(r.price);
  });
  const out: Record<string, { median: number; count: number }> = {};
  Object.entries(byProduct).forEach(([product, prices]) => {
    const v = [...prices].sort((a, b) => a - b);
    const mid = Math.floor(v.length / 2);
    const median = v.length % 2 ? (v[mid] ?? 0) : ((v[mid - 1] ?? 0) + (v[mid] ?? 0)) / 2;
    out[product] = { median, count: v.length };
  });
  return out;
}

export function replyFlags(reply: SupplierReply, stats: Record<string, { median: number; count: number }>): ReplyFlag[] {
  const flags: ReplyFlag[] = [];
  const s = stats[reply.product];
  if (!reply.supplier) flags.push({ label: 'Supplier not matched', why: 'We could not tie this WeChat contact to a supplier record. Pick one below.', tone: 'orange' });
  if (reply.price === 0) {
    flags.push({ label: 'No price read', why: 'The message was empty or had no price we could read.', tone: 'red' });
  } else if (s && reply.price < s.median * 0.5) {
    flags.push({ label: 'Far below other replies', why: `Less than half the middle ${reply.product} price this week (USD ${s.median}). Check it is a full price.`, tone: 'red' });
  } else if (s && s.count >= 3 && reply.price > s.median * 1.5) {
    flags.push({ label: 'Far above other replies', why: `More than 1.5 times the middle ${reply.product} price this week (USD ${s.median}).`, tone: 'red' });
  }
  if (reply.location && reply.messageLocation && reply.location !== reply.messageLocation) {
    flags.push({ label: 'Location differs', why: `We read ${reply.location} but the message says ${reply.messageLocation}.`, tone: 'amber' });
  }
  if (!reply.location && reply.messageLocation) {
    flags.push({ label: 'Location not read', why: `The message mentions ${reply.messageLocation}. Add it below.`, tone: 'amber' });
  }
  return flags;
}

/** Flags shown in the table (the "not matched" one has its own column). */
export const tableFlags = (flags: ReplyFlag[]): ReplyFlag[] => flags.filter((f) => f.label !== 'Supplier not matched');
