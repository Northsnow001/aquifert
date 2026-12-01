import { Switch } from '@/components/aq-zero-design/ui/switch';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { WelcomeQuestion } from '@/components/aq-zero-design/types';

interface WelcomeQuestionsProps {
  questions: WelcomeQuestion[];
  onChange: (index: number, patch: Partial<WelcomeQuestion>) => void;
}

/** Welcome pop-up questions: show/hide each one and mark it required or optional. */
export function WelcomeQuestions({ questions, onChange }: WelcomeQuestionsProps) {
  return (
    <ol className="flex flex-col gap-2">
      {questions.map((q, i) => (
        <li key={q.label} className={cn('flex flex-wrap items-center gap-3 rounded-tile border border-line p-3', q.shown ? 'bg-white' : 'bg-surface-muted text-ink-subtle')}>
          <span className="flex size-7 items-center justify-center rounded-full bg-slate-chip text-xs font-extrabold text-slate-deep" aria-hidden="true">{i + 1}</span>
          <span className="min-w-[200px] flex-1">
            <b className="block text-sm">{q.label}</b>
            <span className="text-xs text-ink-muted">Step {q.step} · {q.options} options · several can be picked</span>
          </span>
          <button type="button" aria-pressed={q.required} onClick={() => onChange(i, { required: !q.required })}
            className={cn('min-h-9 rounded-full border-[1.5px] px-3 text-xs font-bold', q.required ? 'border-navy bg-navy text-white' : 'border-line-strong bg-white text-ink-2')}>
            {q.required ? 'Required' : 'Optional'}
          </button>
          <Switch checked={q.shown} onCheckedChange={(on) => onChange(i, { shown: on })} aria-label={`Show "${q.label}" in the welcome pop-up`} />
        </li>
      ))}
    </ol>
  );
}
