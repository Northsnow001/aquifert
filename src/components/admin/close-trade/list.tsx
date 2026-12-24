"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { closeAllOpenDealsAction } from "@/app/admin/(console)/desk/actions";
import { CloseTradeStageStrip } from "@/components/trade-design/features/close-trade/CloseTradeStageStrip";
import { CloseTradeStatusCards } from "@/components/trade-design/features/close-trade/CloseTradeStatusCards";
import { CloseTradeTable } from "@/components/trade-design/features/close-trade/CloseTradeTable";
import { Button } from "@/components/trade-design/ui/button";
import { Card, CardHeader } from "@/components/trade-design/ui/card";
import { PageHeader } from "@/components/trade-design/ui/page-header";
import { SearchInput } from "@/components/trade-design/ui/search-input";
import { CLOSE_TRADE_STATUS_META } from "@/components/trade-design/data/meta";
import type { CloseTradeRow, CloseTradeStatus } from "@/components/trade-design/types";
import { DeskLiveRefresh } from "@/components/admin/desk-shortlists/live-refresh";
import { buyerLabel, destinationLabel, shortlistView } from "@/components/admin/desk-shortlists/present";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { dealInExecution } from "@/lib/trade-execution/rules";

const STATUS: Record<string, CloseTradeStatus> = {
  matt: "needs_matt",
  interest: "firm_interest",
  fo: "fo_to_review",
  sent: "sent_to_buyer",
};

export function CloseTradeList({ deals, executionIds }: { deals: DeskDeal[]; executionIds: string[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<CloseTradeStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [pending, start] = useTransition();
  const open = useMemo(() => deals.filter((deal) => deal.status !== "closed" && !executionIds.includes(deal.id) && !dealInExecution(deal)), [deals, executionIds]);
  const rows = useMemo(() => open.map((deal): CloseTradeRow => ({
    id: deal.id,
    reference: displayRfqCode(deal.requestId),
    product: deal.product,
    specification: shownSpecification(deal.product, deal.specification),
    buyerName: buyerLabel(deal),
    quantityMT: deal.quantityMt ?? 0,
    destination: destinationLabel(deal) === "to confirm" ? undefined : destinationLabel(deal),
    status: STATUS[shortlistView(deal).key] ?? "needs_matt",
  })), [open]);
  const counts = rows.reduce((bag, row) => ({ ...bag, [row.status]: bag[row.status] + 1 }), { needs_matt: 0, firm_interest: 0, fo_to_review: 0, sent_to_buyer: 0 });
  const q = search.trim().toLowerCase();
  const shown = rows.filter((row) => (status === "all" || row.status === status) && (!q || [row.product, row.buyerName, row.reference, row.destination ?? "", String(row.quantityMT)].join(" ").toLowerCase().includes(q)));
  return (
    <div className="aq-trade flex flex-col gap-5">
      <DeskLiveRefresh />
      <PageHeader
        eyebrow="Trade book · Stage 1 of 2"
        eyebrowClassName="text-blue"
        title="Trade Negotiation"
        description="Every request from quote to firm offer: supplier quotes, Matt’s pick and margin, negotiation with the supplier and buyer, and the firm offer. When the buyer accepts the firm offer, the trade moves to Trade execution."
        actions={open.length ? <Button variant="secondary" disabled={pending} onClick={() => {
          if (!window.confirm(`Close all ${open.length} open requests? Trade ids are kept.`)) return;
          start(async () => {
            const result = await closeAllOpenDealsAction();
            if (!result.ok) { toast.error(result.message); return; }
            toast.success(`Closed ${result.closed} request(s).`);
            router.refresh();
          });
        }}>{pending ? "Closing…" : `Close all ${open.length} open requests`}</Button> : null}
      />
      <CloseTradeStageStrip />
      <CloseTradeStatusCards counts={counts} active={status} onChange={setStatus} />
      <Card className="overflow-hidden">
        <CardHeader>
          <p className="text-sm text-ink-muted">Showing <b className="text-ink">{shown.length}</b> of {rows.length} · {status === "all" ? "all statuses" : CLOSE_TRADE_STATUS_META[status].label}</p>
          <SearchInput label="Search requests" value={search} onChange={setSearch} placeholder="Product, buyer, destination or RFQ" />
        </CardHeader>
        <CloseTradeTable rows={shown} />
      </Card>
    </div>
  );
}
