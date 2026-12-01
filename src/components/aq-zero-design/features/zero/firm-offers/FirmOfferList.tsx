import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Card } from '@/components/aq-zero-design/ui/card';
import { EmptyState } from '@/components/aq-zero-design/ui/states';
import { FIRM_OFFER_STATE_META } from '@/components/aq-zero-design/data/firm-offers';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { FirmOfferRequest } from '@/components/aq-zero-design/types';

export type OfferTab = 'All' | 'In progress' | 'Offer issued' | 'Accepted' | 'Expired';
export const OFFER_TABS: OfferTab[] = ['All', 'In progress', 'Offer issued', 'Accepted', 'Expired'];

interface FirmOfferListProps {
  requests: FirmOfferRequest[];
  tab: OfferTab;
  onTab: (tab: OfferTab) => void;
  selectedId: string;
  onSelect: (id: string) => void;
}

function dotClass(r: FirmOfferRequest, i: number): string {
  if (r.state === 'expired') return i <= r.stage ? 'bg-ink-faint' : 'bg-line';
  if (i < r.stage || r.state === 'accepted') return 'bg-green';
  return i === r.stage ? 'bg-blue' : 'bg-line';
}

export function FirmOfferList({ requests, tab, onTab, selectedId, onSelect }: FirmOfferListProps) {
  const inTab = (r: FirmOfferRequest) => tab === 'All' || FIRM_OFFER_STATE_META[r.state].group === tab;
  const shown = requests.filter(inTab);
  return (
    <Card className="overflow-hidden">
      <div role="tablist" aria-label="Filter requests" className="flex flex-wrap gap-1.5 border-b border-line-soft p-3">
        {OFFER_TABS.map((t) => {
          const count = t === 'All' ? requests.length : requests.filter((r) => FIRM_OFFER_STATE_META[r.state].group === t).length;
          const on = t === tab;
          return (
            <button key={t} type="button" role="tab" aria-selected={on} onClick={() => onTab(t)} className={cn('inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-bold', on ? 'bg-navy text-white' : 'bg-page text-ink-2 hover:bg-line-soft')}>
              {t} <span className={cn('rounded-full px-1.5 text-xs', on ? 'bg-white/20' : 'bg-line')}>{count}</span>
            </button>
          );
        })}
      </div>
      {shown.length === 0 ? <EmptyState title="No requests here" description="Try another tab." /> : null}
      <ul className="flex flex-col gap-2 p-3" aria-label="Firm offer requests">
        {shown.map((r) => {
          const meta = FIRM_OFFER_STATE_META[r.state];
          const on = r.id === selectedId;
          return (
            <li key={r.id}>
              <button type="button" aria-pressed={on} onClick={() => onSelect(r.id)} className={cn('grid w-full grid-cols-[48px_1fr] items-center gap-3 rounded-tile border-[1.5px] p-3 text-left transition-shadow sm:grid-cols-[48px_1.6fr_1fr_1fr_1.2fr]', on ? 'border-blue bg-blue-tint shadow-selected' : 'border-line-soft bg-white hover:border-blue/40')}>
                {r.image ? <img src={r.image} alt="" className="size-12 rounded-lg object-cover" /> : <span className="size-12 rounded-lg bg-slate-chip" aria-hidden="true" />}
                <span className="min-w-0">
                  <span className="block font-mono text-xs font-bold text-blue">{r.id}</span>
                  <span className="block truncate font-bold">{r.product} · {r.quantity}</span>
                  <span className="block text-xs text-ink-muted">{r.destination}</span>
                </span>
                <span className="hidden text-sm text-ink-2 sm:block">{r.requestedOn}</span>
                <span className="hidden sm:block">
                  <span className="flex gap-1" aria-label={`Step ${Math.min(r.stage + 1, 5)} of 5`}>{[0, 1, 2, 3, 4].map((i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', dotClass(r, i))} />)}</span>
                </span>
                <span className="col-span-2 flex flex-col items-start gap-0.5 sm:col-span-1">
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  <span className="text-xs text-ink-muted">{r.note}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="px-4 pb-3 text-xs text-ink-subtle">A request can be withdrawn while it is still with the desk and no offer has been issued.</p>
    </Card>
  );
}
