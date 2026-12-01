import Link from 'next/link';
import { Badge, type BadgeTone } from '@/components/aq-zero-design/ui/badge';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { CycleFocus, CycleStep } from '@/components/aq-zero-design/types';

/** The weekly price cycle strip. `focus` rings the step this page belongs to. */
export function AdminCycle({
  focus,
  weekLabel,
  status,
  statusTone = 'green',
  steps,
  next,
}: {
  focus?: CycleFocus;
  weekLabel: string;
  status: string;
  statusTone?: BadgeTone;
  steps: CycleStep[];
  next: { title: string; body: string };
}) {
  return (
    <section aria-label="Weekly price cycle" className="grid gap-4 rounded-card border border-line bg-white p-5 xl:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-eyebrow uppercase text-ink-muted">Weekly price cycle</p>
          <p className="text-sm font-bold">{weekLabel}</p>
          <Badge tone={statusTone}>{status}</Badge>
        </div>
        <ol className="mt-4 grid grid-cols-2 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
          {steps.map((step, index) => {
            const on = step.id === focus;
            const last = index === steps.length - 1;
            return (
              <li key={step.id} className="relative pr-3">
                {!last ? <span className={cn('absolute left-8 right-0 top-[13px] hidden h-0.5 lg:block', step.state === 'done' ? 'bg-green' : 'bg-line')} aria-hidden="true" /> : null}
                <Link href={step.to} aria-current={on ? 'step' : undefined} className="group relative flex flex-col items-start gap-2 rounded-lg">
                  <span className={cn('flex size-7 items-center justify-center rounded-full border-2 text-xs font-extrabold',
                    step.state === 'done' && 'border-green bg-green text-white',
                    step.state === 'warn' && 'border-orange bg-orange text-white',
                    step.state === 'todo' && 'border-blue bg-white text-blue',
                    on && (step.state === 'warn' ? 'ring-[6px] ring-orange/20' : 'ring-[6px] ring-blue/20'))}>
                    {step.state === 'done' ? '✓' : step.state === 'warn' ? '!' : index + 1}
                  </span>
                  <span>
                    <span className={cn('block text-sm font-bold group-hover:underline', on ? 'text-ink' : 'text-ink-2')}>{step.label}</span>
                    <span className={cn('block text-xs', step.state === 'warn' ? 'font-bold text-orange-text' : 'text-ink-muted')}>{step.sub}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="rounded-tile bg-navy p-4 text-white">
        <p className="text-[10px] font-extrabold tracking-[0.14em] text-brand-mint">THIS WEEK</p>
        <p className="mt-1 font-bold">{next.title}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#C3CCD9]">{next.body}</p>
      </div>
    </section>
  );
}
