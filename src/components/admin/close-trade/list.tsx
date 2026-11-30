"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { closeAllOpenDealsAction } from "@/app/admin/(console)/desk/actions";
import { buyerLabel, destinationLabel, quantityLabel, shortlistView } from "@/components/admin/desk-shortlists/present";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { dealInExecution } from "@/lib/trade-execution/rules";
import "./close-trade.css";
import "@/components/trade-screens/screens.css";

const FILTERS = [
  { key: "matt", label: "Needs Matt" },
  { key: "interest", label: "Firm interest" },
  { key: "fo", label: "FO to review" },
  { key: "sent", label: "Sent to buyer" },
] as const;

export function CloseTradeList({ deals, executionIds }: { deals: DeskDeal[]; executionIds: string[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [pending, start] = useTransition();
  const open = useMemo(() => deals.filter((deal) => deal.status !== "closed" && !executionIds.includes(deal.id) && !dealInExecution(deal)), [deals, executionIds]);
  const q = query.trim().toLowerCase();
  const rows = open.filter((deal) => {
    const view = shortlistView(deal);
    const statusOk = filter === "all" || view.key === filter;
    const hay = [deal.product, buyerLabel(deal), quantityLabel(deal), destinationLabel(deal), displayRfqCode(deal.requestId)].join(" ").toLowerCase();
    return statusOk && (!q || hay.includes(q));
  });
  return (
    <div className="ct aqt">
      <div>
        <p className="ct-muted">TRADE BOOK</p>
        <h1>Close trade</h1>
        <p className="ct-lead">From the enquiry and supplier quotes through to the firm offer. When the buyer accepts, the trade moves to Trade execution.</p>
      </div>
      <div className="ct-strip">
        <article className="ct-card"><strong>Close trade · this page</strong><span>Quote to firm offer.</span></article>
        <Link className="ct-card" href="/admin/desk/execution"><strong>Trade execution</strong><span>Documents, Aquifert copies, and the 10-step tracker.</span></Link>
      </div>
      <div className="ct-cards">
        {FILTERS.map((item) => (
          <button key={item.key} type="button" className="ct-card" aria-pressed={filter === item.key} onClick={() => setFilter(filter === item.key ? "all" : item.key)}>
            <strong>{item.label}</strong>
            <span>{open.filter((deal) => shortlistView(deal).key === item.key).length}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input className="ct-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search product, buyer, quantity, destination, reference" aria-label="Search trades" />
        {open.length ? <button type="button" className="ct-btn" disabled={pending} onClick={() => {
          if (!window.confirm(`Close all ${open.length} open request(s)? Trade ids are kept.`)) return;
          start(async () => {
            const result = await closeAllOpenDealsAction();
            if (!result.ok) { toast.error(result.message); return; }
            toast.success(`Closed ${result.closed} request(s).`);
            router.refresh();
          });
        }}>{pending ? "Closing…" : "Close all open requests"}</button> : null}
      </div>
      {rows.length === 0 ? <p className="ct-empty ct-card">Nothing here yet.</p> : rows.map((deal) => {
        const view = shortlistView(deal);
        return (
          <Link key={deal.id} className="aqt-row wide" href={`/admin/desk/${deal.id}`}>
            <span style={{ display: "flex", gap: 12 }}>
              <span className="aqt-mark">{deal.product.trim().slice(0, 1).toUpperCase()}</span>
              <span><strong>{deal.product}</strong><span className="aqt-muted">{buyerLabel(deal)} · {quantityLabel(deal)} → {destinationLabel(deal)} · {displayRfqCode(deal.requestId)}</span></span>
            </span>
            <span className="aqt-pill" style={{ background: view.bg, color: view.fg }}>{view.label}</span>
            <span>Close trade · {view.key === "matt" ? "costing and margin" : view.key === "interest" ? "sourcing" : view.key === "fo" ? "firm offer to send" : "waiting for the buyer"}<span className="aqt-bar" aria-hidden><i className="on" /><i /></span><span className="aqt-muted">{view.next}</span></span>
            <span aria-hidden>→</span>
          </Link>
        );
      })}
    </div>
  );
}
