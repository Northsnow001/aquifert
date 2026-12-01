import { ChipToggle } from '@/components/aq-zero-design/ui/chip-toggle';
import { CountTabs, type CountTab } from '@/components/aq-zero-design/ui/count-tabs';
import { SearchInput } from '@/components/aq-zero-design/ui/search-input';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { ReplyStatus } from '@/components/aq-zero-design/types';

export type ReplyTab = ReplyStatus | 'all';

interface ReplyFiltersProps {
  tabs: CountTab<ReplyTab>[];
  tab: ReplyTab;
  onTab: (t: ReplyTab) => void;
  query: string;
  onQuery: (q: string) => void;
  products: string[];
  product: string;
  onProduct: (p: string) => void;
  flaggedOnly: boolean;
  onFlaggedOnly: (on: boolean) => void;
}

export function ReplyFilters(p: ReplyFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-line bg-white p-4">
      <CountTabs label="Reply status" tabs={p.tabs} value={p.tab} onChange={p.onTab} />
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search replies" value={p.query} onChange={p.onQuery} placeholder="Product, supplier or text in the message" className="sm:w-80" />
        <div role="group" aria-label="Product" className="flex flex-wrap gap-2">
          {p.products.map((x) => <ChipToggle key={x} label={x} size="sm" selected={p.product === x} onToggle={() => p.onProduct(x)} />)}
        </div>
        <button type="button" aria-pressed={p.flaggedOnly} onClick={() => p.onFlaggedOnly(!p.flaggedOnly)}
          className={cn('min-h-[38px] rounded-full border-[1.5px] px-3.5 text-[13px] font-bold', p.flaggedOnly ? 'border-red-text bg-red-text text-white' : 'border-line-strong bg-white text-red-text hover:border-red-text')}>
          ⚑ Flagged only
        </button>
      </div>
    </div>
  );
}
