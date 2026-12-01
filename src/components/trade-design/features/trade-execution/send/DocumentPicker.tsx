import { Check } from 'lucide-react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import { COPY_STATUS_META } from '@/components/trade-design/lib/execution';
import { cn } from '@/components/trade-design/cn';
import type { PartyCopy } from '@/components/trade-design/types';

export interface PickableDocument {
  id: string;
  name: string;
  copy: PartyCopy;
  ok: boolean;
  blocked: boolean;
}

interface DocumentPickerProps {
  recipientLabel: 'buyer' | 'supplier';
  documents: PickableDocument[];
  picked: Set<string>;
  onToggle: (id: string) => void;
}

/** Checklist of documents. Only documents safe for the recipient can be picked. */
export function DocumentPicker({ recipientLabel, documents, picked, onToggle }: DocumentPickerProps) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="block">
        <CardTitle className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-blue">Choose documents</CardTitle>
        <CardDescription>
          {recipientLabel === 'buyer'
            ? 'Only documents that are safe for the buyer can be picked. Supplier-cost documents are locked.'
            : 'Only documents meant for the supplier can be picked. Buyer-price documents are locked.'}
        </CardDescription>
      </CardHeader>
      <ul>
        {documents.map((doc) => {
          const on = doc.ok && picked.has(doc.id);
          const meta = COPY_STATUS_META[doc.copy.status];
          const note = doc.blocked ? `Not for the ${recipientLabel}: ${doc.copy.note.toLowerCase()}` : doc.copy.note;
          return (
            <li key={doc.id} className="border-b border-line-soft last:border-b-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={!doc.ok}
                onClick={() => onToggle(doc.id)}
                className={cn('flex min-h-touch w-full items-center gap-3 px-5 py-3 text-left', doc.ok ? 'hover:bg-surface-subtle' : 'cursor-not-allowed bg-surface-muted text-ink-subtle')}
              >
                <span className={cn('flex size-[22px] shrink-0 items-center justify-center rounded-md border-2', on ? 'border-blue bg-blue text-white' : doc.ok ? 'border-ink-faint' : 'border-line')} aria-hidden="true">
                  {on ? <Check className="size-3.5" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{doc.name}</span>
                  <span className="block text-xs text-ink-muted">{note}</span>
                </span>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
