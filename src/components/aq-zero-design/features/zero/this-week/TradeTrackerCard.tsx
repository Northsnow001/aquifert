import { useState } from 'react';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Card } from '@/components/aq-zero-design/ui/card';
import { Segmented } from '@/components/aq-zero-design/ui/segmented';
import type { ZeroTrade } from '@/components/aq-zero-design/types';
import { DocumentsChecklist } from './DocumentsChecklist';
import { ShipmentPanel } from './ShipmentPanel';
import { TradeStepper } from './TradeStepper';

interface TradeTrackerCardProps {
  trades: ZeroTrade[];
  showShipment: boolean;
  showDocuments: boolean;
}

/** "Where your trades are": pick a trade, see its stages, shipment and documents. */
export function TradeTrackerCard({ trades, showShipment, showDocuments }: TradeTrackerCardProps) {
  const [id, setId] = useState(trades[0]?.id ?? '');
  const trade = trades.find((t) => t.id === id) ?? trades[0];
  if (!trade) return null;
  return (
    <section aria-labelledby="trade-tracker">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-eyebrow uppercase text-blue">Trade execution</p>
          <h2 id="trade-tracker" className="text-xl font-bold">Where your trades are</h2>
        </div>
        <Segmented label="Choose a trade" value={trade.id} onChange={setId} className="bg-surface-track" options={trades.map((t) => ({ value: t.id, label: t.tabLabel }))} />
      </div>
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <img src={trade.image} alt="" className="size-14 rounded-xl object-cover" />
          <div className="min-w-[220px] flex-1">
            <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs font-bold text-blue">{trade.id}</span><Badge tone={trade.statusTone}>{trade.status}</Badge></p>
            <p className="mt-0.5 text-lg font-bold">{trade.title}</p>
            <p className="text-[13px] text-ink-muted">{trade.route}</p>
          </div>
          <dl className="flex flex-wrap gap-6 text-sm">
            <div><dt className="text-xs text-ink-muted">Contract value</dt><dd className="font-mono font-bold">{trade.contractValue}</dd></div>
            <div><dt className="text-xs text-ink-muted">Next milestone</dt><dd className="font-bold">{trade.nextMilestone}</dd></div>
          </dl>
        </div>
        <div className="mt-6 border-t border-line-soft pt-6">
          <TradeStepper current={trade.stage} dates={trade.stageDates} />
        </div>
        {showShipment || showDocuments ? (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {showShipment ? <ShipmentPanel trade={trade} /> : null}
            {showDocuments ? <DocumentsChecklist documents={trade.documents} /> : null}
          </div>
        ) : null}
      </Card>
    </section>
  );
}
