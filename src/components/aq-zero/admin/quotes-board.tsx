"use client";

import { useMemo, useState } from "react";
import { QuoteRow } from "@/components/aq-zero-design/features/admin/quotes/QuoteRow";
import { QuoteToolbar, type Density, type QuoteKindFilter, type QuoteSourceFilter } from "@/components/aq-zero-design/features/admin/quotes/QuoteToolbar";
import { EmptyState } from "@/components/aq-zero-design/ui/states";
import { Table, TableScroll, Th } from "@/components/aq-zero-design/ui/table";
import type { SupplierQuote } from "@/components/aq-zero-design/types";

export function QuotesBoard({ quotes }: { quotes: SupplierQuote[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<QuoteKindFilter>("All");
  const [source, setSource] = useState<QuoteSourceFilter>("All");
  const [density, setDensity] = useState<Density>("comfortable");
  const [open, setOpen] = useState("");
  const shown = useMemo(() => {
    const term = query.trim().toLowerCase();
    return quotes.filter((quote) =>
      (kind === "All" || quote.kind === kind)
      && (source === "All" || quote.source === source)
      && (!term || `${quote.rfq} ${quote.supplier ?? ""} ${quote.product} ${quote.message} ${quote.place}`.toLowerCase().includes(term)),
    );
  }, [quotes, query, kind, source]);
  return (
    <>
      <QuoteToolbar query={query} onQuery={setQuery} kind={kind} onKind={setKind} source={source} onSource={setSource} density={density} onDensity={setDensity} />
      <div className="overflow-hidden rounded-card border border-line bg-white">
        <TableScroll>
          <Table className="min-w-[980px]">
            <thead><tr><Th>Quote</Th><Th>Received</Th><Th>Supplier</Th><Th>Product</Th><Th>Price</Th><Th>Basis</Th><Th>Message</Th></tr></thead>
            <tbody>
              {shown.map((quote) => (
                <QuoteRow key={quote.id} quote={quote} open={open === quote.id} compact={density === "compact"} onToggle={() => setOpen((current) => current === quote.id ? "" : quote.id)} />
              ))}
            </tbody>
          </Table>
        </TableScroll>
        {shown.length === 0 ? <EmptyState title="No supplier quote matches" description="Try another search, or wait for this week's WeChat replies." /> : null}
      </div>
    </>
  );
}
