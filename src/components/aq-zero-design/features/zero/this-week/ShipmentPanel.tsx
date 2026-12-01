import type { ZeroTrade } from '@/components/aq-zero-design/types';
import { RouteArc } from './RouteArc';

export function ShipmentPanel({ trade }: { trade: ZeroTrade }) {
  const facts = [
    { k: 'Vessel', v: trade.vessel },
    { k: 'Quantity', v: trade.quantity },
    { k: 'Voyage', v: trade.voyage },
  ];
  return (
    <div className="rounded-tile border border-line p-4">
      <p className="text-eyebrow uppercase text-ink-muted">Shipment</p>
      <div className="mt-3 flex justify-between gap-3 text-sm">
        <p><b className="block">{trade.from}</b><span className="text-xs text-ink-muted">{trade.fromWhen}</span></p>
        <p className="text-right"><b className="block">{trade.to}</b><span className="text-xs text-ink-muted">{trade.toWhen}</span></p>
      </div>
      <RouteArc progress={trade.progress} label={`Voyage ${trade.voyage}`} />
      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
        {facts.map((f) => (
          <div key={f.k}>
            <dt className="text-xs text-ink-muted">{f.k}</dt>
            <dd className="font-bold">{f.v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
