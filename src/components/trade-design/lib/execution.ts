import type { BadgeTone } from '@/components/trade-design/ui/badge';
import type { CertificateState, CertificateType, CopyStatus, ExecutionDocument, ExecutionTrade } from '@/components/trade-design/types';

export const COPY_STATUS_META: Record<CopyStatus, { label: string; tone: BadgeTone; icon: string }> = {
  sent: { label: 'Sent', tone: 'green', icon: '✓' },
  accepted: { label: 'Accepted', tone: 'green', icon: '✓' },
  received: { label: 'Received', tone: 'green', icon: '↓' },
  ready: { label: 'Ready to send', tone: 'blue', icon: '→' },
  draft: { label: 'Draft', tone: 'amber', icon: '✎' },
  waiting: { label: 'Waiting', tone: 'amber', icon: '⧗' },
  requested: { label: 'Requested', tone: 'orange', icon: '↻' },
  after_loading: { label: 'After loading', tone: 'neutral', icon: '…' },
  not_for_party: { label: 'Not for them', tone: 'neutral', icon: '🔒' },
  not_needed: { label: 'Not needed', tone: 'neutral', icon: '—' },
};

export function certificateState(trade: Pick<ExecutionTrade, 'approved' | 'uploaded'>, type: CertificateType): CertificateState {
  if (trade.approved[type]) return 'approved';
  if (trade.uploaded[type]) return 'to_review';
  return 'not_uploaded';
}

/** The buyer copy of a certificate depends on the Aquifert copy being approved. */
export function buyerCopyOf(doc: ExecutionDocument, trade: Pick<ExecutionTrade, 'approved' | 'uploaded'>): ExecutionDocument['buyerCopy'] {
  if (!doc.certificate) return doc.buyerCopy;
  const state = certificateState(trade, doc.certificate);
  if (state === 'approved') return { status: 'ready', note: 'Aquifert copy approved' };
  if (state === 'to_review') return { status: 'waiting', note: 'Aquifert copy to review' };
  return { status: 'waiting', note: 'Not uploaded yet' };
}

/**
 * Why a document cannot be shown in the buyer's app, or null when it may be switched on.
 * TODO: the API must enforce exactly the same rules.
 */
export function visibilityLock(doc: ExecutionDocument, trade: Pick<ExecutionTrade, 'approved' | 'uploaded'>): string | null {
  const buyer = buyerCopyOf(doc, trade);
  if (buyer.status === 'not_for_party' || buyer.status === 'not_needed') return 'Supplier-only document';
  if (doc.certificate && certificateState(trade, doc.certificate) !== 'approved') return 'Approve the Aquifert copy first';
  if (buyer.status === 'after_loading') return 'Not issued yet';
  return null;
}

export type SendRecipient = 'buyer' | 'supplier';

/** A document can be attached for a recipient only when their copy exists and is safe for them. */
export function sendableFor(doc: ExecutionDocument, recipient: SendRecipient, trade: Pick<ExecutionTrade, 'approved' | 'uploaded'>) {
  const copy = recipient === 'buyer' ? buyerCopyOf(doc, trade) : doc.supplierCopy;
  const ok = ['ready', 'sent', 'accepted'].includes(copy.status);
  const blocked = copy.status === 'not_for_party';
  return { copy, ok, blocked };
}
