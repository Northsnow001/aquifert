import { cn } from '@/components/aq-zero-design/lib/utils';

export interface CountTab<T extends string> {
  value: T;
  label: string;
  count: number;
  /** Highlight the count (e.g. "Needs check" in orange). */
  urgent?: boolean;
}

interface CountTabsProps<T extends string> {
  label: string;
  tabs: CountTab<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Filter tabs with a count bubble on a grey track (aria-pressed buttons, since they filter one list). */
export function CountTabs<T extends string>({ label, tabs, value, onChange }: CountTabsProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 self-start rounded-xl bg-surface-track p-1">
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <button key={t.value} type="button" aria-pressed={on} onClick={() => onChange(t.value)}
            className={cn('inline-flex min-h-10 items-center gap-2 rounded-[9px] px-3.5 text-sm font-bold transition-colors', on ? 'bg-white text-ink shadow-tab' : 'text-ink-muted hover:text-ink')}>
            {t.label}
            <span className={cn('rounded-full px-2 py-px text-xs', t.urgent ? 'bg-orange text-white' : 'bg-line text-ink-2')}>{t.count}</span>
          </button>
        );
      })}
    </div>
  );
}
