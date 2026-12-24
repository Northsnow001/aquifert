import { Badge } from '@/components/trade-design/ui/badge';
import { pluralise } from '@/components/trade-design/lib/format';
import { cn } from '@/components/trade-design/cn';
import type { BuyerTrade } from '@/components/trade-design/types';
import { tradeTone } from './buyerTone';

interface DocumentFoldersProps {
  trades: BuyerTrade[];
  selected: string;
  onSelect: (id: string) => void;
}

/** "All trades" plus one folder per trade. */
export function DocumentFolders({ trades, selected, onSelect }: DocumentFoldersProps) {
  const total = trades.reduce((n, t) => n + t.documents.length, 0);
  const folders = [
    { id: 'all', reference: 'All trades', product: 'Every document shared with you', badge: <Badge tone="green">{pluralise(total, 'file')}</Badge>, chips: ['Summaries', 'Offers', 'Invoices', 'Contracts'], count: '' },
    ...trades.map((t) => ({
      id: t.id,
      reference: t.reference,
      product: `${t.product} · ${t.specification || 'to confirm'} · ${t.quantityLabel.split(' · ')[0]}`,
      badge: <Badge tone={tradeTone(t)}>{t.statusLabel}</Badge>,
      chips: t.documents.length ? t.documents.map((d) => d.name) : ['Nothing yet'],
      count: pluralise(t.documents.length, 'document'),
    })),
  ];
  return (
    <div role="radiogroup" aria-label="Document folders" className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {folders.map((f) => {
        const on = f.id === selected;
        return (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(f.id)}
            className={cn('flex flex-col gap-1.5 rounded-card border-[1.5px] bg-white px-5 py-4 text-left', on ? 'border-blue' : 'border-line hover:border-blue/50')}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="font-mono text-[15px] font-bold text-blue">{f.reference}</span>
              {f.badge}
            </span>
            <span className="text-[15px]">{f.product}</span>
            {f.count ? <span className="text-[13px] text-ink-muted">{f.count}</span> : null}
            <span className="mt-1 flex flex-wrap gap-1">
              {f.chips.map((c) => (
                <span key={c} className="rounded-md bg-page px-1.5 py-0.5 text-[11px] font-bold text-ink-2">{c}</span>
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
