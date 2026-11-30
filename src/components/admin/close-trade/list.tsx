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
import "@/components/trade-screens/screens.css";

const FILTERS = [
  { key: "matt", label: "Needs Matt", hint: "Supplier and margin to pick", dot: "#e8873a", bg: "#fde6d3", fg: "#b4531a", line: "Close trade · costing and margin" },
  { key: "interest", label: "Firm interest", hint: "Buyer said yes", dot: "#1f8a4c", bg: "#e3f4ea", fg: "#1f7a45", line: "Close trade · sourcing" },
  { key: "fo", label: "FO to review", hint: "Firm offer waiting to send", dot: "#8a5a00", bg: "#fff1cc", fg: "#8a5a00", line: "Close trade · firm offer to send" },
  { key: "sent", label: "Sent to buyer", hint: "Waiting on the buyer", dot: "#1d6fc4", bg: "#e6effa", fg: "#1d6fc4", line: "Close trade · waiting for the buyer" },
] as const;

const TINTS = [
  { bg: "#e6effa", fg: "#1d6fc4" },
  { bg: "#e3f4ea", fg: "#1f7a45" },
  { bg: "#fde6d3", fg: "#b4531a" },
  { bg: "#fff1cc", fg: "#8a5a00" },
  { bg: "#eef2f7", fg: "#22406a" },
];

export function CloseTradeList({ deals, executionIds }: { deals: DeskDeal[]; executionIds: string[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [pending, start] = useTransition();
  const open = useMemo(() => deals.filter((deal) => deal.status !== "closed" && !executionIds.includes(deal.id) && !dealInExecution(deal)), [deals, executionIds]);
  const q = query.trim().toLowerCase();
  const rows = open.filter((deal) => {
    const view = shortlistView(deal);
    const hay = [deal.product, buyerLabel(deal), quantityLabel(deal), destinationLabel(deal), displayRfqCode(deal.requestId)].join(" ").toLowerCase();
    return (filter === "all" || view.key === filter) && (!q || hay.includes(q));
  });
  const active = FILTERS.find((item) => item.key === filter);
  return (
    <div className="tb">
      <div className="tb-head">
        <div>
          <p className="tb-kicker">Trade book · Stage 1 of 2</p>
          <h1>Close trade</h1>
          <p className="tb-lead">Every request from quote to firm offer. A shortlist opens after three unique supplier quotes, or after 24 hours with whatever we have. When the buyer accepts the firm offer, the trade moves to Trade execution.</p>
        </div>
        {open.length ? <button type="button" className="tb-btn line" disabled={pending} onClick={() => {
          if (!window.confirm(`Close all ${open.length} open requests? Trade ids are kept.`)) return;
          start(async () => {
            const result = await closeAllOpenDealsAction();
            if (!result.ok) { toast.error(result.message); return; }
            toast.success(`Closed ${result.closed} request(s).`);
            router.refresh();
          });
        }}>{pending ? "Closing…" : `Close all ${open.length} open requests`}</button> : null}
      </div>
      <div className="tb-strip">
        <article className="tb-card tb-stage"><span className="tb-num blue">1</span><span><strong>Close trade · this page</strong><span className="tb-muted">Requests, supplier quotes, Matt’s pick and margin, negotiation with the supplier and buyer, and the firm offer.</span></span></article>
        <Link className="tb-card tb-stage" href="/admin/desk/execution"><span className="tb-num green">2</span><span><strong>Trade execution</strong><span className="tb-muted">The 10-step tracker: quote accepted, trade confirmed, contract and PO, production, inspection, loading, in transit, arrived, balance paid, trade closed.</span></span></Link>
      </div>
      <div className="tb-kpis four">
        {FILTERS.map((item) => (
          <button key={item.key} type="button" className="tb-card tb-pad tb-status" aria-pressed={filter === item.key} onClick={() => setFilter(filter === item.key ? "all" : item.key)}>
            <span className="tb-dot" style={{ background: item.dot }} />{item.label}
            <span className="tb-count">{open.filter((deal) => shortlistView(deal).key === item.key).length}</span>
            <span className="tb-muted">{item.hint}</span>
          </button>
        ))}
      </div>
      <section className="tb-card">
        <div className="tb-tools">
          <p className="tb-muted">Showing <b style={{ color: "#0c1a2e" }}>{rows.length}</b> of {open.length} · {active ? active.label : "all statuses"}</p>
          <input className="tb-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Product, buyer, destination or RFQ" aria-label="Search requests" />
        </div>
        {rows.length === 0 ? <p className="tb-empty">No requests match. Try another status or clear the search.</p> : (
          <div className="tb-scroll">
            <table className="tb-table">
              <thead><tr><th>Trade</th><th>Status</th><th>Stage</th><th>Next step</th><th /></tr></thead>
              <tbody>
                {rows.map((deal, index) => {
                  const view = shortlistView(deal);
                  const tone = FILTERS.find((item) => item.key === view.key) ?? FILTERS[0];
                  const tint = TINTS[index % TINTS.length];
                  return (
                    <tr key={deal.id}>
                      <td>
                        <div className="tb-who">
                          <span className="tb-avatar" style={{ background: tint.bg, color: tint.fg }}>{deal.product.trim().slice(0, 1).toUpperCase()}</span>
                          <span><b>{deal.product}</b><span className="tb-muted">{buyerLabel(deal)} · {quantityLabel(deal)} → {destinationLabel(deal)}</span><span className="tb-muted" style={{ fontFamily: "ui-monospace, monospace" }}>{displayRfqCode(deal.requestId)}</span></span>
                        </div>
                      </td>
                      <td><span className="tb-pill" style={{ background: tone.bg, color: tone.fg }}>{tone.label}</span></td>
                      <td><span className="tb-bar" aria-hidden><i className="on" /><i /></span><span className="tb-muted">{tone.line}</span></td>
                      <td>{view.next}</td>
                      <td><Link className="tb-go" href={`/admin/desk/${deal.id}`} aria-label={`Open ${displayRfqCode(deal.requestId)}`}>→</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
