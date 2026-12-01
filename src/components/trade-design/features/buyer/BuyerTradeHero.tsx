import { MessageSquare } from 'lucide-react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import type { BuyerTrade } from '@/components/trade-design/types';
import { tradeTone } from './buyerTone';

/** Header of a buyer's trade page. Shows the buyer price only, never supplier data. */
export function BuyerTradeHero({ trade, onMessage }: { trade: BuyerTrade; onMessage: () => void }) {
  return (
    <section className="rounded-hero bg-hero-navy px-5 py-6 text-white md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[13px]">{trade.reference}</span>
            <Badge tone={tradeTone(trade)}>{trade.statusLabel}</Badge>
            {trade.sample ? <Badge tone="glass">Sample</Badge> : null}
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight md:text-[32px]">{trade.title}</h1>
          <p className="mt-1 text-[15px] text-[#C3CCD9]">{trade.subtitle}</p>
        </div>
        <Button variant="glass" onClick={onMessage}>
          <MessageSquare />
          Message the desk
        </Button>
      </div>
      <dl className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {trade.facts.map((f) => (
          <div key={f.label} className="rounded-[14px] border border-white/10 bg-white/5 px-4 py-3.5">
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#9AA8BC]">{f.label}</dt>
            <dd className="mt-1 text-[19px] font-extrabold">{f.value}</dd>
            {f.sub ? <dd className="mt-0.5 text-xs text-[#C3CCD9]">{f.sub}</dd> : null}
          </div>
        ))}
      </dl>
    </section>
  );
}
