import { Card } from '@/components/trade-design/ui/card';
import { formatPricePerMT } from '@/components/trade-design/lib/format';
import type { DeskTrade } from '@/components/trade-design/types';

/** Matt's supplier and margin pick (desk only). */
export function SupplierPick({ trade }: { trade: DeskTrade }) {
  const items = [
    { label: 'Chosen by', value: trade.supplier.chosenBy },
    { label: 'Supplier cost', value: formatPricePerMT(trade.supplier.costPerMT) },
    { label: 'Margin', value: `+${trade.supplier.marginPct}% · USD ${trade.supplier.marginPerMT} / MT` },
    { label: 'Buyer price', value: formatPricePerMT(trade.buyerPricePerMT) },
  ];
  return (
    <Card className="flex flex-wrap items-center gap-x-8 gap-y-3 border-dashed border-orange/50 bg-orange-tint px-5 py-4">
      <p className="text-eyebrow uppercase text-orange-text">Supplier and margin · desk only</p>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {items.map((item) => (
          <div key={item.label}>
            <dt className="text-xs text-ink-muted">{item.label}</dt>
            <dd className="font-bold">{item.value}</dd>
          </div>
        ))}
      </dl>
      <label className="ml-auto flex items-center gap-2 text-sm font-semibold text-ink-2">
        Buyer plan
        {/* TODO: persist the buyer plan on change. */}
        <select className="h-10 rounded-[10px] border-[1.5px] border-line-strong bg-white px-2 text-sm" defaultValue={trade.buyerPlan}>
          <option>AQ ONE</option>
          <option>AQ Zero</option>
        </select>
      </label>
    </Card>
  );
}
