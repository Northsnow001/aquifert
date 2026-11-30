"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { acceptExecutionAction } from "@/app/admin/(console)/desk/execution/actions";
import { PhaseOne } from "@/components/admin/desk-shortlists/phase-one";
import { buyerLabel, peopleOnTrade, quantityLabel, shortlistView, whenLondon } from "@/components/admin/desk-shortlists/present";
import { TradeTracker } from "@/components/trade-tracker/tracker";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { moneyMt, totalValue } from "@/lib/trade-execution/rules";
import "./close-trade.css";
import "@/components/trade-screens/screens.css";

type Audit = { id: string; at: string; stage: string | null; channel: string | null; actor: string | null; what: string; detail: string | null };

export function CloseTradeBoard({ deal, template, step, audits }: { deal: DeskDeal; template: string; step: number | null; audits: Audit[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<"details" | "history">("details");
  const [open, setOpen] = useState(true);
  const [pending, start] = useTransition();
  const offer = selectedOffer(deal);
  const view = shortlistView(deal);
  const total = totalValue(deal.quantityMt, deal.buyerPrice);
  const marginEach = deal.buyerPrice != null && offer ? Math.round((deal.buyerPrice - offer.unitPrice) * 100) / 100 : null;
  const download = () => {
    const header = ["time", "stage", "channel", "who", "what", "detail"];
    const fromDeal = deal.messages.map((message) => [message.at, "close_trade", message.channel, message.from, message.text, ""]);
    const extra = audits.map((row) => [row.at, row.stage ?? "", row.channel ?? "", row.actor ?? "", row.what, row.detail ?? ""]);
    const csv = [header, ...fromDeal, ...extra].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${displayRfqCode(deal.requestId)}-audit.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="ct aqt">
      <Link href="/admin/desk">Close trade</Link>
      <div>
        <p className="ct-muted">{displayRfqCode(deal.requestId)}</p>
        <h1>{deal.product}</h1>
        <span className="ct-pill" style={{ background: view.bg, color: view.fg }}>{view.label}</span>
      </div>
      <div className="ct-grid">
        <article className="ct-card"><span>Buyer</span><strong>{buyerLabel(deal)}</strong></article>
        <article className="ct-card"><span>Product</span><strong>{deal.product}</strong><span>{quantityLabel(deal)}</span></article>
        <article className="ct-card"><span>Buyer price</span><strong>{moneyMt(deal.buyerPrice, deal.currency)}</strong><span>{total == null ? "" : `${deal.currency} ${total.toLocaleString("en-GB")}`}</span></article>
        <article className="ct-card"><span>Supplier · desk only</span><strong>{offer?.supplierName || "Not chosen"}</strong><span>{offer ? `${moneyMt(offer.unitPrice, offer.currency)} · margin ${marginEach ?? "—"} / MT` : ""}</span></article>
      </div>
      <div className="ct-tabs" role="tablist">
        <button type="button" aria-selected={tab === "details"} onClick={() => setTab("details")}>Details</button>
        <button type="button" aria-selected={tab === "history"} onClick={() => setTab("history")}>History and audit</button>
      </div>
      {tab === "details" ? (
        <>
          <TradeTracker step={step} />
          <div className="aqt-bar" aria-label="Stage 1 of 2, Close trade"><i className="now" /><i /></div>
          <p className="ct-muted">Step 1 Close trade is this page. Step 2 Trade execution starts when the buyer accepts.</p>
          <section className="aqt-card">
            <button type="button" className="aqt-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide close trade" : "Show close trade"} · {view.next}</button>
            {open ? <PhaseOne deal={deal} template={template} /> : null}
          </section>
          <article className="ct-card">
            <strong>When the buyer accepts, this trade moves to Trade execution.</strong>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              <Link className="ct-btn primary" href={`/admin/desk/execution/${deal.id}`}>Trade documents →</Link>
              <Link className="ct-btn" href={`/admin/desk/execution/${deal.id}`}>Open in Trade execution →</Link>
              <button type="button" className="ct-btn" disabled={pending} onClick={() => start(async () => {
                const result = await acceptExecutionAction(deal.id);
                if (!result.ok) { toast.error(result.message); return; }
                toast.success(result.message);
                router.push(`/admin/desk/execution/${deal.id}`);
              })}>{pending ? "Moving…" : "Mark the quote accepted"}</button>
            </div>
          </article>
        </>
      ) : (
        <div className="ct-strip">
          <section className="ct-card">
            <h2>History</h2>
            {deal.messages.length === 0 && audits.length === 0 ? <p className="ct-empty">No history on this trade yet.</p> : null}
            <h3>Close trade</h3>
            {deal.messages.map((message) => <p key={message.id}><span className="ct-muted">{whenLondon(message.at)} · {message.channel} · {message.from}</span><br />{message.text}</p>)}
            <h3>Trade execution</h3>
            {audits.length === 0 ? <p className="ct-muted">Nothing in Trade execution yet.</p> : audits.map((row) => <p key={row.id}><span className="ct-muted">{whenLondon(row.at)} · {row.actor}</span><br /><strong>{row.what}</strong><br />{row.detail}</p>)}
          </section>
          <aside className="ct-card">
            <h2>People</h2>
            {peopleOnTrade(deal).map((person) => <p key={`${person.role}-${person.name}`}><strong>{person.name}</strong><br /><span className="ct-muted">{person.role}</span></p>)}
            <button type="button" className="ct-btn" onClick={download}>Download audit log</button>
          </aside>
        </div>
      )}
    </div>
  );
}
