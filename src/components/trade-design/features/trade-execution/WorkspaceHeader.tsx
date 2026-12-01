import Link from 'next/link';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { TRACKER_STEPS } from '@/components/trade-design/data/tracker';
import type { ExecutionTrade } from '@/components/trade-design/types';

export type WorkspaceTab = 'documents' | 'certificates' | 'send' | 'tracking' | 'history';

interface WorkspaceHeaderProps {
  trade: ExecutionTrade;
  stats: { buyerSent: number; buyerTotal: number; supplierSent: number; supplierTotal: number; certsApproved: number };
  tabHref: (tab: WorkspaceTab) => string;
  onNavigate?: (tab: WorkspaceTab) => void;
  messageHref?: string;
}

/** Dark hero with the four clickable KPI tiles. */
export function WorkspaceHeader({ trade, stats, tabHref, onNavigate, messageHref }: WorkspaceHeaderProps) {
  const share = (sent: number, total: number) => (total ? (sent / total) * 100 : 0);
  const tiles = [
    { label: 'To the buyer', value: `${stats.buyerSent} of ${stats.buyerTotal} sent`, pct: share(stats.buyerSent, stats.buyerTotal), bar: 'bg-[#5AA9F0]', sub: 'Next: COA (Aquifert copy)', tab: 'documents' as const },
    { label: 'To the supplier', value: `${stats.supplierSent} of ${stats.supplierTotal} sent`, pct: share(stats.supplierSent, stats.supplierTotal), bar: 'bg-[#F5B27A]', sub: 'Next: purchase order', tab: 'documents' as const },
    { label: 'Aquifert copies', value: `${stats.certsApproved} of 3 approved`, pct: (stats.certsApproved / 3) * 100, bar: 'bg-brand-mint', sub: 'COA, COO, TDS', tab: 'certificates' as const },
    { label: 'Trade stage', value: `Step ${trade.trackerStep} of 10`, pct: trade.trackerStep * 10, bar: 'bg-brand-mint', sub: TRACKER_STEPS[trade.trackerStep], tab: 'tracking' as const },
  ];
  return (
    <section className="rounded-hero bg-hero-desk px-5 py-6 text-white md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-mint">Trade execution</span>
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[13px]">{trade.reference}</span>
            <Badge tone="green">In execution</Badge>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight md:text-[34px]">{trade.title}</h1>
          <p className="mt-1 text-[15px] text-[#C3CCD9]">{trade.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {messageHref ? <Button asChild variant="glass"><Link href={messageHref}>Message buyer</Link></Button> : <Button variant="glass">Message buyer</Button>}
          {onNavigate ? <Button variant="inverse" onClick={() => onNavigate('send')}>Send documents</Button> : <Button asChild variant="inverse"><Link href={tabHref('send')}>Send documents</Link></Button>}
        </div>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => (
          <Link key={tile.label} href={onNavigate ? '#trade-sections' : tabHref(tile.tab)} onClick={onNavigate ? (event) => { event.preventDefault(); onNavigate(tile.tab); } : undefined} className="rounded-[14px] border border-white/10 bg-white/5 px-4 py-3.5 transition-colors hover:bg-white/10">
            <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[#9AA8BC]">{tile.label}</span>
            <span className="mt-1 block text-[22px] font-extrabold">{tile.value}</span>
            <span className="mt-2 block h-[5px] overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <span className={`block h-full ${tile.bar}`} style={{ width: `${tile.pct}%` }} />
            </span>
            <span className="mt-1.5 block text-xs text-[#C3CCD9]">{tile.sub}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
