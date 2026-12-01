import { Check } from 'lucide-react';
import { TRADE_STAGES } from '@/components/aq-zero-design/data/this-week';
import { cn } from '@/components/aq-zero-design/lib/utils';

/** 7 trade stages: done (green tick), current (blue ring), upcoming (grey). */
export function TradeStepper({ current, dates }: { current: number; dates: string[] }) {
  return (
    <ol className="grid grid-cols-2 gap-y-5 sm:grid-cols-4 lg:grid-cols-7" aria-label="Trade stages">
      {TRADE_STAGES.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={label} className="relative flex flex-col items-center px-1 text-center" aria-current={now ? 'step' : undefined}>
            {i < TRADE_STAGES.length - 1 ? <span className={cn('absolute left-1/2 top-4 hidden h-[3px] w-full lg:block', done ? 'bg-green' : 'bg-line')} aria-hidden="true" /> : null}
            <span className={cn('relative flex size-8 items-center justify-center rounded-full border-2 text-xs font-extrabold', done && 'border-green bg-green text-white', now && 'border-blue bg-blue text-white ring-[6px] ring-blue/15', !done && !now && 'border-line-strong bg-white text-ink-subtle')}>
              {done ? <Check className="size-4" aria-label="Done" /> : now ? <span className="size-2.5 rounded-full bg-white" aria-hidden="true" /> : i + 1}
            </span>
            <span className={cn('mt-2 text-[13px] font-bold', done || now ? 'text-ink' : 'text-ink-subtle')}>{label}</span>
            <span className="text-xs text-ink-muted">{dates[i]}</span>
          </li>
        );
      })}
    </ol>
  );
}
