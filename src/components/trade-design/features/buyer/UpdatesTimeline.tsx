import { Badge } from '@/components/trade-design/ui/badge';
import { Card } from '@/components/trade-design/ui/card';
import { cn } from '@/components/trade-design/cn';
import type { BuyerUpdate } from '@/components/trade-design/types';
import { UPDATE_DOT } from './buyerTone';

export function UpdatesTimeline({ updates }: { updates: BuyerUpdate[] }) {
  return (
    <Card className="px-5 py-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Updates on this trade</h2>
        <p className="text-[13px] text-ink-muted">Email every 2 days, and at every new step</p>
      </div>
      <ol className="ml-3.5 border-l-2 border-line">
        {updates.map((u) => (
          <li key={u.id} className="relative pb-4 pl-5 last:pb-0">
            <span className={cn('absolute -left-[9px] top-1.5 size-4 rounded-full border-[3px] border-white ring-1 ring-line-strong', UPDATE_DOT[u.tone])} aria-hidden="true" />
            <p className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              {u.at} <Badge tone="slate" className="px-2 py-px">{u.kind}</Badge>
            </p>
            <p className="mt-1 text-sm">{u.text}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
