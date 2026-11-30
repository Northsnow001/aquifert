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
    <div className="tb">
      <p className="tb-crumb"><Link href="/admin/desk">Close trade</Link> / {displayRfqCode(deal.requestId)}</p>
      <header className="tb-hero">
        <div className="tb-head">
          <div>
            <span className="tb-pill tb-mono">{displayRfqCode(deal.requestId)}</span>
            <span className="tb-pill" style={{ marginLeft: 8, background: view.bg, color: view.fg }}>{view.label}</span>
            <h1 style={{ marginTop: 12 }}>{deal.product} · {quantityLabel(deal)} → {deal.destination || "destination to confirm"}</h1>
            <p>{deal.execution?.paymentTerms || "Payment to confirm"} · {deal.execution?.origin || "Origin to confirm"}</p>
          </div>
          <Link className="tb-btn glass" href={`/admin/desk/${deal.id}#thread`}>Message buyer</Link>
        </div>
        <div className="tb-tiles">
          <div className="tb-tile"><span>Buyer</span><b>{buyerLabel(deal)}</b><em>{[deal.buyerEmail, deal.buyerPhone].filter(Boolean).join(" · ") || "Contact on the deal"}</em></div>
          <div className="tb-tile"><span>Product</span><b>{deal.product}</b><em>{quantityLabel(deal)} · {deal.incoterm || "Incoterm"} {deal.destination || ""}</em></div>
          <div className="tb-tile"><span>Buyer price</span><b>{moneyMt(deal.buyerPrice, deal.currency)}</b><em>{total == null ? "" : `Total ${deal.currency} ${total.toLocaleString("en-GB")}`}</em></div>
          <div className="tb-tile desk-only"><span>Supplier · desk only</span><b>{offer?.supplierName || "Not chosen"}</b><em>{offer ? `${moneyMt(offer.unitPrice, offer.currency)} · margin ${marginEach ?? "—"} / MT` : "Not shown to the buyer"}</em></div>
        </div>
      </header>
      <div className="tb-seg" role="tablist">
        <button type="button" aria-selected={tab === "details"} onClick={() => setTab("details")}>Details</button>
        <button type="button" aria-selected={tab === "history"} onClick={() => setTab("history")}>History and audit</button>
      </div>
      {tab === "details" ? (
        <>
          <TradeTracker step={step} />
          <p className="tb-muted">Stage 1 of 2 is this page. Stage 2, Trade execution, starts when the buyer accepts.</p>
          <section className="tb-card tb-pad">
            <button type="button" className="tb-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide close trade" : "Show close trade"} · {view.next}</button>
            {open ? <PhaseOne deal={deal} template={template} /> : null}
          </section>
          <article className="tb-card tb-pad">
            <strong>When the buyer accepts, this trade moves to Trade execution.</strong>
            <div className="tb-tabs" style={{ marginTop: 12 }}>
              <Link className="tb-btn dark" href={`/admin/desk/execution/${deal.id}`}>Trade documents →</Link>
              <Link className="tb-btn" href={`/admin/desk/execution/${deal.id}`}>Open in Trade execution →</Link>
              <button type="button" className="tb-btn" disabled={pending} onClick={() => start(async () => {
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
            {deal.messages.map((message) => <p key={message.id} className="tb-note"><span className="tb-muted">{whenLondon(message.at)}</span><span className="tb-pill" style={{ background: "#eef1f5" }}>{message.channel}</span><span>{message.from}: {message.text}</span><span /></p>)}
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
