"use client";

import { useState } from "react";
import Link from "next/link";
import { buyerLabel, quantityLabel } from "@/components/admin/desk-shortlists/present";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { documentCatalogue } from "@/lib/trade-execution/documents";
import { trackerName } from "@/lib/trade-execution/tracker";
import "@/components/trade-screens/screens.css";

const FILTERS = ["All", "Documents to send", "Certificates to do", "On the water"] as const;

export function ExecutionList({ rows }: { rows: { deal: DeskDeal; step: number }[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const ready = rows.map((row) => ({ ...row, docs: documentCatalogue(row.deal, new Set()) }));
  const match = (row: (typeof ready)[number]) => {
    const docsToSend = row.docs.some((doc) => doc.buyerCopy === "ready" || doc.supplierCopy === "ready");
    const certs = row.docs.some((doc) => doc.certificate && doc.buyerCopy !== "ready");
    const water = row.step >= 6 && row.step <= 8;
    const ok = filter === "All" || (filter === "Documents to send" && docsToSend) || (filter === "Certificates to do" && certs) || (filter === "On the water" && water);
    const hay = [displayRfqCode(row.deal.requestId), buyerLabel(row.deal), row.deal.product].join(" ").toLowerCase();
    return ok && (!q || hay.includes(q));
  };
  const shown = ready.filter(match);
  const waterCount = ready.filter((row) => row.step >= 6 && row.step <= 8).length;
  const certCount = ready.filter((row) => row.docs.some((doc) => doc.certificate && doc.buyerCopy !== "ready")).length;
  const sendCount = ready.filter((row) => row.docs.some((doc) => doc.buyerCopy === "ready" || doc.supplierCopy === "ready")).length;
  return (
    <div className="tb">
      <div className="tb-head">
        <div>
          <p className="tb-kicker">Trade book · Stage 2 of 2</p>
          <h1>Trade execution</h1>
          <p className="tb-lead">Trades land here when the buyer accepts the firm offer. Keep every document for the buyer and the supplier in one place, turn supplier certificates into Aquifert copies, and track the shipment to delivery.</p>
        </div>
        <Link className="tb-btn line" href="/admin/desk">← Back to Close trade</Link>
      </div>
      <div className="tb-kpis four">
        <article className="tb-card tb-pad"><span className="tb-muted">IN EXECUTION</span><span className="tb-count">{rows.length}</span><span className="tb-muted">Accepted quotes</span></article>
        <article className="tb-card tb-pad"><span className="tb-muted">DOCUMENTS TO SEND</span><span className="tb-count">{sendCount}</span><span className="tb-muted">A copy is ready</span></article>
        <article className="tb-card tb-pad"><span className="tb-muted">COPIES TO APPROVE</span><span className="tb-count">{certCount}</span><span className="tb-muted">COA, COO or TDS</span></article>
        <article className="tb-card tb-pad"><span className="tb-muted">ON THE WATER</span><span className="tb-count">{waterCount}</span><span className="tb-muted">Steps 6 to 8</span></article>
      </div>
      <section className="tb-card">
        <div className="tb-tools">
          <div className="tb-tabs" role="tablist">
            {FILTERS.map((item) => <button key={item} type="button" aria-selected={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
          </div>
          <input className="tb-search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search execution trades" placeholder="Search RFQ, buyer or product" />
        </div>
        {shown.length === 0 ? <p className="tb-empty">No trades in execution yet. A trade appears here when the quote is accepted.</p> : (
          <div className="tb-scroll">
            <table className="tb-table">
              <thead><tr><th>Trade</th><th>Buyer</th><th>Buyer documents</th><th>Supplier documents</th><th>Aquifert copies</th><th>Trade stage (of 10)</th><th>Next action</th></tr></thead>
              <tbody>
                {shown.map(({ deal, step, docs }) => {
                  const buyer = docs.filter((doc) => doc.buyerSafe);
                  const supplier = docs.filter((doc) => doc.supplierSafe);
                  const buyerReady = buyer.filter((doc) => doc.buyerCopy === "ready").length;
                  const supplierReady = supplier.filter((doc) => doc.supplierCopy === "ready").length;
                  const action = docs.some((doc) => doc.certificate && doc.buyerCopy !== "ready") ? "Upload certificate" : buyerReady ? "Send to buyer" : "Open trade";
                  return (
                    <tr key={deal.id}>
                      <td><Link href={`/admin/desk/execution/${deal.id}`}><b style={{ color: "#1d6fc4", fontFamily: "ui-monospace, monospace" }}>{displayRfqCode(deal.requestId)}</b><span style={{ display: "block", fontWeight: 700 }}>{deal.product} · {quantityLabel(deal)}</span><span className="tb-muted">{deal.incoterm || "Incoterm"} → {deal.destination || "to confirm"}</span></Link></td>
                      <td>{buyerLabel(deal)}</td>
                      <td><b>{buyerReady} of {buyer.length} sent</b><span className="tb-bar" aria-hidden>{buyer.slice(0, 8).map((doc) => <i key={doc.id} className={doc.buyerCopy === "ready" ? "on" : ""} />)}</span></td>
                      <td><b>{supplierReady} of {supplier.length} sent</b><span className="tb-bar" aria-hidden>{supplier.slice(0, 6).map((doc) => <i key={doc.id} className={doc.supplierCopy === "ready" ? "warn" : ""} />)}</span></td>
                      <td>{(["COA", "COO", "TDS"] as const).map((type) => {
                        const readyCopy = docs.find((doc) => doc.certificate === type)?.buyerCopy === "ready";
                        return <span key={type} className="tb-pill" style={{ marginRight: 4, background: readyCopy ? "#e3f4ea" : "#fff1cc", color: readyCopy ? "#1f7a45" : "#8a5a00" }}>{type}</span>;
                      })}</td>
                      <td><span className="tb-pill" style={{ background: "#e6effa", color: "#1d6fc4" }}>Step {step} · {trackerName(step)}</span></td>
                      <td><Link className="tb-btn dark" href={`/admin/desk/execution/${deal.id}`}>{action} →</Link></td>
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
