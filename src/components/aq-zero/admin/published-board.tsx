"use client";

import { useState } from "react";
import { PublishedRow } from "@/components/aq-zero-design/features/admin/published/PublishedRow";
import { EmptyState } from "@/components/aq-zero-design/ui/states";
import { Table, TableScroll, Th } from "@/components/aq-zero-design/ui/table";
import type { PublishedPrice } from "@/components/aq-zero-design/types";

export function PublishedBoard({ prices }: { prices: PublishedPrice[] }) {
  const [open, setOpen] = useState("");
  return (
    <div className="overflow-hidden rounded-card border border-line bg-white">
      <TableScroll>
        <Table className="min-w-[980px]">
          <thead>
            <tr><Th>Product</Th><Th>Basis and location</Th><Th>Published price</Th><Th>Source</Th><Th>Valid until</Th><Th>Catalogue</Th><Th><span className="sr-only">Details</span></Th></tr>
          </thead>
          <tbody>
            {prices.map((price) => <PublishedRow key={price.id} price={price} open={open === price.id} onToggle={() => setOpen((current) => current === price.id ? "" : price.id)} />)}
          </tbody>
        </Table>
      </TableScroll>
      {prices.length === 0 ? <EmptyState title="No live price yet" description="Accept a supplier quote, then review and publish it." /> : null}
    </div>
  );
}
