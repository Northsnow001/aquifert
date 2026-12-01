import Link from 'next/link';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Card } from '@/components/aq-zero-design/ui/card';
import { ProgressBar } from '@/components/aq-zero-design/ui/segment-bar';
import type { FirmOfferRequest } from '@/components/aq-zero-design/types';

/** Firm offers waiting on the subscriber, plus the ones still with the desk. */
export function OffersWaiting({ offers }: { offers: FirmOfferRequest[] }) {
  const issued = offers.filter((o) => o.state === 'offer');
  const reviewing = offers.filter((o) => o.state === 'progress');
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-eyebrow uppercase text-ink-muted">Firm offers</p>
          <h2 className="text-lg font-bold">Waiting on you</h2>
        </div>
        <Link href="/hub/aq-zero/requests" className="text-sm font-bold text-blue hover:underline">All offers →</Link>
      </div>
      {issued.length === 0 && reviewing.length === 0 ? <p className="text-sm text-ink-muted">No firm offer is waiting.</p> : null}
      {issued.map((o) => (
        <div key={o.id} className="rounded-tile border border-orange-line bg-orange-tint p-4">
          <p className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-bold">{o.id}</span><Badge tone="orange">Offer issued</Badge></p>
          <p className="mt-1 text-sm font-semibold">{o.product} · {o.quantity} · {o.destination}</p>
          <p className="mt-2 font-mono text-2xl font-bold">{o.offerPrice}</p>
          <ProgressBar value={o.validPct ?? 0} className="mt-2 w-full" barClassName="bg-orange" label="Time left on the offer" />
          <p className="mt-1 text-xs font-semibold text-orange-text">{o.note}</p>
          <Button asChild variant="primary" size="sm" className="mt-3 w-full"><Link href={`/hub/aq-zero/requests?id=${o.id}`}>Review and accept</Link></Button>
        </div>
      ))}
      <ul className="mt-3 flex flex-col gap-2">
        {reviewing.map((o) => (
          <li key={o.id} className="flex items-center justify-between gap-2 rounded-tile bg-surface-subtle px-3 py-2.5 text-sm">
            <span><span className="font-mono text-xs font-bold">{o.id}</span> · {o.product} · {o.quantity}</span>
            <Badge tone="blue">Desk reviewing</Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}
