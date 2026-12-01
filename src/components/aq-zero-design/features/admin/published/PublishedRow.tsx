import { ChevronDown } from 'lucide-react';
import { Fragment } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Td } from '@/components/aq-zero-design/ui/table';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { PublishedPrice } from '@/components/aq-zero-design/types';

interface PublishedRowProps {
  price: PublishedPrice;
  open: boolean;
  onToggle: () => void;
}

export function PublishedRow({ price: p, open, onToggle }: PublishedRowProps) {
  const panelId = `pub-${p.id}`;
  return (
    <Fragment>
      <tr onClick={onToggle} className={cn('cursor-pointer', open ? 'bg-blue-tint' : 'hover:bg-surface-muted')}>
        <Td>
          <span className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-slate-chip font-extrabold text-slate-deep" aria-hidden="true">{p.name[0]}</span>
            <span><b className="block">{p.name}</b><span className="text-xs text-ink-muted">{p.supplier}</span></span>
          </span>
        </Td>
        <Td><span className="flex flex-wrap gap-1"><Badge tone="slate">{p.basis}</Badge><Badge tone={p.location ? 'slate' : 'amber'}>{p.location || 'No location'}</Badge></span></Td>
        <Td><b className="block font-mono">{p.price}</b><span className="text-xs text-ink-muted">per MT · at cost, no margin</span></Td>
        <Td><Link href="/admin/aq-zero/quotes" onClick={(e) => e.stopPropagation()} className="block text-sm font-bold text-blue hover:underline">Supplier quote</Link><span className="font-mono text-xs text-ink-muted">{p.rfq}</span></Td>
        <Td className="whitespace-nowrap"><span className="block">{p.validLabel || "Validity not stored"}</span></Td>
        <Td><Badge tone={p.visibility === "Visible" ? "green" : "red"}>{p.visibility || "Live"}</Badge></Td>
        <Td>
          <button type="button" aria-expanded={open} aria-controls={panelId} aria-label={`${open ? 'Hide' : 'Show'} cost lines for ${p.name}`} onClick={(e) => { e.stopPropagation(); onToggle(); }} className="rounded-md p-1 hover:bg-line-soft">
            <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
          </button>
        </Td>
      </tr>
      {open ? (
        <tr id={panelId} className="bg-blue-tint">
          <td colSpan={7} className="border-b border-line-soft px-5 pb-5">
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <dl className="rounded-tile bg-white p-4 text-sm shadow-card">
                <p className="mb-2 text-[10px] font-extrabold tracking-[0.12em] text-ink-muted">COST LINES</p>
                {(p.costs && p.costs.length ? p.costs : [{ label: "Published total", amount: p.price }]).map((cost) => (
                  <div key={cost.label} className="flex justify-between"><dt>{cost.label}</dt><dd className="font-mono">{cost.amount}</dd></div>
                ))}
              </dl>
              <div className="flex flex-col gap-3">
                {p.note ? <p className="rounded-xl bg-amber-soft px-3 py-2 text-[13px] text-amber-text">{p.note}</p> : null}
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm"><Link href="/admin/aq-zero/publish">Edit cost lines</Link></Button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}
