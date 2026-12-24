"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { closeAllOpenDealsAction } from "@/app/admin/(console)/desk/actions";
import { DeskLiveRefresh } from "@/components/admin/desk-shortlists/live-refresh";
import { buyerLabel, destinationLabel, quantityLabel, rowTint, shortlistView, type ShortlistFilter } from "@/components/admin/desk-shortlists/present";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

const FILTERS: { key: ShortlistFilter; label: string; sub: string; dot: string }[] = [
  { key: "matt", label: "Needs Matt", sub: "Supplier and margin to pick", dot: "#E8873A" },
  { key: "interest", label: "Firm interest", sub: "Buyer said yes", dot: "#1F8A4C" },
  { key: "fo", label: "FO to review", sub: "Firm offer waiting to send", dot: "#D9A400" },
  { key: "sent", label: "Sent to buyer", sub: "Waiting on the buyer", dot: "#1D6FC4" },
];

export function ShortlistBoard({ deals, closedCount, heading, openQuery }: { deals: DeskDeal[]; closedCount: number; heading?: { title: string; lead: string }; openQuery?: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<ShortlistFilter>("all");
  const [query, setQuery] = useState("");
  const [pending, start] = useTransition();
  const open = deals.filter((deal) => deal.status !== "closed");
  const views = useMemo(() => open.map((deal) => ({ deal, view: shortlistView(deal) })), [open]);
  const q = query.trim().toLowerCase();
  const rows = views.filter(({ deal, view }) => {
    const statusOk = filter === "all" || view.key === filter;
    const hay = [deal.product, buyerLabel(deal), quantityLabel(deal), destinationLabel(deal), displayRfqCode(deal.requestId)].join(" ").toLowerCase();
    return statusOk && (!q || hay.includes(q));
  });
  const count = (key: ShortlistFilter) => views.filter((row) => row.view.key === key).length;

  return (
    <div className="ds-stack">
      <DeskLiveRefresh />
      <div className="ds-head">
        <div>
          <span className="ds-eyb">TRADE BOOK</span>
          <h1>{heading?.title ?? "Desk shortlists"}</h1>
          <p className="ds-lead">{heading?.lead ?? "A shortlist opens on the first supplier quote, and later quotes are added to the same trade. Each one runs through three phases: negotiation and firm offer, trade execution, then trade tracking."}</p>
        </div>
        {!heading && open.length > 0 ? (
          <button
            type="button"
            className="ds-btn ds-btn-bad"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Close all ${open.length} open desk request(s)? Trade ids are kept. WhatsApp can start a new RFQ.`)) return;
              start(async () => {
                const result = await closeAllOpenDealsAction();
                if (!result.ok) {
                  toast.error(result.message);
                  return;
                }
                toast.success(`Closed ${result.closed} request(s).`);
                router.refresh();
              });
            }}
          >
            {pending ? "Closing…" : `Close all ${open.length} open requests`}
          </button>
        ) : null}
      </div>

      <div className="ds-card ds-phases">
        {[
          ["1", "#1D6FC4", "Negotiation and firm offer", "Supplier quotes, Matt’s pick and margin, the firm offer and the buyer thread."],
          ["2", "#E8873A", "Trade execution", "Proforma invoice, sales contract, PO pack, documentary instructions and certificates."],
          ["3", "#1F8A4C", "Trade tracking", "Shipment stages, update cadences to supplier and buyer, and every reply."],
        ].map(([n, bg, title, desc]) => (
          <div key={n} className="ds-phase-bit">
            <span className="ds-num" style={{ background: bg }}>{n}</span>
            <span>
              <strong style={{ display: "block", fontSize: 15 }}>{title}</strong>
              <span style={{ display: "block", fontSize: 13, color: "var(--ds-muted)", marginTop: 2 }}>{desc}</span>
            </span>
          </div>
        ))}
      </div>

      {heading ? null : <div className="ds-kpis">
        {FILTERS.map((item) => (
          <button key={item.key} type="button" className="ds-kpi" aria-pressed={filter === item.key} onClick={() => setFilter(filter === item.key ? "all" : item.key)}>
            <span className="ds-kpi-label"><i className="ds-dot" style={{ background: item.dot }} />{item.label}</span>
            <b>{count(item.key)}</b>
            <span>{item.sub}</span>
          </button>
        ))}
      </div>}

      <section className="ds-card">
        <div className="ds-search">
          <label>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5B6675" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Product, buyer, destination or RFQ" aria-label="Search shortlists" />
          </label>
          <span style={{ fontSize: 13, color: "var(--ds-muted)" }}>Showing {rows.length} · {filter === "all" ? "all statuses" : FILTERS.find((item) => item.key === filter)?.label}</span>
        </div>
        <div className="ds-scroll">
          <div style={{ minWidth: 900 }}>
            <div className="ds-table-head"><span>TRADE</span><span>STATUS</span><span>PHASE</span><span>NEXT STEP</span><span /></div>
            {rows.map(({ deal, view }, index) => (
              <Link key={deal.id} href={openQuery ? `/admin/desk/${deal.id}?${openQuery}` : `/admin/desk/${deal.id}`} className="ds-row">
                <span style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
                  <span className="ds-initial" style={{ background: rowTint(index) }}>{(deal.product || "?").trim().charAt(0).toUpperCase()}</span>
                  <span style={{ minWidth: 0 }}>
                    <strong style={{ display: "block", fontSize: 16 }}>{deal.product}</strong>
                    <span style={{ display: "block", fontSize: 13, color: "var(--ds-ink-2)" }}>Specification: {shownSpecification(deal.product, deal.specification) || "to confirm"}</span>
                    <span style={{ display: "block", fontSize: 13, color: "var(--ds-ink-2)" }}>{buyerLabel(deal)} · <b>{quantityLabel(deal)}</b> → {destinationLabel(deal)}</span>
                    <span className="ds-mono" style={{ display: "block", fontSize: 12, color: "var(--ds-faint)" }}>{displayRfqCode(deal.requestId)}</span>
                  </span>
                </span>
                <span><span className="ds-pill" style={{ background: view.bg, color: view.fg }}>{view.label}</span></span>
                <span>
                  <span className="ds-bars">{view.bars.map((color, bar) => <i key={bar} style={{ background: color }} />)}</span>
                  <span style={{ fontSize: 12, color: "var(--ds-muted)" }}>{view.phaseLabel}</span>
                </span>
                <span style={{ fontSize: 14, color: "var(--ds-ink-2)" }}>{view.next}</span>
                <span className="ds-go" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"><path d="m9 6 6 6-6 6" /></svg>
                </span>
              </Link>
            ))}
          </div>
        </div>
        {rows.length === 0 ? <div style={{ padding: 40, textAlign: "center", color: "var(--ds-muted)" }}>No shortlist matches.</div> : null}
      </section>
      {closedCount ? <p style={{ fontSize: 13, color: "var(--ds-faint)" }}>{closedCount} closed (hidden). Trade ids are kept.</p> : null}
    </div>
  );
}
