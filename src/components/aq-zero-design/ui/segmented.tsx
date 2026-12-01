import { cn } from '@/components/aq-zero-design/lib/utils';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /** "track" = grey well with white active pill (filters); "solid" = navy active chip. */
  look?: 'track' | 'solid';
}

/** Single-choice filter group using aria-pressed buttons. */
export function Segmented<T extends string>({ label, options, value, onChange, className, look = 'track' }: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex flex-wrap gap-1', look === 'track' && 'rounded-xl bg-page p-1', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'min-h-[38px] rounded-[9px] px-3.5 text-sm font-bold transition-colors',
              look === 'track' && (active ? 'bg-white text-ink shadow-tab' : 'text-ink-muted hover:text-ink'),
              look === 'solid' &&
                (active ? 'border-[1.5px] border-navy bg-navy text-white' : 'border-[1.5px] border-line-strong bg-white text-ink'),
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
