"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BulkBar } from "@/components/aq-zero-design/features/admin/prices/BulkBar";
import { ReplyDetail } from "@/components/aq-zero-design/features/admin/prices/ReplyDetail";
import { ReplyFilters, type ReplyTab } from "@/components/aq-zero-design/features/admin/prices/ReplyFilters";
import { ReplyRow } from "@/components/aq-zero-design/features/admin/prices/ReplyRow";
import { Button } from "@/components/aq-zero-design/ui/button";
import { EmptyState } from "@/components/aq-zero-design/ui/states";
import { Table, TableScroll, Th } from "@/components/aq-zero-design/ui/table";
import { tableFlags } from "@/components/aq-zero-design/lib/replyChecks";
import type { ReplyFlag, ReplyStatus, SupplierReply } from "@/components/aq-zero-design/types";
import { bulkReviewAction, manualQuoteAction, reviewQuoteAction } from "@/app/admin/aq-zero/actions";

export type SupplierReplyView = {
  reply: SupplierReply;
  flags: ReplyFlag[];
  status: ReplyStatus;
};

async function decide(ids: string[], status: ReplyStatus) {
  const reason = status === "rejected" ? window.prompt("Reason for rejecting these replies") ?? "" : "";
  if (status === "rejected" && !reason.trim()) return;
  const data = new FormData();
  data.set("decision", status === "rejected" ? "reject" : "accept");
  data.set("reason", reason);
  for (const id of ids) data.append("quoteId", id);
  if (ids.length === 1) await reviewQuoteAction(data);
  else await bulkReviewAction(data);
}

export function SupplierPricesBoard({ rows, suppliers }: { rows: SupplierReplyView[]; suppliers: string[] }) {
  const [tab, setTab] = useState<ReplyTab>("check");
  const [query, setQuery] = useState("");
  const [product, setProduct] = useState("All");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [activeId, setActiveId] = useState(rows[0]?.reply.id ?? "");
  const [pending, start] = useTransition();
  const products = ["All", ...Array.from(new Set(rows.map((row) => row.reply.product).filter(Boolean)))];
  const counts = {
    check: rows.filter((row) => row.status === "check").length,
    accepted: rows.filter((row) => row.status === "accepted").length,
    rejected: rows.filter((row) => row.status === "rejected").length,
    all: rows.length,
  };
  const shown = useMemo(() => {
    const term = query.trim().toLowerCase();
    return rows.filter(({ reply, flags, status }) =>
      (tab === "all" || status === tab)
      && (product === "All" || reply.product === product)
      && (!flaggedOnly || tableFlags(flags).length > 0)
      && (!term || `${reply.product} ${reply.supplier ?? ""} ${reply.message}`.toLowerCase().includes(term)),
    );
  }, [rows, tab, product, flaggedOnly, query]);
  const active = rows.find((row) => row.reply.id === activeId) ?? shown[0];
  const setStatus = (ids: string[], status: ReplyStatus) => {
    start(async () => {
      try {
        await decide(ids, status);
        setSelected([]);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "The reply could not be saved.");
      }
    });
  };
  return (
    <>
      <ReplyFilters
        tabs={[
          { value: "check", label: "Needs check", count: counts.check, urgent: counts.check > 0 },
          { value: "accepted", label: "Accepted", count: counts.accepted },
          { value: "rejected", label: "Rejected", count: counts.rejected },
          { value: "all", label: "All", count: counts.all },
        ]}
        tab={tab}
        onTab={setTab}
        query={query}
        onQuery={setQuery}
        products={products}
        product={product}
        onProduct={setProduct}
        flaggedOnly={flaggedOnly}
        onFlaggedOnly={setFlaggedOnly}
      />
      <BulkBar count={selected.length} onAccept={() => setStatus(selected, "accepted")} onReject={() => setStatus(selected, "rejected")} onClear={() => setSelected([])} />
      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="overflow-hidden rounded-card border border-line bg-white">
          <TableScroll>
            <Table className="min-w-[800px]">
              <thead><tr><Th><span className="sr-only">Select</span></Th><Th>Received</Th><Th>Supplier</Th><Th>Message</Th><Th>We read</Th><Th>Checks</Th><Th>Action</Th></tr></thead>
              <tbody>
                {shown.map((row) => (
                  <ReplyRow
                    key={row.reply.id}
                    reply={row.reply}
                    flags={row.flags}
                    status={row.status}
                    active={row.reply.id === active?.reply.id}
                    checked={selected.includes(row.reply.id)}
                    onOpen={() => setActiveId(row.reply.id)}
                    onCheck={() => setSelected((current) => current.includes(row.reply.id) ? current.filter((id) => id !== row.reply.id) : [...current, row.reply.id])}
                    onSet={(status) => setStatus([row.reply.id], status)}
                  />
                ))}
              </tbody>
            </Table>
          </TableScroll>
          {shown.length === 0 ? <EmptyState title="Nothing here" description="Try another tab or clear the search." /> : null}
          <p className="px-5 py-3 text-xs text-ink-muted">{pending ? "Saving…" : `Showing ${shown.length} replies.`}</p>
        </div>
        {active ? <ReplyDetail reply={active.reply} flags={active.flags} status={active.status} suppliers={suppliers} onSet={(status) => setStatus([active.reply.id], status)} /> : null}
      </div>
      <section className="rounded-card border border-line bg-white p-5">
        <h2 className="text-lg font-bold">Add a price by hand</h2>
        <p className="mt-1 text-sm text-ink-muted">A manual price does not need a supplier. It is accepted on save and written into supplier quotes.</p>
        <form action={manualQuoteAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">Product<input name="product" required className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" /></label>
          <label className="text-sm font-semibold">Price per MT<input name="unitPrice" type="number" min="0" step="0.01" required className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" /></label>
          <label className="text-sm font-semibold">Currency<input name="currency" defaultValue="USD" className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" /></label>
          <label className="text-sm font-semibold">Basis<input name="basis" placeholder="CFR" className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" /></label>
          <label className="text-sm font-semibold">Port or location<input name="location" className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" /></label>
          <label className="text-sm font-semibold">Minimum tonnes<input name="minQty" type="number" min="0" step="1" className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" /></label>
          <label className="text-sm font-semibold">Packing<input name="packing" className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" /></label>
          <label className="text-sm font-semibold">Note<input name="note" placeholder="Agreed by phone" className="mt-1 h-11 w-full rounded-btn border border-line-strong px-3" /></label>
          <div className="sm:col-span-2 flex gap-2">
            <Button type="submit">Save manual price</Button>
            <Button asChild variant="secondary"><Link href="/admin/aq-zero/publish">Go to Review and publish →</Link></Button>
          </div>
        </form>
      </section>
    </>
  );
}
