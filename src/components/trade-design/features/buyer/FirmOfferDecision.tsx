import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/trade-design/ui/dialog';
import type { BuyerFirmOffer } from '@/components/trade-design/types';

interface FirmOfferDecisionProps {
  offer: BuyerFirmOffer;
  accepted: boolean;
  onAccept: () => void;
  onAsk: () => void;
  onDecline?: () => void;
}

/** The buyer's decision on an open firm offer. Accepting moves the trade to execution at step 1. */
export function FirmOfferDecision({ offer, accepted, onAccept, onAsk, onDecline }: FirmOfferDecisionProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section aria-labelledby="offer-title" className="overflow-hidden rounded-card border-[1.5px] border-[#9CC3EC] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-line bg-blue-tint px-5 py-4">
        <div>
          <p className="text-eyebrow uppercase text-blue">Firm offer · your decision</p>
          <h2 id="offer-title" className="text-xl font-bold">Firm offer from Aquifert</h2>
        </div>
        <Badge tone="amber">Valid until {offer.validUntil}</Badge>
      </div>
      <div className="flex flex-wrap gap-6 px-5 py-5">
        <div className="min-w-[280px] flex-[2]">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
            {offer.terms.map((t) => (
              <div key={t.label}>
                <dt className="text-eyebrow uppercase text-ink-muted">{t.label}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold">{t.value}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Attachments">
            <li className="text-[13px] text-ink-muted">Attached:</li>
            {offer.attachments.map((a) => (
              <li key={a} className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-page px-2.5 py-1.5 text-[13px] font-semibold">
                <span className="text-[9px] font-extrabold text-red-text">PDF</span>{a}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex min-w-[260px] flex-1 flex-col gap-2.5">
          {accepted ? (
            <div role="status" className="rounded-[14px] bg-green-soft p-4 text-sm leading-relaxed text-green-deep">
              <p className="mb-1 flex items-center gap-2 text-base font-bold"><CheckCircle2 className="size-5" aria-hidden="true" />Accepted</p>
              The desk has been told and will send your proforma invoice and sales contract next. You’ll see them in Documents.
            </div>
          ) : (
            <>
              <Button variant="success" size="lg" onClick={() => setConfirming(true)}>Accept firm offer</Button>
              <Button variant="secondary" onClick={onAsk}>Ask the desk a question</Button>
              {/* TODO: POST decline with an optional reason. */}
              <Button variant="danger" onClick={onDecline}>Decline</Button>
              <p className="text-xs leading-relaxed text-ink-muted">
                Accepting confirms the price and terms above. The desk then sends your proforma invoice and sales contract, and the trade tracker starts at step 1.
              </p>
            </>
          )}
        </div>
      </div>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Accept this firm offer?</DialogTitle>
            <DialogDescription>You confirm the price and terms shown. This starts the trade.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button variant="success" onClick={() => { onAccept(); setConfirming(false); }}>Yes, accept</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
