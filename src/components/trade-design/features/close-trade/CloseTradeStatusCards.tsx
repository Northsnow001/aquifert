import { CLOSE_TRADE_STATUS_META } from '@/components/trade-design/data/meta';
import { cn } from '@/components/trade-design/cn';
import type { CloseTradeStatus } from '@/components/trade-design/types';

interface CloseTradeStatusCardsProps {
  counts: Record<CloseTradeStatus, number>;
  active: CloseTradeStatus | 'all';
  onChange: (status: CloseTradeStatus | 'all') => void;
}

const ORDER: CloseTradeStatus[] = ['needs_matt', 'firm_interest', 'fo_to_review', 'sent_to_buyer'];

/** Status cards that double as filters. Clicking the active card clears the filter. */
export function CloseTradeStatusCards({ counts, active, onChange }: CloseTradeStatusCardsProps) {
  return (
    <div role="group" aria-label="Filter by status" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {ORDER.map((status) => {
        const meta = CLOSE_TRADE_STATUS_META[status];
        const pressed = active === status;
        return (
          <button
            key={status}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(pressed ? 'all' : status)}
            className={cn(
              'rounded-card border-[1.5px] bg-white p-4 text-left transition-colors hover:border-blue/60',
              pressed ? 'border-blue bg-blue-tint' : 'border-line',
            )}
          >
            <span className="flex items-center gap-2 text-sm font-bold">
              <span className={cn('size-2.5 rounded-full', meta.dot)} aria-hidden="true" />
              {meta.label}
            </span>
            <span className="mt-1 block text-[28px] font-extrabold leading-tight">{counts[status]}</span>
            <span className="block text-xs text-ink-muted">{meta.sub}</span>
          </button>
        );
      })}
    </div>
  );
}
