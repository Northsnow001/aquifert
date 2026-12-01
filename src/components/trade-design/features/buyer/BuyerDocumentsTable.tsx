import { Download } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/trade-design/ui/button';
import { EmptyState } from '@/components/trade-design/ui/states';
import { Table, TableScroll, Td, Th } from '@/components/trade-design/ui/table';
import type { BuyerDocument, BuyerTrade } from '@/components/trade-design/types';

export interface BuyerDocumentRow extends BuyerDocument {
  trade: BuyerTrade;
}

/** All shared documents across the buyer's trades. Trade summaries open their A4 page. */
export function BuyerDocumentsTable({ rows }: { rows: BuyerDocumentRow[] }) {
  if (rows.length === 0) {
    return <EmptyState title="Nothing here yet" description="Firm offers, proformas and sales contracts show up as soon as the desk shares them." />;
  }
  return (
    <TableScroll>
      <Table className="min-w-[760px]">
        <thead>
          <tr>
            <Th className="font-mono">Document</Th><Th className="font-mono">Trade</Th><Th className="font-mono">Type</Th>
            <Th className="font-mono">Shared</Th><Th className="text-right font-mono">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={`${d.trade.id}-${d.id}`}>
              <Td>
                <b>{d.name}</b>
                <span className="block font-mono text-xs text-ink-subtle">{d.reference}</span>
              </Td>
              <Td className="font-mono font-bold text-blue">{d.trade.reference}</Td>
              <Td>{d.type}</Td>
              <Td className="text-ink-muted">{d.status === 'auto' ? `Auto-generated · ${d.sharedAt.toLowerCase()}` : d.sharedAt}</Td>
              <Td className="whitespace-nowrap text-right">
                <Button asChild variant="secondary" size="sm"><Link href={d.href || `/hub/trade/${encodeURIComponent(d.trade.id)}/summary`}>View</Link></Button>{' '}
                {d.type === 'Summary' ? null : <Button asChild variant="secondary" size="sm"><a href={`${d.href || ""}?download=1`}><Download />Download</a></Button>}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </TableScroll>
  );
}
