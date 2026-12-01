import Link from 'next/link';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Table, TableScroll, Td, Th } from '@/components/aq-zero-design/ui/table';
import { CATEGORY_TEXT } from '@/components/aq-zero-design/data/catalogue';
import { formatNumber } from '@/components/aq-zero-design/lib/format';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { CatalogueProduct } from '@/components/aq-zero-design/types';
import { ChangeChip } from '../this-week/ChangeChip';

export function ProductTable({ products, isMine }: { products: CatalogueProduct[]; isMine: (p: CatalogueProduct) => boolean }) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-white">
      <TableScroll>
        <Table className="min-w-[980px]">
          <thead>
            <tr><Th>Product</Th><Th>Category</Th><Th>Origin</Th><Th>Term</Th><Th>Min. lot</Th><Th className="text-right">This week (USD/MT)</Th><Th>W/W</Th><Th><span className="sr-only">Action</span></Th></tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-surface-muted">
                <Td>
                  <span className="flex items-center gap-3">
                    <img src={p.image} alt="" className="size-10 rounded-lg object-cover" loading="lazy" />
                    <span>
                      <b>{p.name}</b>
                      {isMine(p) ? <span className="ml-2 rounded-full bg-green-soft px-2 py-0.5 text-[10px] font-extrabold tracking-[0.06em] text-green-text">ON YOUR LIST</span> : null}
                      <span className="block text-xs text-ink-muted">{p.spec}</span>
                    </span>
                  </span>
                </Td>
                <Td className={cn('text-xs font-extrabold tracking-[0.08em]', CATEGORY_TEXT[p.category])}>{p.category.toUpperCase()}</Td>
                <Td>{p.origin}</Td>
                <Td>{p.incoterm}</Td>
                <Td>{p.minimum}</Td>
                <Td className="text-right font-mono text-base font-bold">{formatNumber(p.price)}</Td>
                <Td><ChangeChip change={p.change} short unknown={p.changeKnown === false} /></Td>
                <Td>{p.price > 0 ? <Button asChild size="sm" variant="secondary"><Link href={`/hub/aq-zero/catalogue?request=${p.id}#request`}>Request firm offer</Link></Button> : <span className="text-xs text-ink-muted">No price</span>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableScroll>
    </div>
  );
}
