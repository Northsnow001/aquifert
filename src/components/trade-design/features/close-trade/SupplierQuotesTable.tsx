import { ChevronDown } from 'lucide-react';
import { Fragment, useState } from 'react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import { Table, TableScroll, Td, Th } from '@/components/trade-design/ui/table';
import { formatMT } from '@/components/trade-design/lib/format';
import { cn } from '@/components/trade-design/cn';
import type { SupplierQuote } from '@/components/trade-design/types';
import type { DeskDeal } from '@/lib/desk-hitl/types';
import { QuoteDetails } from './QuoteDetails';

/** Step 1 of Close trade: every supplier quote, with expandable detail rows. */
export function SupplierQuotesTable({ deal, quotes }: { deal: DeskDeal; quotes: SupplierQuote[] }) {
  const [openId, setOpenId] = useState<string | null>(quotes.find((q) => q.chosen)?.id ?? null);
  const best = Math.min(...quotes.map((q) => q.pricePerMT));

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div>
          <CardTitle className="text-eyebrow uppercase text-blue">1 · Supplier quotes</CardTitle>
          <CardDescription>Desk only. Supplier names and costs never reach the buyer.</CardDescription>
        </div>
      </CardHeader>
      <TableScroll>
        <Table className="min-w-[900px]">
          <thead>
            <tr>
              <Th>Supplier</Th>
              <Th>USD / MT</Th>
              <Th>vs best</Th>
              <Th>Quantity</Th>
              <Th>Channel</Th>
              <Th>Received</Th>
              <Th>Documents</Th>
              <Th>Shortlist</Th>
            </tr>
          </thead>
          <tbody>
            {quotes.map((quote) => {
              const open = openId === quote.id;
              const offer = deal.offers.find((item) => item.id === quote.id);
              const received = quote.documents.filter((d) => d.status === 'received').length;
              return (
                <Fragment key={quote.id}>
                  <tr className={cn(quote.chosen && 'bg-green-tint')}>
                    <Td>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`quote-${quote.id}`}
                        onClick={() => setOpenId(open ? null : quote.id)}
                        className="flex items-center gap-2 font-bold"
                      >
                        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
                        {quote.supplierName}
                        {quote.chosen ? <Badge tone="green">Chosen</Badge> : null}
                      </button>
                    </Td>
                    <Td className="font-mono font-bold">{quote.pricePerMT}</Td>
                    <Td className="text-[13px] text-ink-muted">{quote.pricePerMT === best ? 'Best' : `+${quote.pricePerMT - best}`}</Td>
                    <Td>{formatMT(quote.quantityMT)}</Td>
                    <Td><Badge tone="green">{quote.channel}</Badge></Td>
                    <Td className="text-[13px]">{quote.receivedAt}</Td>
                    <Td className="text-[13px]">{received} of {quote.documents.length}</Td>
                    <Td>{quote.onShortlist ? <Badge tone="blue">On shortlist</Badge> : <Badge>Off</Badge>}</Td>
                  </tr>
                  {open ? (
                    <tr id={`quote-${quote.id}`}>
                      <td colSpan={8} className="border-b border-line-soft p-0">
                        {offer ? <QuoteDetails quote={quote} deal={deal} offer={offer} /> : null}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </Table>
      </TableScroll>
    </Card>
  );
}
