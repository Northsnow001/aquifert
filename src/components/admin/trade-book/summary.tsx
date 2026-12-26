"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { regenerateSummaryAction, sendSummaryAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import { clock } from "@/lib/trade-book/cargo";
import { buyerSummaryFacts, summaryTemplate } from "@/lib/trade-book/templates";
import type { BookTrade } from "@/lib/trade-book/types";

export function SummarySend({ trade, versionId, prepayment, documents, dates, generatedAt }: { trade: BookTrade; versionId: string; prepayment: string; documents: { name: string; reference: string }[]; dates: { accepted: string; prepaid: string; signed: string; loaded: string; departed: string; arrived: string; discharged: string }; generatedAt: string }) {
  const facts = buyerSummaryFacts(trade, prepayment);
  const template = summaryTemplate(trade);
  const [to, setTo] = useState(template.to);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [publish, setPublish] = useState(true);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  if (sent) {
    return (
      <div className="tb">
        <h1>Summary sent to {trade.buyer.contact}</h1>
        <p>The summary went to {to} with the PDF attached, and it is {publish ? "now" : "not"} on {trade.buyer.company}’s trades page.</p>
        <div className="tb-actions">
          <Link className="tb-btn" href={`/hub/trade/${encodeURIComponent(trade.ref)}`}>View the buyer’s trades page</Link>
          <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/audit`}>See it in the audit trail</Link>
          <Link className="tb-btn teal" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Back to trade workspace</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="tb">
      <p className="tb-crumb">Trade execution / {trade.ref} / Trade summary</p>
      <p className="tb-muted">{generatedAt ? `Generated automatically when discharge completed · ${clock(generatedAt)}` : "Generated automatically when discharge completed"}</p>
      <h1>Trade summary for {trade.buyer.company}</h1>
      <div className="tb-grid">
        <article className="tb-card">
          <p className="tb-kicker">AQUIFERT</p>
          <h2>Trade Summary</h2>
          <p>{trade.ref}</p>
          <p>Status Discharged at {trade.dischargePort}</p>
          <p>Seller {facts.seller}</p>
          <p>Buyer {facts.buyer}</p>
          <p>Product {facts.product}</p>
          <p>Quantity {facts.quantity}</p>
          <p>Price {facts.price}</p>
          <p>Contract value {facts.value}</p>
          <p>Payment {facts.payment}</p>
          <p>Shipment {facts.shipment}</p>
          <p>Inspection {facts.inspection}</p>
          <p className="tb-kicker">DOCUMENTS</p>
          {documents.map((doc) => <p key={doc.name}>{doc.name} · {doc.reference}</p>)}
          <p className="tb-kicker">KEY DATES</p>
          <p>Firm offer accepted {dates.accepted || "-"}</p>
          <p>Prepayment confirmed {dates.prepaid || "-"}</p>
          <p>Sales contract signed {dates.signed || "-"}</p>
          <p>Loaded, B/L issued {dates.loaded || "-"}</p>
          <p>Departed {dates.departed || "-"}</p>
          <p>Arrived {dates.arrived || "-"}</p>
          <p>Discharge complete {dates.discharged || "-"}</p>
          {versionId ? <iframe title="Trade summary PDF" src={`/admin/desk/execution/file/${versionId}`} style={{ width: "100%", height: 420, border: "1px solid #e4e7e3" }} /> : <p>Generate the summary to preview the PDF.</p>}
        </article>
        <aside className="tb-card">
          <p>Buyer’s copy. The supplier name, buy price and margin are left out.</p>
          {versionId ? <a className="tb-btn" href={`/admin/desk/execution/file/${versionId}?download=1`}>Download PDF</a> : null}
          <button type="button" className="tb-btn" disabled={pending} onClick={() => start(async () => { await regenerateSummaryAction(trade.ref); window.location.reload(); })}>Regenerate from trade data</button>
          <label className="tb-check"><input type="checkbox" checked={publish} onChange={(event) => setPublish(event.target.checked)} /> Show on the buyer’s trades page</label>
          <label className="tb-field">To<input value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <label className="tb-field">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
          <label className="tb-field">Message<textarea rows={8} value={body} onChange={(event) => setBody(event.target.value)} /></label>
          <div className="tb-actions">
            <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Cancel</Link>
            <button type="button" className="tb-btn teal" disabled={pending || !versionId} onClick={() => start(async () => {
              const result = await sendSummaryAction({ ref: trade.ref, to, subject, body, publish });
              if (!result.ok) toast.error(result.message);
              else setSent(true);
            })}>Send to {trade.buyer.contact}</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
