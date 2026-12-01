import { LayoutGrid, List } from 'lucide-react';
import { ChipToggle } from '@/components/aq-zero-design/ui/chip-toggle';
import { SearchInput } from '@/components/aq-zero-design/ui/search-input';
import { Switch } from '@/components/aq-zero-design/ui/switch';
import { CATEGORIES } from '@/components/aq-zero-design/data/catalogue';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { ProductCategory } from '@/components/aq-zero-design/types';

export type CatalogueView = 'grid' | 'list';

interface CatalogueToolbarProps {
  query: string;
  onQuery: (q: string) => void;
  category: ProductCategory | 'All';
  onCategory: (c: ProductCategory | 'All') => void;
  mineOnly: boolean;
  onMineOnly: (on: boolean) => void;
  view: CatalogueView;
  onView: (v: CatalogueView) => void;
}

export function CatalogueToolbar({ query, onQuery, category, onCategory, mineOnly, onMineOnly, view, onView }: CatalogueToolbarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput label="Search the catalogue" value={query} onChange={onQuery} placeholder="Search by product, grade or origin" className="sm:w-80" />
        <div className="flex items-center gap-2">
          <Switch id="mine-only" checked={mineOnly} onCheckedChange={onMineOnly} />
          <label htmlFor="mine-only" className="text-sm font-semibold">My products only</label>
        </div>
        <div role="group" aria-label="View" className="ml-auto flex rounded-xl bg-page p-1">
          {([['grid', LayoutGrid, 'Tile view'], ['list', List, 'List view']] as const).map(([v, Icon, label]) => (
            <button key={v} type="button" aria-pressed={view === v} aria-label={label} onClick={() => onView(v)} className={cn('flex size-9 items-center justify-center rounded-lg', view === v ? 'bg-navy text-white' : 'text-ink-2')}>
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
        {(['All', ...CATEGORIES] as const).map((c) => (
          <ChipToggle key={c} label={c} size="sm" selected={category === c} onToggle={() => onCategory(c)} icon="check" />
        ))}
      </div>
    </div>
  );
}
