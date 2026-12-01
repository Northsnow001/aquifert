import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Td } from '@/components/aq-zero-design/ui/table';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { SupplierQuote } from '@/components/aq-zero-design/types';

interface QuoteRowProps {
  quote: SupplierQuote;
  open: boolean;
  compact: boolean;
  onToggle: () => void;
}

/** One supplier quote, expandable to the full reply and the details we read. */
export function QuoteRow({ quote: q, open, compact, onToggle }: QuoteRowProps) {
  const pad = compact ? 'py-2' : 'py-3.5';
  const badProduct = q.product.startsWith('RFQ');
  const panelId = `quote-${q.id}`;
  const facts = [
    { k: 'Quantity and packing', v: q.quantity },
    { k: 'Shipment or validity', v: q.shipment },
    { k: 'Basis and place', v: `${q.basis} ${q.place}` },
    { k: 'Linked request', v: q.rfq },
  ];
  return (
    <Fragment>
      <tr onClick={onToggle} className={cn('cursor-pointer', open ? 'bg-blue-tint' : 'hover:bg-surface-muted')}>
        <Td className={pad}>
          <button type="button" aria-expanded={open} aria-controls={panelId} onClick={(e) => { e.stopPropagation(); onToggle(); }} className="flex items-center gap-2 text-left">
            <ChevronRight className={cn('size-4 shrink-0 text-ink-muted transition-transform', open && 'rotate-90')} aria-hidden="true" />
            <span><span className="block font-mono text-xs font-bold">{q.id}</span><span className="font-mono text-xs text-blue">{q.rfq}</span></span>
          </button>
        </Td>
        <Td className={cn(pad, 'whitespace-nowrap')}><span className="block">{q.date}</span><span className="text-xs text-ink-muted">{q.time}</span></Td>
        <Td className={cn(pad, q.supplier ? 'font-bold' : 'text-ink-subtle')}>{q.supplier ?? 'No supplier'}</Td>
        <Td className={pad}><b className="block">{q.product}</b>{badProduct ? <Badge tone="red" className="mt-1">Product not read</Badge> : null}</Td>
        <Td className={cn(pad, 'whitespace-nowrap font-mono font-bold')}>{q.price}</Td>
        <Td className={pad}><b className="block">{q.basis}</b><span className="text-xs text-ink-muted">{q.place}</span></Td>
        <Td className={cn(pad, 'max-w-[320px]')}><span className="line-clamp-2 text-[13px] text-ink-2">{q.message}</span></Td>
      </tr>
      {open ? (
        <tr id={panelId} className="bg-blue-tint">
          <td colSpan={7} className="border-b border-line-soft px-5 pb-5">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <p className="whitespace-pre-line rounded-tile bg-white p-4 text-sm leading-relaxed shadow-card">{q.message}</p>
              <div className="flex flex-col gap-3">
                <dl className="grid grid-cols-2 gap-3">
                  {facts.map((f) => <div key={f.k}><dt className="text-xs text-ink-muted">{f.k}</dt><dd className="text-sm font-bold">{f.v}</dd></div>)}
                </dl>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm"><Link href="/admin/aq-zero/publish">Use in Review and publish</Link></Button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}
