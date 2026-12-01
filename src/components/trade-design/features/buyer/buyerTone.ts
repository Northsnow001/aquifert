import type { BadgeTone } from '@/components/trade-design/ui/badge';
import type { BuyerDocStatus, BuyerTrade, BuyerUpdate } from '@/components/trade-design/types';

/** Status pill tone for a buyer trade (by stage). */
export function tradeTone(trade: BuyerTrade): BadgeTone {
  if (trade.stage === 'trade_execution') return 'blue';
  return trade.offer ? 'amber' : 'neutral';
}

export const DOC_STATUS_META: Record<BuyerDocStatus, { label: string; tone: BadgeTone }> = {
  auto: { label: 'Auto-generated', tone: 'green' },
  accepted: { label: 'Accepted', tone: 'green' },
  new: { label: 'New', tone: 'blue' },
  needs_signature: { label: 'Needs your signature', tone: 'orange' },
};

export const UPDATE_TONE: Record<BuyerUpdate['tone'], BadgeTone> = {
  blue: 'blue',
  green: 'green',
  amber: 'amber',
  neutral: 'neutral',
  orange: 'orange',
};

export const UPDATE_DOT: Record<BuyerUpdate['tone'], string> = {
  blue: 'bg-blue',
  green: 'bg-green',
  amber: 'bg-[#D9A400]',
  neutral: 'bg-ink-faint',
  orange: 'bg-orange',
};

/** Where a trade link goes: the trade page, which shows the offer decision when one is open. */
export function tradeHref(trade: BuyerTrade): string {
  return `/hub/trade/${encodeURIComponent(trade.id)}`;
}
