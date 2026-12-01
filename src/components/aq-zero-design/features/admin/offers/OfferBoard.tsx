import { Badge } from '@/components/aq-zero-design/ui/badge';
import { OFFER_COLUMNS } from '@/components/aq-zero-design/data/admin/offers';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { AdminFirmOffer } from '@/components/aq-zero-design/types';

interface OfferBoardProps {
  offers: AdminFirmOffer[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Five-column board: New → Desk reviewing → Supplier confirmed → Offer issued → Closed. Scrolls sideways on small screens. */
export function OfferBoard({ offers, selectedId, onSelect }: OfferBoardProps) {
  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-[900px] grid-cols-5 gap-3">
        {OFFER_COLUMNS.map((title, col) => {
          const cards = offers.filter((o) => o.column === col);
          return (
            <section key={title} aria-label={`${title}, ${cards.length}`} className="flex flex-col gap-2 rounded-card bg-surface-track p-2.5">
              <h2 className="flex items-center justify-between px-1.5 pt-1 text-sm font-bold">{title}<span className="rounded-full bg-white px-2 text-xs text-ink-2">{cards.length}</span></h2>
              {cards.map((k) => {
                const on = k.id === selectedId;
                return (
                  <button key={k.id} type="button" aria-pressed={on} onClick={() => onSelect(k.id)}
                    className={cn('rounded-tile border-[1.5px] bg-white p-3 text-left transition-shadow', on ? 'border-blue shadow-selected' : 'border-transparent hover:border-blue/40')}>
                    <span className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-bold text-blue">{k.id}</span><Badge tone={k.tone}>{k.chip}</Badge></span>
                    <span className="mt-1.5 block text-sm font-bold">{k.product} · {k.quantity}</span>
                    <span className="block text-xs text-ink-muted">{k.destination}</span>
                    <span className="mt-2 flex items-center gap-1.5 text-xs text-ink-2">
                      <span className="flex size-5 items-center justify-center rounded-full bg-navy text-[9px] font-extrabold text-white" aria-hidden="true">{k.member.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "•"}</span>{k.member}
                    </span>
                  </button>
                );
              })}
              {cards.length === 0 ? <p className="rounded-tile border border-dashed border-line-dashed px-3 py-5 text-center text-xs text-ink-subtle">Nothing here</p> : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
