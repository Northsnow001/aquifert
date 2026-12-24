import { Badge } from '@/components/trade-design/ui/badge';
import { formatMT, formatPricePerMT, formatUSD } from '@/components/trade-design/lib/format';
import type { DeskTrade } from '@/components/trade-design/types';

/** Hero header for a trade on the desk. The supplier box is desk only. */
export function DeskTradeHeader({ trade }: { trade: DeskTrade }) {
  const total = trade.buyerPricePerMT * trade.quantityMT;
  const boxes = [
    { label: 'Buyer', value: trade.buyer.name, sub: `${trade.buyer.email} · ${trade.buyer.phone}` },
    { label: 'Product', value: `${trade.product} · ${formatMT(trade.quantityMT)}`, sub: `Specification: ${trade.specification || 'to confirm'} · ${trade.incoterm} ${trade.destination} · ${trade.packing}` },
    { label: 'Buyer price', value: formatPricePerMT(trade.buyerPricePerMT), sub: `Total ${formatUSD(total)}` },
    {
      label: 'Supplier · desk only',
      value: trade.supplier.name,
      sub: `${formatPricePerMT(trade.supplier.costPerMT)} · +${trade.supplier.marginPct}% (USD ${trade.supplier.marginPerMT} / MT)`,
    },
  ];
  return (
    <section className="rounded-hero bg-hero-navy px-5 py-6 text-white md:px-7">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[13px]">{trade.reference}</span>
        <Badge tone="amber">{trade.status}</Badge>
        <Badge tone="glass">{trade.buyerPlan}</Badge>
      </div>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight md:text-[32px]">
        {trade.product} · {trade.specification || 'Specification to confirm'} · {formatMT(trade.quantityMT)} → {trade.destination}
      </h1>
      <p className="mt-1 text-[15px] text-[#C3CCD9]">
        {trade.payment} · {trade.origin} · {trade.shipment}
      </p>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {boxes.map((box, i) => (
          <div key={box.label} className={i === 3 ? 'rounded-2xl border border-dashed border-orange/60 bg-orange/10 p-4' : 'rounded-2xl border border-white/10 bg-white/5 p-4'}>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#9AA8BC]">{box.label}</dt>
            <dd className="mt-1 text-lg font-extrabold">{box.value}</dd>
            <dd className="mt-0.5 text-xs text-[#C3CCD9]">{box.sub}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
