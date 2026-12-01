import Link from 'next/link';
import { Card } from '@/components/aq-zero-design/ui/card';
import type { NewsItem } from '@/components/aq-zero-design/types';

function Thumb({ src }: { src: string }) {
  if (!src) return <span className="h-16 w-24 shrink-0 rounded-lg bg-slate-chip" aria-hidden="true" />;
  return <img src={src} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" loading="lazy" />;
}

function Copy({ item }: { item: NewsItem }) {
  return (
    <span className="min-w-0">
      <span className="block text-[11px] font-extrabold uppercase tracking-[0.1em] text-blue">{item.tag}</span>
      <span className="mt-0.5 line-clamp-2 block text-sm font-bold leading-snug">{item.title}</span>
      <span className="mt-0.5 block text-xs text-ink-muted">{item.meta}</span>
    </span>
  );
}

export function MarketUpdates({ items }: { items: NewsItem[] }) {
  if (!items.length) return null;
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-eyebrow uppercase text-ink-muted">For your products and regions</p>
          <h2 className="text-lg font-bold">Market updates this week</h2>
        </div>
        <Link href="/hub/library" className="text-sm font-bold text-blue hover:underline">Library →</Link>
      </div>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.id}>
            {item.href ? (
              <Link href={item.href} className="flex gap-3 rounded-tile p-1.5 hover:bg-surface-subtle">
                <Thumb src={item.image} />
                <Copy item={item} />
              </Link>
            ) : (
              <div className="flex gap-3 rounded-tile p-1.5">
                <Thumb src={item.image} />
                <Copy item={item} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
