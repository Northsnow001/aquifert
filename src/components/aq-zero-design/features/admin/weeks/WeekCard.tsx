import { ChevronDown, Send } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Button } from '@/components/aq-zero-design/ui/button';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { PriceWeek } from '@/components/aq-zero-design/types';

interface WeekCardProps {
  week: PriceWeek;
  current?: boolean;
  expanded: boolean;
  onToggle: () => void;
  onSend: () => void;
}

/** One price week: status, deadline, replies, send button and expandable milestones. */
export function WeekCard({ week: w, current = false, expanded, onToggle, onSend }: WeekCardProps) {
  const total = w.accepted + w.needsCheck;
  const pct = (n: number) => (total ? `${((n / total) * 100).toFixed(1)}%` : "0%");
  const panelId = `week-${w.num}-panel`;
  return (
    <article className={cn('rounded-card border bg-white', current ? 'border-blue/30' : 'border-line')}>
      <div className="flex flex-wrap items-center gap-4 p-5">
        <span className={cn('flex size-14 shrink-0 flex-col items-center justify-center rounded-tile', current ? 'bg-navy text-white' : 'bg-slate-chip text-slate-deep')}>
          <span className="text-[9px] font-extrabold tracking-[0.14em]">WEEK</span><span className="text-xl font-extrabold leading-none">{w.num}</span>
        </span>
        <div className="min-w-[180px] flex-1">
          <p className="flex flex-wrap items-center gap-2"><b className="text-lg">{w.title}</b><Badge tone={w.tone}>{w.status}</Badge></p>
          <p className="text-[13px] text-ink-muted">{w.range}</p>
        </div>
        <dl className="flex gap-6 text-sm">
          <div><dt className="text-[10px] font-extrabold tracking-[0.12em] text-ink-muted">REPLY DEADLINE</dt><dd className="font-bold">{w.deadline}</dd></div>
          <div><dt className="text-[10px] font-extrabold tracking-[0.12em] text-ink-muted">REPLIES</dt><dd className="font-bold">{w.replies}</dd></div>
        </dl>
        {w.canSend ? <Button variant="success" onClick={onSend}><Send aria-hidden="true" />Send WeChat price request</Button> : <span className="text-[13px] text-ink-muted">Send becomes available when the week opens</span>}
        <Button variant="secondary" size="icon" aria-expanded={expanded} aria-controls={panelId} aria-label={`${expanded ? 'Hide' : 'Show'} details for week ${w.num}`} onClick={onToggle}>
          <ChevronDown className={cn('transition-transform', expanded && 'rotate-180')} />
        </Button>
      </div>
      {expanded ? (
        <div id={panelId} className="border-t border-line-soft px-5 py-4">
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {w.milestones.map((m) => (
              <li key={m.label} className="flex gap-2.5">
                <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', m.done ? 'bg-green' : 'bg-line-strong')} aria-hidden="true" />
                <span><span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">{m.label}</span><b className="block text-sm">{m.value}</b><span className="text-xs text-ink-muted">{m.note}</span></span>
              </li>
            ))}
          </ol>
          <div className="mt-4">
            <p className="text-[10px] font-extrabold tracking-[0.12em] text-ink-muted">REPLY CHECKS</p>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={`${w.accepted} accepted, ${w.needsCheck} need a check`}>
              <span className="bg-green" style={{ width: pct(w.accepted) }} /><span className="bg-orange" style={{ width: pct(w.needsCheck) }} />
            </div>
            <p className="mt-2 flex flex-wrap gap-4 text-xs text-ink-2"><span>{w.accepted} accepted</span><span>{w.needsCheck} need a check</span><span>{w.published} published</span></p>
          </div>
          {w.hasLinks ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm"><Link href="/admin/aq-zero/supplier-prices">Check replies</Link></Button>
              <Button asChild size="sm" variant="secondary"><Link href="/admin/aq-zero/publish">Review and publish</Link></Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
