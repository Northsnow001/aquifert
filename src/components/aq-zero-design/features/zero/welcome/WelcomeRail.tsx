import { Check } from 'lucide-react';
import { cn } from '@/components/aq-zero-design/lib/utils';
import { WELCOME_STEPS } from './steps';

/** Left rail listing the steps, with done / current / upcoming states. */
export function WelcomeRail({ step }: { step: number }) {
  return (
    <div className="hidden flex-col border-r border-black/[.06] bg-[#eef1f4] p-6 text-ink md:flex">
      <p className="flex items-center gap-2 text-xs font-extrabold tracking-[0.14em]">
        <span className="flex size-7 items-center justify-center rounded-lg bg-brand text-white" aria-hidden="true">Z</span>AQ ZERO
      </p>
      <ol className="mt-6 flex flex-col gap-1" aria-label="Set-up steps">
        {WELCOME_STEPS.map((s, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={s.title} aria-current={current ? 'step' : undefined} className={cn('flex items-center gap-3 rounded-xl px-2.5 py-2', current && 'bg-white shadow-[0_1px_2px_rgb(16_38_59/0.06)]')}>
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold',
                  done && 'border-green bg-green text-white',
                  current && 'border-navy bg-navy text-white',
                  !done && !current && 'border-line-strong text-ink-muted',
                )}
              >
                {done ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
              </span>
              <span>
                <span className={cn('block text-sm font-bold', done || current ? 'text-ink' : 'text-ink-muted')}>{s.title}</span>
                <span className="block text-xs text-ink-muted">{s.sub}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-auto pt-6 text-xs leading-relaxed text-ink-muted">You can change any of this later in Preferences.</p>
    </div>
  );
}
