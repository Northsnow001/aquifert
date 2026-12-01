import { Badge } from '@/components/trade-design/ui/badge';
import { Card } from '@/components/trade-design/ui/card';
import type { BuyerTrade } from '@/components/trade-design/types';
import { UPDATE_TONE } from './buyerTone';

/** The most recent updates across all trades. */
export function LatestUpdates({ trades }: { trades: BuyerTrade[] }) {
  const updates = trades.flatMap((t) => t.updates.slice(0, 2).map((u) => ({ ...u, reference: t.reference }))).slice(0, 5);
  return (
    <Card className="px-6 py-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[19px] font-bold">Latest updates</h2>
        <p className="text-[13px] text-ink-muted">Updates from the desk, step changes and documents shared with you</p>
      </div>
      <ul>
        {updates.map((u) => (
          <li key={`${u.reference}-${u.id}`} className="grid grid-cols-[90px_1fr] items-center gap-x-3.5 gap-y-1 border-t border-line-soft py-3 sm:grid-cols-[110px_130px_1fr_auto]">
            <span className="text-[13px] text-ink-muted">{u.at}</span>
            <span className="font-mono text-[13px] font-bold text-blue">{u.reference}</span>
            <span className="col-span-2 text-sm sm:col-span-1">{u.text}</span>
            <Badge tone={UPDATE_TONE[u.tone]} className="justify-self-start">{u.kind}</Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}
