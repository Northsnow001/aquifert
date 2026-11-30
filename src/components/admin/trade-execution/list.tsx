"use client";

import { useState } from "react";
import Link from "next/link";
import { buyerLabel, quantityLabel } from "@/components/admin/desk-shortlists/present";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { documentCatalogue } from "@/lib/trade-execution/documents";
import { trackerName } from "@/lib/trade-execution/tracker";
import "../close-trade/close-trade.css";
import "@/components/trade-screens/screens.css";

export function ExecutionList({ rows }: { rows: { deal: DeskDeal; step: number }[] }) {
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = rows.filter(({ deal, step }) => {
    const docs = documentCatalogue(deal, new Set());
    const docsToSend = docs.some((doc) => doc.buyerCopy === "ready" || doc.supplierCopy === "ready");
    const certs = docs.some((doc) => doc.certificate && doc.buyerCopy !== "ready");
    const water = step >= 6 && step <= 8;
    const ok = filter === "All" || (filter === "Documents to send" && docsToSend) || (filter === "Certificates to do" && certs) || (filter === "On the water" && water);
    const hay = [displayRfqCode(deal.requestId), buyerLabel(deal), deal.product].join(" ").toLowerCase();
    return ok && (!q || hay.includes(q));
  });
  const count = (name: string) => rows.filter(({ deal, step }) => {
    const docs = documentCatalogue(deal, new Set());
    if (name === "In execution") return true;
    if (name === "Documents to send") return docs.some((doc) => doc.buyerCopy === "waiting" || doc.supplierCopy === "waiting");
    if (name === "Copies to approve") return docs.some((doc) => doc.certificate);
    return step >= 6 && step <= 8;
  }).length;
  return (
    <div className="ct aqt">
      <Link href="/admin/desk">← Back to Close trade</Link>
      <h1>Trade execution</h1>
      <div className="ct-cards">
        {["In execution", "Documents to send", "Copies to approve", "On the water"].map((label) => <article key={label} className="ct-card"><strong>{count(label)}</strong><span>{label}</span></article>)}
      </div>
      <div className="ct-tabs">
        {["All", "Documents to send", "Certificates to do", "On the water"].map((item) => <button key={item} type="button" aria-selected={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
      </div>
      <input className="ct-search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search execution trades" placeholder="Search RFQ, buyer or product" />
      {shown.length === 0 ? <p className="ct-empty ct-card">No trades in execution yet. A trade appears here when the quote is accepted.</p> : shown.map(({ deal, step }) => {
        const docs = documentCatalogue(deal, new Set());
        const buyer = docs.filter((doc) => doc.buyerSafe);
        const supplier = docs.filter((doc) => doc.supplierSafe);
        return (
          <Link key={deal.id} className="aqt-row wide" href={`/admin/desk/execution/${deal.id}`}>
            <span><strong>{displayRfqCode(deal.requestId)}</strong><span className="aqt-muted">{deal.product} · {quantityLabel(deal)} · {deal.incoterm || "Incoterm"} → {deal.destination || "to confirm"}</span></span>
            <span>{buyerLabel(deal)}<br /><span className="aqt-pill" style={{ background: step >= 6 && step <= 8 ? "#e6effa" : "#eef1f6" }}>{step >= 6 && step <= 8 ? "On the water" : `Step ${step}`}</span></span>
            <span>
              Buyer {buyer.filter((doc) => doc.buyerCopy === "ready").length} of {buyer.length}
              <span className="aqt-bar" aria-hidden>{buyer.slice(0, 8).map((doc) => <i key={doc.id} className={doc.buyerCopy === "ready" ? "done" : ""} />)}</span>
              Supplier {supplier.filter((doc) => doc.supplierCopy === "ready").length} of {supplier.length}
              <span className="aqt-muted">{["COA", "COO", "TDS"].map((type) => docs.find((doc) => doc.certificate === type)?.buyerCopy === "ready" ? `${type} approved` : `${type} to review`).join(" · ")}</span>
            </span>
            <span>Step {step} · {trackerName(step)} →</span>
          </Link>
        );
      })}
    </div>
  );
}
