import Link from 'next/link';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Card } from '@/components/aq-zero-design/ui/card';
import { changeTone, formatNumber } from '@/components/aq-zero-design/lib/format';
import type { PriceTile } from '@/components/aq-zero-design/types';
import { ChangeChip } from './ChangeChip';
import { Sparkline } from './Sparkline';

/** "Your products this week": one tile per preferred product line. */
export function PriceBoard({ tiles }: { tiles: PriceTile[] }) {
  return (
    <section aria-labelledby="price-board">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-eyebrow uppercase text-blue">Your price board</p>
          <h2 id="price-board" className="text-xl font-bold">Your products this week</h2>
        </div>
        <div className="flex gap-4 text-sm font-bold">
          <Link href="/hub/aq-zero/preferences" className="text-ink-2 hover:underline">Edit products</Link>
          <Link href="/hub/aq-zero/catalogue" className="text-blue hover:underline">Browse catalogue →</Link>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-4">
        {tiles.map((p) => (
          <Card key={p.id} className="flex min-w-0 flex-col">
            <div className="flex items-center gap-3 px-4 pt-4">
              {p.image ? <img src={p.image} alt="" className="size-11 shrink-0 rounded-xl object-cover" loading="lazy" /> : <span className="size-11 shrink-0 rounded-xl bg-slate-chip" aria-hidden="true" />}
              <div className="min-w-0">
                <h3 className="truncate font-bold">{p.name}</h3>
                <p className="truncate text-xs text-ink-muted">{p.origin}</p>
              </div>
            </div>
            <div className="flex items-end justify-between gap-2 px-4 pt-4">
              <div className="min-w-0">
                <p className="font-mono text-[28px] font-bold leading-none">{formatNumber(p.price)}</p>
                <p className="mt-1 text-xs text-ink-muted">{p.unit ?? `USD per MT · ${p.incoterm}`}</p>
              </div>
              {p.history.length > 1 ? <Sparkline values={p.history} tone={changeTone(p.change)} label={`${p.name} ${p.origin}: recent prices`} /> : null}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-4 py-3">
              <ChangeChip change={p.change} unknown={p.changeKnown === false} />
              <Button asChild size="sm" variant="secondary"><Link href={`/hub/aq-zero/catalogue?request=${p.id}#request`}>Request firm offer</Link></Button>
            </div>
          </Card>
        ))}
      </div>
      {tiles.length === 0 ? <Card className="p-5 text-sm text-ink-muted">No published price is on your list yet.</Card> : null}
      <p className="mt-2 text-xs text-ink-subtle">Prices are the published at-cost prices. Change is against last week’s published price, when one was stored.</p>
    </section>
  );
}
