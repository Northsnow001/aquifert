import { Checkbox } from '@/components/aq-zero-design/ui/checkbox';
import { Select } from '@/components/aq-zero-design/ui/select';
import { Switch } from '@/components/aq-zero-design/ui/switch';
import { Td } from '@/components/aq-zero-design/ui/table';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { AdminCatalogueProduct } from '@/components/aq-zero-design/types';

interface CatalogueRowProps {
  item: AdminCatalogueProduct;
  categories: string[];
  dirty: boolean;
  checked: boolean;
  onCheck: () => void;
  onChange: (patch: Partial<AdminCatalogueProduct>) => void;
}

export function CatalogueRow({ item: x, categories, dirty, checked, onCheck, onChange }: CatalogueRowProps) {
  const id = `cat-${x.key}`;
  return (
    <tr className={dirty ? 'bg-blue-tint' : 'hover:bg-surface-muted'}>
      <Td><Checkbox checked={checked} onChange={onCheck} aria-label={`Select ${x.name}`} /></Td>
      <Td>
        <span className="flex items-center gap-2">
          {dirty ? <span className="size-2 shrink-0 rounded-full bg-blue" title="Unsaved" aria-label="Unsaved change" /> : null}
          <span><b className="block">{x.name}</b><span className="font-mono text-xs text-ink-muted">{x.code}</span></span>
          {x.livePrice ? <span className="rounded-full bg-green-soft px-2 py-0.5 text-[11px] font-bold text-green-text">Live · USD {x.livePrice}</span> : null}
        </span>
      </Td>
      <Td className="min-w-[220px]">
        <div className="flex items-center gap-2">
          <div className="w-40">
            <Select aria-label={`Category for ${x.name}`} value={x.category} onChange={(e) => onChange({ category: e.target.value })} className={x.category ? undefined : 'border-orange'}>
              <option value="">Choose</option>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </div>
          {!x.category && x.suggestedCategory ? (
            <button type="button" onClick={() => onChange({ category: x.suggestedCategory })} className="whitespace-nowrap rounded-full bg-blue-soft px-2.5 py-1 text-xs font-bold text-blue hover:bg-blue-line">Use {x.suggestedCategory}</button>
          ) : null}
        </div>
      </Td>
      <Td>
        <input inputMode="numeric" aria-label={`Minimum quantity in MT for ${x.name}`} value={x.minimum} onChange={(e) => onChange({ minimum: e.target.value.replace(/[^\d,]/g, '') })} placeholder="—"
          className="h-10 w-28 rounded-[10px] border-[1.5px] border-line-strong px-3 text-right font-mono text-sm focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/30 focus-visible:ring-offset-0" />
      </Td>
      <Td>
        <span className="flex items-center gap-2">
          <Switch id={id} checked={x.visible} onCheckedChange={(on) => onChange({ visible: on })} />
          <label htmlFor={id} className={cn('text-sm font-bold', x.visible ? 'text-green-text' : 'text-ink-muted')}>{x.visible ? 'Visible' : 'Hidden'}</label>
        </span>
      </Td>
    </tr>
  );
}
