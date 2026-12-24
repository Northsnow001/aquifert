import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/trade-design/ui/badge';
import { SegmentBar } from '@/components/trade-design/ui/segment-bar';
import { EmptyState } from '@/components/trade-design/ui/states';
import { Table, TableScroll, Td, Th } from '@/components/trade-design/ui/table';
import { CLOSE_TRADE_STATUS_META } from '@/components/trade-design/data/meta';
import { formatMT } from '@/components/trade-design/lib/format';
import { cn } from '@/components/trade-design/cn';
import type { CloseTradeRow } from '@/components/trade-design/types';

const TINTS = ['bg-blue-soft text-blue', 'bg-green-soft text-green-text', 'bg-orange-soft text-orange-text', 'bg-amber-soft text-amber-text', 'bg-slate-chip text-slate-deep'];

/** Close trade list rows: request, status, stage line, next step and a link to the trade. */
export function CloseTradeTable({ rows }: { rows: CloseTradeRow[] }) {
  if (rows.length === 0) {
    return <EmptyState title="No requests match" description="Try another status or clear the search." />;
  }
  return (
    <TableScroll>
      <Table className="min-w-[960px]">
        <thead>
          <tr>
            <Th>Request</Th>
            <Th>Status</Th>
            <Th>Stage</Th>
            <Th>Next step</Th>
            <Th className="text-right">
              <span className="sr-only">Open</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const meta = CLOSE_TRADE_STATUS_META[row.status];
            const href = `/admin/desk/${row.id}`;
            const cell = "block px-3.5 py-3 text-inherit no-underline";
            return (
              <tr key={row.id} className="cursor-pointer hover:bg-surface-muted">
                <Td className="p-0">
                  <Link href={href} className={cn(cell, "flex items-center gap-3")} aria-label={`Open ${row.reference} ${row.product}`}>
                    <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold', TINTS[i % TINTS.length])} aria-hidden="true">
                      {row.product.charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold">{row.product}</p>
                      <p className="text-[13px] text-ink-muted">Specification: {row.specification || "to confirm"}</p>
                      <p className="text-[13px] text-ink-muted">
                        {row.buyerName} · {formatMT(row.quantityMT)} → {row.destination ?? 'to confirm'}
                      </p>
                      <p className="font-mono text-[11px] text-ink-subtle">{row.reference}</p>
                    </div>
                  </Link>
                </Td>
                <Td className="p-0">
                  <Link href={href} tabIndex={-1} aria-hidden="true" className={cell}>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </Link>
                </Td>
                <Td className="p-0">
                  <Link href={href} tabIndex={-1} aria-hidden="true" className={cell}>
                    <SegmentBar total={2} done={0} showCurrent doneClass="bg-blue" className="w-28" label="Stage 1 of 2" />
                    <p className="mt-1.5 text-xs text-ink-muted">{meta.line}</p>
                  </Link>
                </Td>
                <Td className="p-0 text-[13px]">
                  <Link href={href} tabIndex={-1} aria-hidden="true" className={cell}>
                    {meta.next}
                  </Link>
                </Td>
                <Td className="p-0 text-right">
                  <Link href={href} tabIndex={-1} aria-hidden="true" className={cn(cell, "text-right")}>
                    <span className="inline-flex size-10 items-center justify-center rounded-full border border-line">
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </Link>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </TableScroll>
  );
}
