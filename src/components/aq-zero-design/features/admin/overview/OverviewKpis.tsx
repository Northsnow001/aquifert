import Link from 'next/link';
import { Badge, type BadgeTone } from '@/components/aq-zero-design/ui/badge';
import { cn } from '@/components/aq-zero-design/lib/utils';

export interface OverviewKpi {
  label: string;
  chip: string;
  tone: BadgeTone;
  value: string;
  sub: string;
  to?: string;
  valueClass?: string;
}

export function OverviewKpis({ items }: { items: OverviewKpi[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const body = (
          <>
            <p className="flex items-center justify-between gap-2 text-sm font-semibold text-ink-2">{item.label}<Badge tone={item.tone}>{item.chip}</Badge></p>
            <p className={cn('mt-2 text-[34px] font-extrabold leading-none', item.valueClass)}>{item.value}</p>
            <p className="mt-2 text-xs text-ink-muted">{item.sub}</p>
          </>
        );
        const cls = 'rounded-card border border-line bg-white p-5';
        return item.to ? <Link key={item.label} href={item.to} className={cn(cls, 'transition-shadow hover:shadow-lift')}>{body}</Link> : <div key={item.label} className={cls}>{body}</div>;
      })}
    </div>
  );
}
