import { ChevronDown } from 'lucide-react';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Field, Input } from '@/components/aq-zero-design/ui/input';
import { Switch } from '@/components/aq-zero-design/ui/switch';
import { lineTotalText } from '@/components/aq-zero-design/lib/pricing';
import { cn } from '@/components/aq-zero-design/lib/utils';
import { COST_LINE_LABELS, type PriceLine } from '@/components/aq-zero-design/types';
import { CostBreakdown } from './CostBreakdown';

interface PriceLineCardProps {
  line: PriceLine;
  open: boolean;
  onToggleOpen: () => void;
  onToggleInclude: (on: boolean) => void;
  onCost: (index: number, value: string) => void;
}

/** One product line: header with total and include switch; expands to the 8 cost inputs and the breakdown. */
export function PriceLineCard({ line: l, open, onToggleOpen, onToggleInclude, onCost }: PriceLineCardProps) {
  const panelId = `line-${l.id}`;
  return (
    <article className={cn('rounded-card border bg-white transition-opacity', open ? 'border-blue/30' : 'border-line', !l.include && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-4 p-5">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggleOpen} className="flex min-w-[220px] flex-1 items-start gap-3 text-left">
          <ChevronDown className={cn('mt-1 size-5 shrink-0 text-ink-muted transition-transform', open && 'rotate-180')} aria-hidden="true" />
          <span>
            <span className="flex flex-wrap items-center gap-2"><b className="text-lg">{l.name}</b><Badge tone="slate">{l.basis}</Badge><Badge tone={l.location ? 'slate' : 'amber'}>{l.location || 'No location'}</Badge></span>
            <span className="block text-[13px] text-ink-muted">{l.supplier} · Change versus last week: no change</span>
            <span className="mt-1.5 flex flex-wrap gap-1.5">{l.issues.map((i) => <Badge key={i.short} tone="orange">⚑ {i.short}</Badge>)}</span>
          </span>
        </button>
        <div className="text-right">
          <p className="text-xs text-ink-muted">Published price</p>
          <p className="font-mono text-xl font-bold">USD {lineTotalText(l.costs)} <span className="text-xs font-semibold text-ink-muted">/ MT</span></p>
        </div>
        <div className="flex items-center gap-2">
          <Switch id={`inc-${l.id}`} checked={l.include} onCheckedChange={onToggleInclude} />
          <label htmlFor={`inc-${l.id}`} className="text-sm font-semibold">Include</label>
        </div>
      </div>
      {open ? (
        <div id={panelId} className="grid gap-5 border-t border-line-soft p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            {l.issues.map((i) => <p key={i.short} className="rounded-xl bg-orange-tint px-3 py-2 text-[13px] text-ink-2"><b className="text-orange-text">{i.short}.</b> {i.long}</p>)}
            <fieldset>
              <legend className="text-[10px] font-extrabold tracking-[0.12em] text-ink-muted">COST LINES, USD PER MT</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {l.costs.map((v, i) => (
                  <label key={COST_LINE_LABELS[i]} className="flex items-center gap-2 rounded-xl border border-line-soft px-3 py-1.5 text-sm">
                    <span className="flex-1">{COST_LINE_LABELS[i]}</span>
                    <span className="text-xs text-ink-muted">USD</span>
                    <input inputMode="decimal" value={v} onChange={(e) => onCost(i, e.target.value)} aria-label={`${COST_LINE_LABELS[i]}, USD per MT`}
                      className={cn('h-9 w-28 rounded-lg border-[1.5px] px-2 text-right font-mono text-sm focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/30 focus-visible:ring-offset-0', i === 0 ? 'border-blue/50' : 'border-line-strong')} />
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Other label" htmlFor={`${l.id}-other`}><Input id={`${l.id}-other`} placeholder="Name the Other line" /></Field>
              <Field label="Minimum order (MT)" htmlFor={`${l.id}-min`}><Input id={`${l.id}-min`} defaultValue={l.minimum} placeholder="Not set" className={l.minimum ? undefined : 'border-orange'} /></Field>
              <Field label="Valid until" htmlFor={`${l.id}-valid`}><Input id={`${l.id}-valid`} defaultValue="04/12/2026, 17:00" /></Field>
            </div>
          </div>
          <CostBreakdown costs={l.costs} publishedTotal={l.publishedTotal} />
        </div>
      ) : null}
    </article>
  );
}
