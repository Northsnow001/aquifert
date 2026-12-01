import { Plus } from 'lucide-react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Field, Input, Textarea } from '@/components/trade-design/ui/input';
import type { FirmOfferDraft } from '@/components/trade-design/types';

/** Buyer-only attachments and the email that carries the firm offer. */
export function FirmOfferPackEmail({ draft }: { draft: FirmOfferDraft }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div>
        <p className="text-eyebrow uppercase text-ink-muted">Pack files · buyer only</p>
        <p className="mt-1 text-[13px] text-ink-muted">PDF or image, 4 MB each. These go with the firm offer email. Never upload supplier cost sheets.</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {draft.packFiles.map((file) => (
            <li key={file}>
              <Badge tone="slate" className="px-3 py-1.5 text-[13px]">{file}</Badge>
            </li>
          ))}
          <li>
            {/* TODO: upload to private storage with type and size checks. */}
            <Button variant="secondary" size="sm"><Plus />Add file</Button>
          </li>
        </ul>
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-eyebrow uppercase text-ink-muted">Email to the buyer</p>
        <Field label="Subject" htmlFor="fo-subject"><Input id="fo-subject" className="font-mono text-[13px]" defaultValue={draft.subject} /></Field>
        <Field label="Personal note" htmlFor="fo-note"><Textarea id="fo-note" className="min-h-[80px]" defaultValue={draft.personalNote} /></Field>
      </div>
    </div>
  );
}
