import { Check, MapPin } from 'lucide-react';
import { cn } from '@/components/aq-zero-design/lib/utils';

interface ChipToggleProps {
  label: string;
  selected: boolean;
  onToggle: () => void;
  /** "check" shows a tick when selected; "pin" always shows a map pin (ports). */
  icon?: 'check' | 'pin';
  size?: 'sm' | 'md';
}

/** Multi-select chip (aria-pressed). Navy when selected. */
export function ChipToggle({ label, selected, onToggle, icon = 'check', size = 'md' }: ChipToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border-[1.5px] font-semibold transition-colors',
        size === 'md' ? 'min-h-touch px-4 text-sm' : 'min-h-[38px] px-3.5 text-[13px]',
        selected ? 'border-navy bg-navy text-white' : 'border-line-strong bg-white text-ink hover:border-ink-faint',
      )}
    >
      {icon === 'pin' ? <MapPin className="size-3.5" aria-hidden="true" /> : null}
      {icon === 'check' && selected ? <Check className="size-3.5" aria-hidden="true" /> : null}
      {label}
    </button>
  );
}

interface ChipGroupProps {
  legend: string;
  hint?: string;
  options: string[];
  isSelected: (key: string) => boolean;
  onToggle: (key: string) => void;
  icon?: 'check' | 'pin';
  size?: 'sm' | 'md';
  children?: React.ReactNode;
}

/** A labelled group of multi-select chips with a live count. */
export function ChipGroup({ legend, hint, options, isSelected, onToggle, icon, size, children }: ChipGroupProps) {
  const count = options.filter(isSelected).length;
  return (
    <fieldset>
      <legend className="text-sm font-bold">
        {legend} <span className="font-semibold text-ink-muted">· {count} selected</span>
      </legend>
      {hint ? <p className="mt-0.5 text-[13px] text-ink-muted">{hint}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <ChipToggle key={o} label={o} selected={isSelected(o)} onToggle={() => onToggle(o)} icon={icon} size={size} />
        ))}
        {children}
      </div>
    </fieldset>
  );
}
