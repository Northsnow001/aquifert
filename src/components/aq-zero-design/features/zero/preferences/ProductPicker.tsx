import { Check } from 'lucide-react';
import { usePreferences } from '@/components/aq-zero-design/hooks/usePreferences';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { ProductOption } from '@/components/aq-zero-design/types';

/** Product cards with photos (multi-select). Shared by the welcome pop-up and Preferences. */
export function ProductPicker({ columns = 'md:grid-cols-4', products }: { columns?: string; products: ProductOption[] }) {
  const { isSelected, toggle } = usePreferences();
  if (!products.length) return <p className="text-sm text-ink-muted">No catalogue product is visible yet.</p>;
  return (
    <div role="group" aria-label="Products" className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3', columns)}>
      {products.map((p) => {
        const on = isSelected('prod', p.id);
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle('prod', p.id)}
            className={cn('overflow-hidden rounded-tile border-[1.5px] bg-white text-left transition-shadow', on ? 'border-blue shadow-selected' : 'border-line hover:border-blue/50')}
          >
            <span className="relative block h-24 bg-slate-chip">
              {p.image ? <img src={p.image} alt="" className="size-full object-cover" loading="lazy" /> : null}
              <span className={cn('absolute right-2 top-2 flex size-6 items-center justify-center rounded-full border-2 border-white', on ? 'bg-blue text-white' : 'bg-white/35')} aria-hidden="true">
                {on ? <Check className="size-3.5" /> : null}
              </span>
            </span>
            <span className={cn('block px-3 py-2.5', on && 'bg-blue-tint')}>
              <span className="block text-sm font-bold">{p.label}</span>
              <span className="block text-xs text-ink-muted">{p.spec}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
