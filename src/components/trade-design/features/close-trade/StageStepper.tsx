import { Check } from 'lucide-react';
import { cn } from '@/components/trade-design/cn';

/** Two-step stepper: Close trade (current) → Trade execution. */
export function StageStepper({ current }: { current: 1 | 2 }) {
  const steps = ['Trade Negotiation', 'Trade execution'];
  return (
    <ol className="grid grid-cols-2 rounded-card border border-line bg-white p-4" aria-label="Trade stages">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const now = n === current;
        return (
          <li key={label} className="relative flex items-center gap-3" aria-current={now ? 'step' : undefined}>
            {i === 0 ? <span className="absolute left-12 right-4 top-1/2 h-0.5 -translate-y-1/2 bg-line" aria-hidden="true" /> : null}
            <span
              className={cn(
                'relative z-10 flex size-9 items-center justify-center rounded-full border-2 text-sm font-extrabold',
                done && 'border-green bg-green text-white',
                now && 'border-blue bg-blue text-white ring-[5px] ring-blue/15',
                !done && !now && 'border-line-strong bg-white text-ink-subtle',
              )}
            >
              {done ? <Check className="size-4" aria-label="Done" /> : n}
            </span>
            <span className={cn('relative z-10 bg-white pr-2 text-sm font-bold', !done && !now && 'text-ink-subtle')}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
