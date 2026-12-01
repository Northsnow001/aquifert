import { useState } from 'react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/trade-design/ui/dialog';
import type { DeskTrade, FirmOfferDraft } from '@/components/trade-design/types';
import { FirmOfferChecks } from './FirmOfferChecks';
import { FirmOfferForm } from './FirmOfferForm';
import { FirmOfferLetter } from './FirmOfferLetter';
import { FirmOfferPackEmail } from './FirmOfferPackEmail';

/** Step 2 of Close trade: the firm offer, with checks, form, letter, pack and email. */
export function FirmOfferSection({ trade, draft }: { trade: DeskTrade; draft: FirmOfferDraft }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sent, setSent] = useState(false);

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div>
          <CardTitle className="text-eyebrow uppercase text-blue">2 · Firm offer</CardTitle>
          <CardDescription>Loaded from the offer. Edit it, check the email, then send. Supplier name and cost never appear.</CardDescription>
        </div>
        <Badge tone={sent ? 'blue' : 'amber'}>{sent ? 'Sent to buyer' : 'For review'}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <FirmOfferChecks checks={draft.checks} />
        <FirmOfferForm trade={trade} />
        <FirmOfferLetter letter={draft.letter} greeting={draft.personalNote} signedBy={draft.signedBy} />
        <FirmOfferPackEmail draft={draft} />
      </CardContent>
      <CardFooter className="justify-between">
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm">Reload letter</Button>
          <Button variant="ghost" size="sm">Save email draft</Button>
          <Button variant="ghost" size="sm">Send to my email</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="danger">Close request</Button>
          <Button variant="secondary">Back to negotiate</Button>
          <Button variant="secondary">Save offer</Button>
          <Button variant="blue" onClick={() => setConfirmOpen(true)} disabled={sent}>
            Send firm offer
          </Button>
        </div>
      </CardFooter>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send the firm offer to {trade.buyer.name}?</DialogTitle>
            <DialogDescription>
              It goes to {trade.buyer.email} with the letter and the buyer-only pack. There are still {draft.checks.length} checks flagged.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              variant="blue"
              onClick={() => {
                // TODO: POST /firm-offers/:id/send (server re-runs the checks, signs and emails the PDF).
                setSent(true);
                setConfirmOpen(false);
              }}
            >
              Send now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
