"use client";

import { useState } from "react";
import Link from "next/link";
import { DeskLiveRefresh } from "@/components/admin/desk-shortlists/live-refresh";
import { DocumentsTab, HistoryTab } from "@/components/admin/desk-shortlists/records";
import { PhaseOne } from "@/components/admin/desk-shortlists/phase-one";
import { PhaseTwo } from "@/components/admin/desk-shortlists/phase-two";
import { PhaseThree } from "@/components/admin/desk-shortlists/phase-three";
import { buyerLabel, destinationLabel, money, planLabel, quantityLabel, referenceOf, shortlistView, tradeFiles, tradePhase } from "@/components/admin/desk-shortlists/present";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

const PHASES = [
  { n: 1 as const, title: "Negotiation and firm offer" },
  { n: 2 as const, title: "Trade execution" },
  { n: 3 as const, title: "Trade tracking" },
];

export function TradeBoard({ deal, template, initialPhase, initialTab }: { deal: DeskDeal; template: string; initialPhase?: 1 | 2 | 3; initialTab?: "details" | "docs" | "history" }) {
  const phase = tradePhase(deal);
  const view = shortlistView(deal);
  const [tab, setTab] = useState<"details" | "docs" | "history">(initialTab ?? "details");
  const [open, setOpen] = useState<1 | 2 | 3 | null>(initialPhase ?? phase);
  const offer = selectedOffer(deal);
  const price = deal.buyerPrice;
  const total = price != null && deal.quantityMt ? price * deal.quantityMt : null;
  const marginEach = price != null && offer ? Math.round((price - offer.unitPrice) * 100) / 100 : null;
  const docCount = tradeFiles(deal).length;
  const go = (next: 1 | 2 | 3) => {
    setTab("details");
    setOpen(next);
  };

  return (
    <div className="ds-stack">
      <DeskLiveRefresh />
      <div>
        <Link href={initialPhase === 2 ? "/admin/desk/execution" : "/admin/desk"} style={{ fontSize: 13, fontWeight: 700, textDecoration: "none" }}>{initialPhase === 2 ? "Trade execution" : "Desk shortlists"}</Link>
        <div className="ds-head" style={{ marginTop: 8 }}>
          <div>
            <span className="ds-eyb ds-mono">{referenceOf(deal)}</span>
            <h1>{deal.product}</h1>
            <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--ds-muted)" }}>Specification: {shownSpecification(deal.product, deal.specification) || "to confirm"}</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <span className="ds-pill" style={{ background: view.bg, color: view.fg }}>{view.label}</span>
              <span className="ds-pill" style={{ background: "var(--ds-muted-bg)", color: "var(--ds-ink-2)" }}>{planLabel(deal)}</span>
            </div>
          </div>
          <button type="button" className="ds-btn" onClick={() => go(phase)}>{phase === 1 ? "Review firm offer" : phase === 2 ? "Send next document" : "Send shipment update"}</button>
        </div>
      </div>

      <div className="ds-facts">
        <div className="ds-fact"><dt>BUYER</dt><dd>{buyerLabel(deal)}</dd><dd style={{ fontWeight: 500, color: "var(--ds-muted)" }}>{deal.buyerCompany || deal.buyerEmail || ""}</dd></div>
        <div className="ds-fact"><dt>PRODUCT</dt><dd>{deal.product}</dd><dd style={{ fontWeight: 500, color: "var(--ds-muted)" }}>Specification: {shownSpecification(deal.product, deal.specification) || "to confirm"}</dd><dd style={{ fontWeight: 500, color: "var(--ds-muted)" }}>{quantityLabel(deal)} → {destinationLabel(deal)}</dd></div>
        <div className="ds-fact"><dt>BUYER PRICE</dt><dd>{price != null ? `${money(price, deal.currency)} / MT` : "—"}</dd><dd style={{ fontWeight: 500, color: "var(--ds-muted)" }}>{total != null ? money(total, deal.currency) : "Total to confirm"}</dd></div>
        <div className="ds-fact ds-fact-desk"><dt>SUPPLIER · DESK ONLY</dt><dd>{offer?.supplierName || "Not chosen"}</dd><dd style={{ fontWeight: 500 }}>{offer ? `${money(offer.unitPrice, offer.currency)} / MT` : "—"}{deal.marginPct != null ? ` · ${deal.marginPct}%` : ""}{marginEach != null ? ` · ${money(marginEach, deal.currency)} / MT` : ""}</dd></div>
      </div>

      <div className="ds-tabs" role="tablist">
        <button type="button" className="ds-tab" aria-selected={tab === "details"} onClick={() => setTab("details")}>Details</button>
        <button type="button" className="ds-tab" aria-selected={tab === "docs"} onClick={() => setTab("docs")}>Documents ({docCount})</button>
        <button type="button" className="ds-tab" aria-selected={tab === "history"} onClick={() => setTab("history")}>History and audit</button>
      </div>

      {tab === "docs" ? <DocumentsTab deal={deal} /> : null}
      {tab === "history" ? <HistoryTab deal={deal} /> : null}
      {tab === "details" ? (
        <>
          <div className="ds-stepper">
            {PHASES.map((item) => {
              const state = item.n < phase ? "done" : item.n === phase ? "now" : "idle";
              const word = state === "done" ? "Completed" : state === "now" ? "In progress" : "Not started";
              return (
                <button key={item.n} type="button" className="ds-step" data-state={open === item.n ? "now" : state === "done" ? "done" : undefined} onClick={() => setOpen(item.n)}>
                  <span style={{ fontSize: 12, color: "var(--ds-muted)" }}>{word}</span>
                  <strong style={{ display: "block" }}>{item.n}. {item.title}</strong>
                </button>
              );
            })}
          </div>
          {PHASES.map((item) => (
            <section key={item.n} className="ds-card ds-phase">
              <button type="button" onClick={() => setOpen(open === item.n ? null : item.n)} aria-expanded={open === item.n}>
                <span className="ds-num" style={{ background: item.n < phase ? "#1F8A4C" : item.n === phase ? "#1D6FC4" : "#E1E6EE", color: item.n > phase ? "#5B6675" : "#fff" }}>{item.n < phase ? "✓" : item.n}</span>
                <span style={{ flex: 1 }}>
                  <strong style={{ display: "block" }}>{item.title}</strong>
                  <span style={{ color: "var(--ds-muted)", fontSize: 13 }}>{item.n === phase ? view.next : item.n < phase ? "Completed" : "Not started"}</span>
                </span>
                <span>{open === item.n ? "Collapse" : "Open"}</span>
              </button>
              {open === item.n ? (
                <div className="ds-phase-body">
                  {item.n === 1 ? <PhaseOne deal={deal} template={template} /> : null}
                  {item.n === 2 ? <PhaseTwo deal={deal} onOpenOffer={() => go(1)} /> : null}
                  {item.n === 3 ? <PhaseThree deal={deal} /> : null}
                </div>
              ) : null}
            </section>
          ))}
        </>
      ) : null}
    </div>
  );
}
