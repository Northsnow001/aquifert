import Link from 'next/link';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import type { BuyerTrade } from '@/components/trade-design/types';
import { tradeHref } from './buyerTone';

/** Open to-dos across all of the buyer's trades. */
export function WaitingOnYou({ trades }: { trades: BuyerTrade[] }) {
  const items = trades.flatMap((trade) => trade.todos.filter((t) => !t.done).slice(0, 1).map((todo) => ({ trade, todo })));
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="waiting-title" className="rounded-card border-[1.5px] border-orange-line bg-attention-grad p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-7 items-center justify-center rounded-[9px] bg-orange font-extrabold text-white" aria-hidden="true">!</span>
        <h2 id="waiting-title" className="text-[17px] font-bold">Waiting on you</h2>
        <Badge tone="orange">{items.length}</Badge>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {items.map(({ trade, todo }) => (
          <li key={`${trade.id}-${todo.id}`} className="flex items-center gap-3.5 rounded-[14px] border border-[#EFE2C8] bg-white px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs font-bold text-blue">{trade.reference}</p>
              <p className="mt-0.5 text-[15px] font-bold">{todo.title}</p>
              <p className="mt-0.5 text-[13px] text-ink-muted">{todo.note}</p>
            </div>
            <Button asChild variant="portal">
              <Link href={tradeHref(trade)}>{todo.kind === 'review_offer' ? 'Review offer' : 'Open trade'}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
