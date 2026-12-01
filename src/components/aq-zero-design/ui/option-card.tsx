import { Check } from 'lucide-react';
import { cn } from '@/components/aq-zero-design/lib/utils';

interface OptionCardProps {
  label: string;
  desc?: string;
  glyph?: string;
  selected: boolean;
  onToggle: () => void;
  /** "switch" shows an on/off knob (dashboard sections); "tick" a corner tick (channels). */
  indicator?: 'switch' | 'tick';
}

/** Selectable card with a glyph tile, used for dashboard sections and channels. */
export function OptionCard({ label, desc, glyph, selected, onToggle, indicator = 'switch' }: OptionCardProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        'flex w-full items-start gap-3 rounded-tile border-[1.5px] p-4 text-left transition-shadow',
        selected ? 'border-blue bg-blue-tint shadow-selected' : 'border-line bg-white hover:border-blue/50',
      )}
    >
      {glyph ? (
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl text-base font-extrabold', selected ? 'bg-navy text-white' : 'bg-slate-chip text-slate-deep')} aria-hidden="true">
          {glyph}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">{label}</span>
        {desc ? <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">{desc}</span> : null}
      </span>
      {indicator === 'switch' ? (
        <span className={cn('relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors', selected ? 'bg-green' : 'bg-line-strong')} aria-hidden="true">
          <span className={cn('absolute top-[3px] size-[18px] rounded-full bg-white shadow transition-all', selected ? 'left-[23px]' : 'left-[3px]')} />
        </span>
      ) : (
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full border-2', selected ? 'border-blue bg-blue text-white' : 'border-line-strong')} aria-hidden="true">
          {selected ? <Check className="size-3.5" /> : null}
        </span>
      )}
    </button>
  );
}
