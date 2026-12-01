import { Check } from 'lucide-react';
import { cn } from '@/components/aq-zero-design/lib/utils';
import { WELCOME_STEPS } from './steps';

/** Dark left rail listing the steps, with done / current / upcoming states. */
export function WelcomeRail({ step }: { step: number }) {
  return (
    <div className="hidden flex-col bg-rail p-6 text-white md:flex">
      <p className="flex items-center gap-2 text-xs font-extrabold tracking-[0.14em]">
        <span className="flex size-7 items-center justify-center rounded-lg bg-brand" aria-hidden="true">Z</span>AQ ZERO
      </p>
      <ol className="mt-6 flex flex-col gap-1" aria-label="Set-up steps">
        {WELCOME_STEPS.map((s, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={s.title} aria-current={current ? 'step' : undefined} className={cn('flex items-center gap-3 rounded-xl px-2.5 py-2', current && 'bg-white/10')}>
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold',
                  done && 'border-green bg-green text-white',
                  current && 'border-white bg-white text-navy',
                  !done && !current && 'border-rail-line text-rail-muted',
                )}
              >
                {done ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
              </span>
              <span>
                <span className={cn('block text-sm font-bold', done || current ? 'text-white' : 'text-rail-muted')}>{s.title}</span>
                <span className="block text-xs text-rail-muted">{s.sub}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-auto pt-6 text-xs leading-relaxed text-rail-muted">You can change any of this later in Preferences.</p>
    </div>
  );
}
