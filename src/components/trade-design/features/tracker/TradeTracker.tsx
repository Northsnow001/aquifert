import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Card } from '@/components/trade-design/ui/card';
import { TRACKER_GROUPS, TRACKER_STEPS } from '@/components/trade-design/data/tracker';
import { groupState, stepState, stepsInGroup, trackerPill } from '@/components/trade-design/lib/tracker';
import { cn } from '@/components/trade-design/cn';
import type { TrackerPosition } from '@/components/trade-design/types';

interface TradeTrackerProps {
  current: TrackerPosition;
  title: string;
  description?: string;
  /** Closed Trade status, shown as the current place before step 1. */
  place?: string;
  placeDetail?: string;
  /** Extra row below the tracker (e.g. the desk's step controls). */
  footer?: ReactNode;
  className?: string;
}

/**
 * The shared 10-step trade tracker, grouped into Confirmation, Production, Shipping and Settlement.
 * Used on the admin (Close trade, Trade execution) and in the buyer portal.
 */
export function TradeTracker({ current, title, description, place, placeDetail, footer, className }: TradeTrackerProps) {
  const waiting = current === 0 && Boolean(place);
  return (
    <Card className={cn('px-5 py-5 md:px-6', className)}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          {description ? <p className="mt-0.5 text-[13px] text-ink-muted">{description}</p> : null}
        </div>
        <Badge tone={waiting || current > 0 ? "blue" : "dark"} className="px-3 py-1.5 text-[13px]">
          {waiting ? `Now · ${place}` : trackerPill(current)}
        </Badge>
      </div>
      {waiting ? (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border-2 border-blue bg-blue-soft px-4 py-3" aria-current="step">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-blue text-[11px] font-extrabold uppercase tracking-wide text-white ring-[6px] ring-blue/25">Now</span>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-blue">You are here</p>
            <p className="text-base font-extrabold text-navy-900">{place}</p>
            {placeDetail ? <p className="text-[13px] text-ink-muted">{placeDetail}</p> : null}
          </div>
        </div>
      ) : null}

      {/* Groups stack on phones and sit side by side from md up. */}
      <ol className="grid gap-5 md:grid-cols-[3fr_2fr_3fr_2fr] md:gap-3.5" aria-label="Trade steps">
        {TRACKER_GROUPS.map((group) => {
          const state = groupState(group.from, group.to, current);
          return (
            <li key={group.name} className="min-w-0">
              <div className={cn('h-1 rounded-full', current >= group.from ? group.accent.bg : 'bg-line', state === 'Now' && 'opacity-45')} />
              <div className="mb-3 mt-2 flex flex-wrap items-center gap-1.5">
                <span className={cn('text-[10px] font-extrabold uppercase tracking-[0.12em]', group.accent.text)}>{group.name}</span>
                <span className="text-[10px] text-ink-subtle">
                  {group.from}–{group.to}
                </span>
                {state ? (
                  <Badge tone={state === 'Done' ? 'green' : 'blue'} className="px-1.5 py-px text-[10px]">
                    {state}
                  </Badge>
                ) : null}
              </div>
              <ol className="grid grid-cols-3 gap-1.5 md:auto-cols-fr md:grid-flow-col md:grid-cols-none">
                {stepsInGroup(group.from, group.to).map((step) => {
                  const s = stepState(step, current);
                  return (
                    <li key={step} className={cn('flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2 text-center', s === 'now' && 'bg-blue-soft')} aria-current={s === 'now' ? 'step' : undefined}>
                      <span
                        className={cn(
                          'flex size-[30px] items-center justify-center rounded-full border-2 text-xs font-extrabold',
                          s === 'done' && cn(group.accent.bg, group.accent.border, 'text-white'),
                          s === 'now' && cn('size-9 bg-blue text-white ring-[6px] ring-blue/30', group.accent.border),
                          s === 'pending' && 'border-line-strong bg-white text-ink-subtle',
                        )}
                      >
                        {s === 'done' ? <Check className="size-3.5" aria-label="Done" /> : step}
                      </span>
                      <span className={cn('text-xs leading-tight', s === 'pending' ? 'font-semibold text-ink-subtle' : 'text-ink', s === 'now' ? 'font-extrabold' : 'font-semibold')}>
                        {TRACKER_STEPS[step]}
                      </span>
                      {s === 'now' ? <Badge tone="blue" className="px-1.5 py-px text-[10px]">Now</Badge> : null}
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>
      {footer ? <div className="mt-5 border-t border-line-soft pt-4">{footer}</div> : null}
    </Card>
  );
}
