"use client";

import { ChevronDown } from 'lucide-react';
import { Fragment, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { setOfferShortlistAction } from '@/app/admin/(console)/desk/actions';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import { Table, TableScroll, Td, Th } from '@/components/trade-design/ui/table';
import { formatMT } from '@/components/trade-design/lib/format';
import { cn } from '@/components/trade-design/cn';
import type { SupplierQuote } from '@/components/trade-design/types';
import { recommendedOffer } from '@/lib/desk-hitl/logic';
import { shownSpecification } from '@/lib/whatsapp/rfq-collect-logic';
import type { DeskDeal } from '@/lib/desk-hitl/types';
import { QuoteDetails } from './QuoteDetails';

/** Every supplier quote, with expandable detail rows. One list for this trade. */
export function SupplierQuotesTable({ deal, quotes, activeId, onUse }: { deal: DeskDeal; quotes: SupplierQuote[]; activeId?: string; onUse?: (offerId: string) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [openId, setOpenId] = useState<string | null>(activeId || null);
  const best = quotes.length ? Math.min(...quotes.map((q) => q.pricePerMT)) : null;
  const waiting = deal.status === 'waiting_desk';
  const choiceOpen = deal.status !== 'closed' && deal.firmOffer?.status !== 'sent';
  const recommendedId = recommendedOffer(deal.offers)?.id ?? '';

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div>
          <CardTitle className="text-eyebrow uppercase text-blue">Supplier quotes</CardTitle>
          <CardDescription>Desk only. Select the supplier you want. The lowest price is a recommendation. Supplier names and costs never reach the buyer.</CardDescription>
        </div>
      </CardHeader>
      <TableScroll>
        <Table>
          <thead>
            <tr>
              <Th>Supplier</Th>
              <Th>Product</Th>
              <Th>Specification</Th>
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
              const selected = Boolean(activeId) && quote.id === activeId;
              return (
                <Fragment key={quote.id}>
                  <tr className={cn(selected && 'bg-green-tint')}>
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
                        {selected ? <Badge tone="green">Selected</Badge> : null}
                        {quote.id === recommendedId ? <Badge tone="amber">Lowest</Badge> : null}
                      </button>
                    </Td>
                    <Td>{deal.product || "—"}</Td>
                    <Td>{shownSpecification(deal.product, deal.specification) || "to confirm"}</Td>
                    <Td className="font-mono font-bold">{quote.pricePerMT}</Td>
                    <Td className="text-[13px] text-ink-muted">{best == null ? '—' : quote.pricePerMT === best ? 'Lowest' : `+${quote.pricePerMT - best}`}</Td>
                    <Td>{formatMT(quote.quantityMT)}</Td>
                    <Td><Badge tone="green">{quote.channel}</Badge></Td>
                    <Td className="text-[13px]">{quote.receivedAt}</Td>
                    <Td className="text-[13px]">{received} of {quote.documents.length}</Td>
                    <Td>
                      <div className="flex flex-col items-start gap-1">
                        {choiceOpen && quote.onShortlist && !selected ? (
                          <Button type="button" variant="blue" size="sm" onClick={() => onUse?.(quote.id)}>
                            Select
                          </Button>
                        ) : null}
                        {waiting ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={pending}
                            onClick={() => start(async () => {
                              const result = await setOfferShortlistAction({ id: deal.id, offerId: quote.id, shortlisted: !quote.onShortlist });
                              if (!result.ok) { toast.error(result.message); return; }
                              toast.success(quote.onShortlist ? `${quote.supplierName} was removed from the shortlist.` : `${quote.supplierName} is on the shortlist.`);
                              router.refresh();
                            })}
                          >
                            {quote.onShortlist ? 'Remove' : 'Add'}
                          </Button>
                        ) : quote.onShortlist ? <Badge tone="blue">On shortlist</Badge> : <Badge>Off</Badge>}
                      </div>
                    </Td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </Table>
      </TableScroll>
      {(() => {
        const quote = quotes.find((item) => item.id === openId);
        const offer = quote ? deal.offers.find((item) => item.id === quote.id) : null;
        if (!quote || !offer) return null;
        return (
          <div id={`quote-${quote.id}`} className="border-t border-line">
            <QuoteDetails quote={quote} deal={deal} offer={offer} active={quote.id === activeId} onUse={onUse} />
          </div>
        );
      })()}
    </Card>
  );
}
