import { useState } from 'react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import { Segmented } from '@/components/trade-design/ui/segmented';
import { EmptyState } from '@/components/trade-design/ui/states';
import { cn } from '@/components/trade-design/cn';
import type { InboundReply } from '@/components/trade-design/types';

type ReplyFilter = 'all' | 'supplier' | 'buyer';

/** Replies coming back from the supplier and the buyer (email and WeChat). */
export function RepliesFeed({ replies, onAction }: { replies: InboundReply[]; onAction: (reply: InboundReply) => void }) {
  const [filter, setFilter] = useState<ReplyFilter>('all');
  const shown = replies.filter((r) => filter === 'all' || r.from === filter);
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle>Replies</CardTitle>
        <Segmented<ReplyFilter> label="Filter replies" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'supplier', label: 'Supplier' }, { value: 'buyer', label: 'Buyer' }]} />
      </CardHeader>
      {shown.length === 0 ? <EmptyState title="No replies yet" /> : null}
      <ul>
        {shown.map((r) => (
          <li key={r.id} className="flex gap-3 border-b border-line-soft px-5 py-4 last:border-b-0">
            <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white', r.from === 'supplier' ? 'bg-orange' : 'bg-blue')} aria-hidden="true">{r.initials}</span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <b>{r.name}</b>
                <Badge tone={r.channel === 'WeChat' ? 'green' : 'blue'}>{r.channel}</Badge>
                <span className="text-xs text-ink-muted">{r.at}</span>
              </p>
              <p className="mt-1 text-sm text-ink-2">{r.text}</p>
            </div>
            <Button variant="secondary" size="sm" className="self-center" onClick={() => onAction(r)}>{r.action}</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
