"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { acceptQuoteAction, askDeskAction, buyerUploadAction, declineQuoteAction } from "@/app/hub/(one)/trade/buyer-actions";
import { TradeTracker } from "@/components/trade-tracker/tracker";
import type { MemberTrade } from "@/lib/buyer-trades/member";
import { TRACKER_STEPS, trackerName } from "@/lib/trade-execution/tracker";
import "@/components/trade-screens/screens.css";

export function BuyerTrades({ view, trades, steps, offerOpen }: { view: "trades" | "where" | "docs" | "trade"; trades: MemberTrade[]; steps: Record<string, number | null>; offerOpen?: boolean }) {
  const [filter, setFilter] = useState<"active" | "completed" | "all">("active");
  const shown = trades.filter((trade) => filter === "all" || (filter === "completed" ? trade.stage === "completed" : trade.stage !== "completed"));
  const close = shown.filter((trade) => steps[trade.id] == null);
  const execution = shown.filter((trade) => steps[trade.id] != null);
  const docs = trades.reduce((sum, trade) => sum + trade.documents.length, 0);
  const waiting = trades.filter((trade) => trade.stage === "quote");
  return (
    <div className="aqt">
      <div className="aqt-tabs" role="tablist" aria-label="Trades">
        <Link href="/hub/trade" aria-selected={view === "trades"}>Your Trades</Link>
        <Link href="/hub/trade/where" aria-selected={view === "where"}>Where your trade is</Link>
        <Link href="/hub/trade/documents" aria-selected={view === "docs"}>Documents ({docs})</Link>
      </div>
      {view === "trades" ? (
        <>
          <div>
            <h1>Your Trades</h1>
            <p className="aqt-lead">Firm offers, documents and where each trade stands. Prices shown are your prices.</p>
            <div className="aqt-tabs">
              <Link className="aqt-btn" href="/hub/trade/documents">All documents</Link>
              <Link className="aqt-btn" href="/hub/order-desk">Request a quote</Link>
            </div>
          </div>
          {waiting.length ? (
            <section className="aqt-card">
              <h2>Waiting on you</h2>
              {waiting.map((trade) => (
                <p key={trade.id}><Link href={`/hub/trade/${encodeURIComponent(trade.id)}`}>{trade.ref}</Link> · Review the firm offer <Link className="aqt-btn" href={`/hub/trade/${encodeURIComponent(trade.id)}`}>Open</Link></p>
              ))}
            </section>
          ) : null}
          <div className="aqt-kpis four">
            <article className="aqt-card"><strong>{trades.filter((trade) => trade.stage !== "completed").length}</strong><span className="aqt-muted">Active trades</span></article>
            <article className="aqt-card"><strong>{waiting.length}</strong><span className="aqt-muted">Waiting on you</span></article>
            <article className="aqt-card"><strong>{execution.length}</strong><span className="aqt-muted">In execution</span></article>
            <article className="aqt-card"><strong>{docs}</strong><span className="aqt-muted">Documents shared</span></article>
          </div>
          <div className="aqt-tabs">
            {(["active", "completed", "all"] as const).map((item) => <button key={item} type="button" aria-selected={filter === item} onClick={() => setFilter(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}
          </div>
          <Section title="Stage 1 of 2 · Close trade" tone="now" rows={close} steps={steps} />
          <Section title="Stage 2 of 2 · Trade execution" tone="done" rows={execution} steps={steps} />
          <section className="aqt-card">
            <h2>Latest updates</h2>
            {trades.flatMap((trade) => trade.updates.slice(0, 1).map((update) => ({ ...update, id: trade.id, ref: trade.ref }))).slice(0, 6).map((item) => (
              <p key={`${item.id}-${item.when}`}><Link href={`/hub/trade/${encodeURIComponent(item.id)}`}>{item.ref}</Link> · {item.who}. {item.text}</p>
            ))}
          </section>
        </>
      ) : null}
      {view === "where" ? <Where trades={trades} steps={steps} /> : null}
      {view === "docs" ? <Docs trades={trades} /> : null}
      {view === "trade" && trades[0] ? <Trade trade={trades[0]} step={steps[trades[0].id] ?? null} offerOpen={Boolean(offerOpen)} /> : null}
    </div>
  );
}

function Section({ title, tone, rows, steps }: { title: string; tone: "now" | "done"; rows: MemberTrade[]; steps: Record<string, number | null> }) {
  const chips = tone === "now" ? ["Enquiry", "Quotes", "Firm offer", "You accept"] : TRACKER_STEPS;
  return (
    <section>
      <h2>{title}</h2>
      <p className="aqt-muted">{chips.join(" → ")}</p>
      {rows.length === 0 ? <p className="aqt-card">Nothing in this stage.</p> : rows.map((trade) => {
        const step = steps[trade.id] ?? null;
        return (
          <Link key={trade.id} className="aqt-row wide" href={`/hub/trade/${encodeURIComponent(trade.id)}`}>
            <span><strong>{trade.ref}</strong><span className="aqt-muted">{trade.product}{trade.detail ? ` · ${trade.detail}` : ""}</span></span>
            <span>{trade.route}</span>
            <span>
              {step == null ? trade.stageLabel : `Step ${step} · ${trackerName(step)}`}
              <span className="aqt-bar" aria-hidden>{chips.map((_, index) => <i key={index} className={step == null ? (index === 2 ? "now" : index < 2 ? "done" : "") : index < step ? "done" : index + 1 === step ? "now" : ""} />)}</span>
            </span>
            <span>{trade.shipment} · {trade.payment}<br />{trade.documents.length ? `${trade.documents.length} documents` : "Your next step"}</span>
          </Link>
        );
      })}
    </section>
  );
}

function Trade({ trade, step, offerOpen }: { trade: MemberTrade; step: number | null; offerOpen: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [question, setQuestion] = useState("");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const run = (work: () => Promise<{ ok: boolean; message?: string }>) => start(async () => {
    const result = await work();
    if (!result.ok) { toast.error(result.message || "That did not work."); return; }
    toast.success(result.message || "Saved.");
    router.refresh();
  });
  return (
    <article className="aqt">
      <Link href="/hub/trade">Your Trades</Link>
      <header className="aqt-hero dark">
        <p className="aqt-kicker">{trade.ref}</p>
        <h1>{trade.product}</h1>
        <p>{trade.route}</p>
        <a className="aqt-btn" href="#desk">Message the desk</a>
      </header>
      <div className="aqt-kpis four">
        {trade.terms.slice(0, 4).map((term) => <article key={term.label} className="aqt-card"><span className="aqt-muted">{term.label}</span><strong>{term.value}</strong></article>)}
      </div>
      <TradeTracker step={step} />
      {offerOpen ? (
        <section className="aqt-card">
          <h2>Firm offer</h2>
          <p>The price shown is your price. Accepting starts trade execution at step 1.</p>
          <div className="aqt-tabs">
            {confirm ? <button type="button" className="aqt-btn primary" disabled={pending} onClick={() => run(() => acceptQuoteAction(trade.id))}>{pending ? "Accepting…" : "Confirm accept"}</button> : <button type="button" className="aqt-btn primary" onClick={() => setConfirm(true)}>Accept firm offer</button>}
          </div>
          <label>Ask the desk a question<textarea value={question} onChange={(event) => setQuestion(event.target.value)} /></label>
          <button type="button" className="aqt-btn" disabled={pending} onClick={() => run(() => askDeskAction(trade.id, question))}>Send question</button>
          <label>Decline<textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Tell the desk why" /></label>
          <button type="button" className="aqt-btn" disabled={pending} onClick={() => run(() => declineQuoteAction(trade.id, reason))}>Decline</button>
        </section>
      ) : null}
      <section className="aqt-card">
        <h2>What we need from you</h2>
        <form action={(formData) => run(() => buyerUploadAction(formData))}>
          <input type="hidden" name="id" value={trade.id} />
          <label>Signed contract <input name="file" type="file" /></label>
          <input type="hidden" name="kind" value="contract" />
          <button className="aqt-btn" type="submit">Upload signed copy</button>
        </form>
        <form action={(formData) => run(() => buyerUploadAction(formData))}>
          <input type="hidden" name="id" value={trade.id} />
          <input type="hidden" name="kind" value="sblc" />
          <label>SBLC copy <input name="file" type="file" /></label>
          <button className="aqt-btn" type="submit">Upload SBLC copy</button>
        </form>
        <form action={(formData) => run(() => buyerUploadAction(formData))}>
          <input type="hidden" name="id" value={trade.id} />
          <input type="hidden" name="kind" value="consignee" />
          <label>Consignee<input name="details" value={details} onChange={(event) => setDetails(event.target.value)} /></label>
          <button className="aqt-btn" type="submit">Confirm details</button>
        </form>
      </section>
      <div className="aqt-split">
        <section className="aqt-card">
          <h2>Documents</h2>
          <p><Link href={`/hub/trade/${encodeURIComponent(trade.id)}/summary`}>Trade summary</Link> · Auto-generated</p>
          {trade.documents.map((doc) => <p key={doc.kind}><a href={doc.href}>{doc.name}</a> · {doc.status} · <a href={`${doc.href}?download=1`}>Download</a></p>)}
          <h3>Coming next</h3>
          <p className="aqt-muted">Commercial invoice, packing list, bill of lading and shipping advice appear here after loading. Nothing to download yet.</p>
        </section>
        <aside className="aqt">
          <section className="aqt-card"><h2>Payment</h2><p>{trade.payment}</p><p className="aqt-muted">{trade.paymentNote}</p></section>
          <section className="aqt-card"><h2>Shipment</h2><p>{trade.shipment}</p><p className="aqt-muted">{trade.shipmentNote}</p></section>
          <section className="aqt-card"><h2>How we keep you updated</h2><p>Email update every 2 days, plus an email at every new stage.</p></section>
          <section className="aqt-card" id="desk">
            <h2>Message the desk</h2>
            <textarea value={question} onChange={(event) => setQuestion(event.target.value)} />
            <button type="button" className="aqt-btn" disabled={pending} onClick={() => run(() => askDeskAction(trade.id, question))}>Send</button>
          </section>
        </aside>
      </div>
      <section className="aqt-card">
        <h2>Updates on this trade</h2>
        {trade.updates.length === 0 ? <p className="aqt-muted">No messages yet.</p> : trade.updates.map((update) => <p key={`${update.when}-${update.text}`}><span className="aqt-muted">{update.when} · {update.who}</span><br />{update.text}</p>)}
      </section>
    </article>
  );
}

function Where({ trades, steps }: { trades: MemberTrade[]; steps: Record<string, number | null> }) {
  const [id, setId] = useState(trades[0]?.id ?? "");
  const trade = trades.find((item) => item.id === id) ?? trades[0];
  if (!trade) return <p className="aqt-card">No trades yet.</p>;
  const step = steps[trade.id] ?? null;
  return (
    <div className="aqt">
      <h1>Where your trade is</h1>
      <div className="aqt-kpis four">
        {trades.map((item) => (
          <button key={item.id} type="button" className="aqt-card" aria-pressed={item.id === trade.id} onClick={() => setId(item.id)}>
            <strong>{item.ref}</strong>
            <span className="aqt-muted">{item.product} · {item.route}</span>
            <span className="aqt-bar" aria-hidden>{TRACKER_STEPS.map((_, index) => <i key={index} className={(steps[item.id] ?? 0) > index ? "done" : ""} />)}</span>
          </button>
        ))}
      </div>
      <TradeTracker step={step} />
      <p>Next on this trade: {step == null ? "Accept the firm offer." : step >= 10 ? "This trade is closed." : trackerName(step + 1)} <Link href={`/hub/trade/${encodeURIComponent(trade.id)}`}>Open trade</Link></p>
      <div className="aqt-kpis" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <article className="aqt-card"><h2>Payment</h2><p>{trade.payment}</p></article>
        <article className="aqt-card"><h2>Shipment</h2><p>{trade.shipment}</p></article>
        <article className="aqt-card"><h2>How we keep you updated</h2><p>Email update every 2 days, plus an email at every new stage.</p></article>
      </div>
    </div>
  );
}

function Docs({ trades }: { trades: MemberTrade[] }) {
  const [kind, setKind] = useState("All");
  const [tradeId, setTradeId] = useState("all");
  const folders = [{ id: "all", label: "All trades", count: trades.reduce((sum, trade) => sum + trade.documents.length, 0) }, ...trades.map((trade) => ({ id: trade.id, label: trade.ref, count: trade.documents.length }))];
  const rows = trades.filter((trade) => tradeId === "all" || trade.id === tradeId).flatMap((trade) => [
    { trade, name: "Trade summary", href: `/hub/trade/${encodeURIComponent(trade.id)}/summary`, status: "Auto-generated", type: "Trade summaries" },
    ...trade.documents.map((doc) => ({ trade, name: doc.name, href: doc.href, status: doc.status, type: doc.kind === "firm_offer" ? "Offers" : doc.kind === "proforma" ? "Invoices" : "Contracts" })),
  ]).filter((row) => kind === "All" || row.type === kind);
  return (
    <div className="aqt">
      <h1>Documents</h1>
      <div className="aqt-kpis four">
        {folders.map((folder) => <button key={folder.id} type="button" className="aqt-card" aria-pressed={tradeId === folder.id} onClick={() => setTradeId(folder.id)}><strong>{folder.label}</strong><span className="aqt-muted">{folder.count} files</span></button>)}
      </div>
      <div className="aqt-tabs">{["All", "Trade summaries", "Offers", "Invoices", "Contracts"].map((item) => <button key={item} type="button" aria-selected={kind === item} onClick={() => setKind(item)}>{item}</button>)}</div>
      {rows.length === 0 ? <p className="aqt-card">No documents shared yet.</p> : (
        <div className="aqt-scroll">
          <table className="aqt-table">
            <thead><tr><th>Document</th><th>Trade</th><th>Type</th><th>Shared</th><th /></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.trade.id}-${row.name}`}>
                  <td>{row.name}</td>
                  <td>{row.trade.ref}</td>
                  <td>{row.type}</td>
                  <td>{row.status}</td>
                  <td><a href={row.href}>View</a> {row.href.includes("/summary") ? null : <a href={`${row.href}?download=1`}>Download</a>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
