import { SearchInput } from '@/components/aq-zero-design/ui/search-input';
import { Segmented } from '@/components/aq-zero-design/ui/segmented';
import { Select } from '@/components/aq-zero-design/ui/select';
import type { SupplierQuote } from '@/components/aq-zero-design/types';

export type QuoteKindFilter = 'All' | SupplierQuote['kind'];
export type QuoteSourceFilter = 'All' | SupplierQuote['source'];
export type Density = 'compact' | 'comfortable';

interface QuoteToolbarProps {
  query: string;
  onQuery: (q: string) => void;
  kind: QuoteKindFilter;
  onKind: (k: QuoteKindFilter) => void;
  source: QuoteSourceFilter;
  onSource: (s: QuoteSourceFilter) => void;
  density: Density;
  onDensity: (d: Density) => void;
}

export function QuoteToolbar(p: QuoteToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-white p-4">
      <SearchInput label="Search quotes" value={p.query} onChange={p.onQuery} placeholder="Search all columns" />
      <div className="w-44"><Select aria-label="Offer status" defaultValue="All"><option value="All">Offer status: All</option></Select></div>
      <div className="w-40">
        <Select aria-label="Kind" value={p.kind} onChange={(e) => p.onKind(e.target.value as QuoteKindFilter)}>
          <option value="All">Kind: All</option><option>Weekly</option><option>RFQ reply</option>
        </Select>
      </div>
      <div className="w-44">
        <Select aria-label="Source" value={p.source} onChange={(e) => p.onSource(e.target.value as QuoteSourceFilter)}>
          <option value="All">Source: All</option><option>WeChat</option><option>Email</option><option>WhatsApp</option><option>Manual</option>
        </Select>
      </div>
      <Segmented label="Row density" className="ml-auto" value={p.density} onChange={p.onDensity} options={[{ value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Comfortable' }]} />
    </div>
  );
}
