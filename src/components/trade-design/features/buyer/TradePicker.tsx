import { Badge } from '@/components/trade-design/ui/badge';
import { SegmentBar } from '@/components/trade-design/ui/segment-bar';
import { cn } from '@/components/trade-design/cn';
import type { BuyerTrade } from '@/components/trade-design/types';
import { tradeTone } from './buyerTone';

interface TradePickerProps {
  trades: BuyerTrade[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Cards to choose which trade to follow on "Where your trade is". */
export function TradePicker({ trades, selectedId, onSelect }: TradePickerProps) {
  return (
    <div role="radiogroup" aria-label="Choose a trade" className="grid gap-3.5 md:grid-cols-3">
      {trades.map((t) => {
        const on = t.id === selectedId;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(t.id)}
            className={cn('flex flex-col gap-1.5 rounded-card border-[1.5px] bg-white px-4 py-4 text-left transition-shadow', on ? 'border-blue shadow-raised' : 'border-line hover:border-blue/50')}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-mono text-[15px] font-bold text-blue">{t.reference}</span>
              <Badge tone={tradeTone(t)}>{t.statusLabel}</Badge>
            </span>
            <span className="text-[15px] font-semibold">{t.product} · {t.specification || 'to confirm'} · {t.quantityLabel.split(' · ')[0]}</span>
            <span className="text-[13px] text-ink-muted">{t.route}</span>
            <SegmentBar total={10} done={Math.max(0, t.trackerStep - 1)} showCurrent={t.trackerStep > 0} className="mt-1.5" label={t.trackerStep ? `Step ${t.trackerStep} of 10` : 'Not started'} />
          </button>
        );
      })}
    </div>
  );
}
