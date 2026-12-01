import { Check, Clock } from 'lucide-react';
import { ProgressBar } from '@/components/aq-zero-design/ui/segment-bar';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { TradeDocument } from '@/components/aq-zero-design/types';

export function DocumentsChecklist({ documents }: { documents: TradeDocument[] }) {
  const received = documents.filter((d) => d.received).length;
  return (
    <div className="rounded-tile border border-line p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-eyebrow uppercase text-ink-muted">Documents</p>
        <p className="text-xs font-bold">{received} of {documents.length} collected</p>
      </div>
      <ProgressBar value={(received / documents.length) * 100} className="mt-2 w-full" barClassName="bg-green" label="Documents collected" />
      <ul className="mt-3 flex flex-col gap-2">
        {documents.map((d) => (
          <li key={d.name} className="flex items-center gap-2.5 text-sm">
            <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full', d.received ? 'bg-green-soft text-green-text' : 'bg-[#FDEEE2] text-orange-text')} aria-hidden="true">
              {d.received ? <Check className="size-3.5" /> : <Clock className="size-3.5" />}
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold">{d.name}</span>
            <span className={cn('text-xs', d.received ? 'text-ink-muted' : 'font-semibold text-orange-text')}>{d.note}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
