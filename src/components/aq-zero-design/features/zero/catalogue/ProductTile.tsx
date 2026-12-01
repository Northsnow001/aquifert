import Link from 'next/link';
import { Button } from '@/components/aq-zero-design/ui/button';
import { CATEGORY_TEXT } from '@/components/aq-zero-design/data/catalogue';
import { formatNumber } from '@/components/aq-zero-design/lib/format';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { CatalogueProduct } from '@/components/aq-zero-design/types';
import { ChangeChip } from '../this-week/ChangeChip';

export function ProductTile({ product, mine }: { product: CatalogueProduct; mine: boolean }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-line bg-white shadow-card transition-shadow hover:shadow-lift">
      <div className="relative h-36">
        {product.image ? <img src={product.image} alt="" className="size-full object-cover" loading="lazy" /> : <span className="block size-full bg-slate-chip" aria-hidden="true" />}
        <span className={cn('absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold tracking-[0.08em]', CATEGORY_TEXT[product.category])}>{product.category.toUpperCase()}</span>
        {mine ? <span className="absolute right-3 top-3 rounded-full bg-green px-2.5 py-1 text-[10px] font-extrabold tracking-[0.08em] text-white">ON YOUR LIST</span> : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-ink-muted">{product.origin} · {product.incoterm}</p>
        <h3 className="mt-0.5 text-lg font-bold">{product.name}</h3>
        <p className="text-[13px] text-ink-muted">{product.spec}</p>
        <div className="mt-4 flex items-end justify-between gap-2 rounded-tile bg-surface-subtle px-3 py-2.5">
          <div>
            <p className="text-[10px] font-bold tracking-[0.12em] text-ink-muted">THIS WEEK</p>
            <p className="font-mono text-xl font-bold">{product.price > 0 ? <>{formatNumber(product.price)} <span className="text-xs font-semibold text-ink-muted">{product.currency ?? "USD"}/MT</span></> : <span className="text-base">No price this week</span>}</p>
          </div>
          <ChangeChip change={product.change} short unknown={product.changeKnown === false} />
        </div>
        <p className="mt-3 text-xs text-ink-muted">Min. {product.minimum} · Packing: {product.packing}</p>
        <div className="mt-4 flex gap-2">
          {product.price > 0 ? <Button asChild size="sm" className="flex-1"><Link href={`/hub/aq-zero/catalogue?request=${product.id}#request`}>Request firm offer</Link></Button> : <span className="text-sm text-ink-muted">No published price this week</span>}
        </div>
      </div>
    </article>
  );
}
