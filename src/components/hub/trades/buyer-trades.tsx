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
import "@/components/trade-tracker/tracker.css";

export function BuyerTrades({ view, trades, steps, offerOpen }: { view: "trades" | "where" | "docs" | "trade"; trades: MemberTrade[]; steps: Record<string, number | null>; offerOpen?: boolean }) {
  const [filter, setFilter] = useState<"active" | "completed" | "all">("active");
  const shown = trades.filter((trade) => filter === "all" || (filter === "completed" ? trade.stage === "completed" : trade.stage !== "completed"));
  const close = shown.filter((trade) => steps[trade.id] == null);
  const execution = shown.filter((trade) => steps[trade.id] != null);
  const docs = trades.reduce((sum, trade) => sum + trade.documents.length, 0);
  const waiting = trades.filter((trade) => trade.stage === "quote");
  return (
    <div className="tb">
      <div className="tb-subnav" role="tablist" aria-label="Trades">
        <Link href="/hub/trade" aria-selected={view === "trades" || view === "trade"}>Your Trades</Link>
        <Link href="/hub/trade/where" aria-selected={view === "where"}>Where your trade is</Link>
        <Link href="/hub/trade/documents" aria-selected={view === "docs"}>Documents {docs}</Link>
      </div>
      {view === "trades" ? (
        <>
          <div className="tb-head">
            <div>
              <h1>Your Trades</h1>
              <p className="tb-lead">Every trade on your account, where it stands right now, what we need from you, and the documents the desk has shared.</p>
            </div>
            <div className="tb-tabs">
              <Link className="tb-btn line" href="/hub/trade/documents">All documents</Link>
              <Link className="tb-btn dark" href="/hub/order-desk">Request a quote</Link>
            </div>
          </div>
          {waiting.length ? (
            <section className="tb-wait">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="tb-bang" aria-hidden>!</span>
                <h2 style={{ fontSize: 17 }}>Waiting on you</h2>
                <span className="tb-pill" style={{ background: "#fde6d3", color: "#b4531a" }}>{waiting.length}</span>
              </div>
              <div className="tb-wait-grid">
                {waiting.slice(0, 2).map((trade) => (
                  <article key={trade.id} className="tb-card tb-pad" style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", borderColor: "#efe2c8" }}>
                    <span><b className="tb-mono" style={{ color: "#1d6fc4" }}>{trade.ref}</b><span style={{ display: "block", fontWeight: 700 }}>Review your firm offer</span><span className="tb-muted">{trade.product}{trade.detail ? ` · ${trade.detail}` : ""}</span></span>
                    <Link className="tb-btn dark" href={`/hub/trade/${encodeURIComponent(trade.id)}`}>Review offer</Link>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
          <div className="tb-kpis four">
            <article className="tb-card tb-pad"><span className="tb-muted">Active trades</span><span className="tb-count">{trades.filter((trade) => trade.stage !== "completed").length}</span><span className="tb-muted">On your account</span></article>
            <article className="tb-card tb-pad"><span className="tb-muted">Waiting on you</span><span className="tb-count">{waiting.length}</span><span className="tb-muted">Contract to sign, offer to review</span></article>
            <article className="tb-card tb-pad"><span className="tb-muted">In execution</span><span className="tb-count">{execution.length}</span><span className="tb-muted">Accepted quotes</span></article>
            <article className="tb-card tb-pad"><span className="tb-muted">Documents shared</span><span className="tb-count">{docs}</span><span className="tb-muted">Across all trades</span></article>
          </div>
          <div className="tb-head">
            <h2>Trades by stage</h2>
            <div className="tb-seg" role="group" aria-label="Filter trades">
              {(["active", "completed", "all"] as const).map((item) => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item[0].toUpperCase() + item.slice(1)}{item === "active" ? ` (${shown.length})` : item === "completed" ? ` (${trades.filter((trade) => trade.stage === "completed").length})` : ""}</button>)}
            </div>
          </div>
          <Section title="Close trade" stage={1} rows={close} steps={steps} />
          <Section title="Trade execution" stage={2} rows={execution} steps={steps} />
          <section className="tb-card">
            <div className="tb-tools"><h2>Latest updates</h2><span className="tb-muted">Updates from the desk, shipment news and documents shared with you</span></div>
            {trades.flatMap((trade) => trade.updates.slice(0, 2).map((update) => ({ ...update, id: trade.id, ref: trade.ref }))).slice(0, 6).map((item) => (
              <div key={`${item.id}-${item.when}-${item.text}`} className="tb-note">
                <span className="tb-muted">{item.when}</span>
                <Link className="tb-mono" href={`/hub/trade/${encodeURIComponent(item.id)}`} style={{ color: "#1d6fc4", fontWeight: 700 }}>{item.ref}</Link>
                <span>{item.text}</span>
                <span className="tb-pill" style={{ background: "#e6effa", color: "#1d6fc4" }}>{item.who || "Update"}</span>
              </div>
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

function Section({ title, stage, rows, steps }: { title: string; stage: 1 | 2; rows: MemberTrade[]; steps: Record<string, number | null> }) {
  const chips = stage === 1 ? ["Enquiry", "Quotes", "Firm offer", "You accept"] : TRACKER_STEPS.map((name, index) => `${index + 1} ${name}`);
  return (
    <section className={`tb-card tb-section ${stage === 1 ? "orange" : "green"}`}>
      <div className="tb-pad" style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 12 }}>
          <span className={`tb-num ${stage === 1 ? "orange" : "green"}`}>{stage}</span>
          <div>
            <p className="tb-kicker" style={{ color: stage === 1 ? "#e8873a" : "#1f8a4c" }}>Stage {stage} of 2</p>
            <h2>{title} <span className="tb-pill" style={{ background: "#eef1f5" }}>{rows.length} {rows.length === 1 ? "trade" : "trades"}</span></h2>
            <p className="tb-muted">{stage === 1 ? "From your enquiry to an agreed firm offer. The desk finds suppliers and prices; you review the firm offer and accept it." : "After you accept: contract and payment, production, inspection, loading, sailing, arrival and settlement."}</p>
          </div>
        </div>
        <ol className="tb-chips">{chips.map((chip, index) => <li key={chip} style={{ display: "flex", alignItems: "center", gap: 6 }}><span>{chip}</span>{index < chips.length - 1 ? <i aria-hidden>→</i> : null}</li>)}</ol>
      </div>
      {rows.length === 0 ? <p className="tb-empty">{stage === 1 ? "No trades are being closed right now." : "No trades in execution yet. Accept a firm offer to start."}</p> : (
        <div className="tb-scroll">
          <table className="tb-table">
            <thead><tr><th>Trade</th><th>Route</th><th>Where it is</th><th>{stage === 1 ? "Shipment window" : "Shipment"}</th><th>Payment</th><th>Documents</th><th>Your next step</th></tr></thead>
            <tbody>
              {rows.map((trade) => {
                const step = steps[trade.id] ?? null;
                const total = stage === 1 ? 4 : 10;
                const done = stage === 1 ? 2 : Math.max(0, (step ?? 1) - 1);
                return (
                  <tr key={trade.id}>
                    <td><Link href={`/hub/trade/${encodeURIComponent(trade.id)}`}><b className="tb-mono" style={{ color: "#1d6fc4" }}>{trade.ref}</b><span style={{ display: "block", fontWeight: 700 }}>{trade.product}</span><span className="tb-muted">{trade.detail}</span></Link></td>
                    <td>{trade.route}</td>
                    <td><span className="tb-pill" style={{ background: stage === 2 ? "#e3f4ea" : "#fde6d3", color: stage === 2 ? "#1f7a45" : "#b4531a" }}>{step == null ? trade.stageLabel : trackerName(step)}</span><span className="tb-bar" aria-hidden>{Array.from({ length: Math.min(total, 10) }, (_, index) => <i key={index} className={index < done ? "ok" : ""} />)}</span><span className="tb-muted">{step == null ? "" : `Step ${step} of 10`}</span></td>
                    <td>{trade.shipment}</td>
                    <td>{trade.payment}</td>
                    <td><b>{trade.documents.length ? `${trade.documents.length} documents` : "None yet"}</b></td>
                    <td><Link className="tb-btn dark" href={`/hub/trade/${encodeURIComponent(trade.id)}`}>{step == null ? (trade.stage === "quote" ? "Review offer" : "View enquiry") : "Open trade"}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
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
  const facts = trade.terms.slice(0, 4);
  return (
    <article className="tb">
      <p className="tb-crumb"><Link href="/hub/trade">Your Trades</Link> / {trade.ref}</p>
      <header className="tb-hero">
        <div className="tb-head">
          <div>
            <span className="tb-pill tb-mono">{trade.ref}</span>
            <span className="tb-pill" style={{ marginLeft: 8 }}>{step == null ? trade.stageLabel : trackerName(step)}</span>
            <h1 style={{ marginTop: 12 }}>{trade.product}</h1>
            <p>{trade.route}{trade.detail ? ` · ${trade.detail}` : ""}</p>
          </div>
          <a className="tb-btn glass" href="#desk">Message the desk</a>
        </div>
        <div className="tb-tiles">
          {facts.map((term) => <div key={term.label} className="tb-tile"><span>{term.label}</span><b>{term.value}</b></div>)}
        </div>
      </header>
      <TradeTracker step={step} />
      {offerOpen ? (
        <section className="tb-card tb-pad">
          <h2>Firm offer</h2>
          <p className="tb-muted" style={{ marginTop: 6 }}>The price shown is your price. Accepting starts trade execution at step 1.</p>
          <div className="tb-tabs" style={{ marginTop: 12 }}>
            {confirm ? <button type="button" className="tb-btn dark" disabled={pending} onClick={() => run(() => acceptQuoteAction(trade.id))}>{pending ? "Accepting…" : "Confirm accept"}</button> : <button type="button" className="tb-btn dark" onClick={() => setConfirm(true)}>Accept firm offer</button>}
            <button type="button" className="tb-btn" disabled={pending || !reason.trim()} onClick={() => run(() => declineQuoteAction(trade.id, reason))}>Decline</button>
          </div>
          <label style={{ marginTop: 12 }}>Why you are declining, if you are<textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Tell the desk why" /></label>
        </section>
      ) : null}
      <div className="tb-split">
        <div className="tb-stack">
          <section className="tb-card tb-pad">
            <h2>What we need from you</h2>
            <form className="tb-row" action={(formData) => run(() => buyerUploadAction(formData))}>
              <input type="hidden" name="id" value={trade.id} />
              <input type="hidden" name="kind" value="contract" />
              <span><b>Sign and return the sales contract</b><span className="tb-muted" style={{ display: "block" }}>Upload the signed copy</span><input name="file" type="file" /></span>
              <button className="tb-btn" type="submit">Upload signed copy</button>
            </form>
            <form className="tb-row" action={(formData) => run(() => buyerUploadAction(formData))}>
              <input type="hidden" name="id" value={trade.id} />
              <input type="hidden" name="kind" value="sblc" />
              <span><b>Arrange the SBLC with your bank</b><span className="tb-muted" style={{ display: "block" }}>Needed before production and bagging</span><input name="file" type="file" /></span>
              <button className="tb-btn" type="submit">Upload SBLC copy</button>
            </form>
            <form className="tb-row" action={(formData) => run(() => buyerUploadAction(formData))}>
              <input type="hidden" name="id" value={trade.id} />
              <input type="hidden" name="kind" value="consignee" />
              <span style={{ flex: 1 }}><b>Confirm consignee and notify party</b><input name="details" value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Consignee details" /></span>
              <button className="tb-btn" type="submit">Confirm details</button>
            </form>
          </section>
          <section className="tb-card">
            <div className="tb-tools"><h2>Documents</h2><span className="tb-muted">Shared with you by the desk</span></div>
            <div className="tb-row" style={{ padding: "12px 18px" }}>
              <span style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="tb-file">PDF</span><span><b>Trade summary</b><span className="tb-muted" style={{ display: "block" }}>Auto-generated</span></span></span>
              <span className="tb-tabs"><span className="tb-pill" style={{ background: "#e3f4ea", color: "#1f7a45" }}>Auto-generated</span><Link className="tb-btn" href={`/hub/trade/${encodeURIComponent(trade.id)}/summary`}>View</Link></span>
            </div>
            {trade.documents.map((doc) => (
              <div key={doc.kind} className="tb-row" style={{ padding: "12px 18px" }}>
                <span style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="tb-file">PDF</span><span><b>{doc.name}</b><span className="tb-muted" style={{ display: "block" }}>{doc.updated}</span></span></span>
                <span className="tb-tabs"><span className="tb-pill" style={{ background: "#e6effa", color: "#1d6fc4" }}>{doc.status}</span><a className="tb-btn" href={doc.href}>View</a><a className="tb-btn" href={`${doc.href}?download=1`}>Download</a></span>
              </div>
            ))}
            <div className="tb-pad">
              <h3>Coming next</h3>
              <p className="tb-muted" style={{ marginTop: 6 }}>Commercial invoice, packing list, bill of lading and shipping advice appear here after loading. Nothing to download yet.</p>
            </div>
          </section>
          <section className="tb-card">
            <div className="tb-tools"><h2>Updates on this trade</h2><span className="tb-muted">Email every 2 days, and at every new stage</span></div>
            {trade.updates.length === 0 ? <p className="tb-empty">No messages yet.</p> : trade.updates.map((update) => (
              <div key={`${update.when}-${update.text}`} className="tb-note">
                <span className="tb-muted">{update.when}</span>
                <span className="tb-pill" style={{ background: "#e6effa", color: "#1d6fc4" }}>{update.who || "Update"}</span>
                <span>{update.text}</span>
                <span />
              </div>
            ))}
          </section>
        </div>
        <aside className="tb-stack">
          <section className="tb-card tb-pad"><h2>Payment</h2><p style={{ marginTop: 8 }}>{trade.payment}</p><p className="tb-muted">{trade.paymentNote}</p></section>
          <section className="tb-card tb-pad"><h2>Shipment</h2><p style={{ marginTop: 8 }}>{trade.shipment}</p><p className="tb-muted">{trade.shipmentNote}</p></section>
          <section className="tb-card tb-pad"><h2>How we keep you updated</h2><p style={{ marginTop: 8 }}>Email update every 2 days, plus an email at every new stage.</p></section>
          <section className="tb-card tb-pad" id="desk">
            <h2>Message the desk</h2>
            <label style={{ marginTop: 10 }}>Ask a question<textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a question about this trade" /></label>
            <button type="button" className="tb-btn dark" style={{ marginTop: 10 }} disabled={pending} onClick={() => run(() => askDeskAction(trade.id, question))}>Send</button>
          </section>
        </aside>
      </div>
    </article>
  );
}

function Where({ trades, steps }: { trades: MemberTrade[]; steps: Record<string, number | null> }) {
  const [id, setId] = useState(() => trades.find((item) => steps[item.id] != null)?.id ?? trades[0]?.id ?? "");
  const trade = trades.find((item) => item.id === id) ?? trades[0];
  if (!trade) return <p className="tb-card">No trades yet.</p>;
  const step = steps[trade.id] ?? null;
  const next = step == null ? "Accept the firm offer to start the tracker." : step >= 10 ? "This trade is closed." : `Step ${step} of 10 is ${trackerName(step)}.`;
  return (
    <div className="tb">
      <div>
        <h1>Where your trade is</h1>
        <p className="tb-lead">Follow each trade from quote accepted to trade closed. The desk updates this as your trade moves, and you get an email at every new step.</p>
      </div>
      <div className="tb-picks" role="radiogroup" aria-label="Choose a trade">
        {trades.map((item) => {
          const current = steps[item.id] ?? null;
          const on = item.id === trade.id;
          return (
            <button key={item.id} type="button" role="radio" className="tb-pick" aria-checked={on} onClick={() => setId(item.id)}>
              <span className="tb-pick-top">
                <span className="tb-mono" style={{ color: "#1d6fc4", fontWeight: 700 }}>{item.ref}</span>
                <span className="tb-pill" style={{ background: current == null ? "#fde6d3" : "#e3f4ea", color: current == null ? "#b4531a" : "#1f7a45" }}>{current == null ? item.stageLabel : trackerName(current)}</span>
              </span>
              <strong>{item.product}</strong>
              <span className="tb-muted">{item.route}</span>
              <span className="tb-bar" aria-hidden>{TRACKER_STEPS.map((_, index) => <i key={index} className={current != null && index < current - 1 ? "ok" : current === index + 1 ? "now" : ""} />)}</span>
            </button>
          );
        })}
      </div>
      <TradeTracker step={step} title="Trade tracker · 10 steps" />
      <div className="tb-next">
        <div>
          <p className="tb-kicker">Next on this trade</p>
          <p style={{ fontWeight: 700, marginTop: 4 }}>{next}</p>
        </div>
        <Link className="tb-btn dark" href={`/hub/trade/${encodeURIComponent(trade.id)}`}>Open trade</Link>
      </div>
      <div className="tb-split">
        <section className="tb-card tb-pad">
          <div className="tb-head">
            <h2>Updates on this trade</h2>
            <span className="tb-muted">Email every 2 days, and at every new step</span>
          </div>
          {trade.updates.length === 0 ? <p className="tb-muted" style={{ marginTop: 12 }}>No updates on this trade yet.</p> : (
            <ol className="tb-time" style={{ marginTop: 14 }}>
              {trade.updates.map((update) => (
                <li key={`${update.when}-${update.text}`}>
                  <p className="tb-muted">{update.when} · {update.who || "Update"}</p>
                  <p style={{ marginTop: 4 }}>{update.text}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
        <aside className="tb-stack">
          <section className="tb-card tb-pad">
            <h2>Payment</h2>
            <div className="tb-kv"><span>Terms</span><b>{trade.payment}</b></div>
            {trade.paymentNote ? <div className="tb-kv"><span>Note</span><b>{trade.paymentNote}</b></div> : null}
          </section>
          <section className="tb-card tb-pad">
            <h2>Shipment</h2>
            <div className="tb-kv"><span>Window</span><b>{trade.shipment}</b></div>
            {trade.shipmentNote ? <div className="tb-kv"><span>Route</span><b>{trade.shipmentNote}</b></div> : null}
          </section>
          <section className="tb-card tb-pad">
            <h2>How we keep you updated</h2>
            <div className="tb-mail">
              <span className="tb-num blue" aria-hidden>@</span>
              <span><b>Email update every 2 days</b><span className="tb-muted" style={{ display: "block" }}>Plus an email whenever your trade moves to a new step.</span></span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Docs({ trades }: { trades: MemberTrade[] }) {
  const [kind, setKind] = useState("All");
  const [tradeId, setTradeId] = useState("all");
  const total = trades.reduce((sum, trade) => sum + trade.documents.length, 0);
  const typeOf = (kindName: MemberTrade["documents"][number]["kind"]) => kindName === "firm_offer" ? "Offers" : kindName === "proforma" ? "Invoices" : "Contracts";
  const labelOf = (type: string) => type === "Trade summaries" ? "Summary" : type === "Offers" ? "Offer" : type === "Invoices" ? "Invoice" : "Contract";
  const rows = trades.filter((trade) => tradeId === "all" || trade.id === tradeId).flatMap((trade) => [
    { trade, name: "Trade summary", ref: trade.ref, href: `/hub/trade/${encodeURIComponent(trade.id)}/summary`, status: "Auto-generated", type: "Trade summaries", download: false },
    ...trade.documents.map((doc) => ({ trade, name: doc.name, ref: trade.ref, href: doc.href, status: doc.status, type: typeOf(doc.kind), download: true })),
  ]).filter((row) => kind === "All" || row.type === kind);
  const selected = trades.find((trade) => trade.id === tradeId);
  return (
    <div className="tb">
      <div className="tb-head">
        <div>
          <h1>Documents</h1>
          <p className="tb-lead">Everything the desk has shared with you, by trade. A document appears here as soon as the desk makes it available.</p>
        </div>
        <span className="tb-muted">{trades.length} trades · {total} documents</span>
      </div>
      <div className="tb-picks" role="radiogroup" aria-label="Document folders" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
        <button type="button" role="radio" className="tb-pick" aria-checked={tradeId === "all"} onClick={() => setTradeId("all")}>
          <span className="tb-pick-top">
            <span className="tb-mono" style={{ color: "#1d6fc4", fontWeight: 700 }}>All trades</span>
            <span className="tb-pill" style={{ background: "#e3f4ea", color: "#1f7a45" }}>{total} {total === 1 ? "file" : "files"}</span>
          </span>
          <span>Every document shared with you</span>
          <span style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>{["Offers", "Invoices", "Contracts"].map((chip) => <span key={chip} className="tb-chip">{chip}</span>)}</span>
        </button>
        {trades.map((trade) => (
          <button key={trade.id} type="button" role="radio" className="tb-pick" aria-checked={tradeId === trade.id} onClick={() => setTradeId(trade.id)}>
            <span className="tb-pick-top">
              <span className="tb-mono" style={{ color: "#1d6fc4", fontWeight: 700 }}>{trade.ref}</span>
              <span className="tb-pill" style={{ background: "#eef1f5", color: "#3e4a5a" }}>{trade.stageLabel}</span>
            </span>
            <span>{trade.product}</span>
            <span className="tb-muted">{trade.documents.length} {trade.documents.length === 1 ? "document" : "documents"}</span>
            <span style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
              {(trade.documents.length ? trade.documents.map((doc) => doc.name) : ["Nothing yet"]).map((chip) => <span key={chip} className="tb-chip">{chip}</span>)}
            </span>
          </button>
        ))}
      </div>
      <section className="tb-card">
        <div className="tb-tools">
          <h2>{selected ? `Documents · ${selected.ref}` : "All documents"}</h2>
          <div className="tb-seg" role="tablist">{["All", "Trade summaries", "Offers", "Invoices", "Contracts"].map((item) => <button key={item} type="button" aria-selected={kind === item} onClick={() => setKind(item)}>{item}</button>)}</div>
        </div>
        {rows.length === 0 ? <p className="tb-empty">Firm offers, proformas and sales contracts show up as soon as the desk shares them.</p> : (
          <div className="tb-scroll">
            <table className="tb-table">
              <thead><tr><th>Document</th><th>Trade</th><th>Type</th><th>Shared</th><th style={{ textAlign: "right" }}>Actions</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.trade.id}-${row.name}`}>
                    <td><b>{row.name}</b><span className="tb-muted tb-mono" style={{ display: "block" }}>{row.ref}</span></td>
                    <td className="tb-mono" style={{ color: "#1d6fc4", fontWeight: 700 }}>{row.trade.ref}</td>
                    <td>{labelOf(row.type)}</td>
                    <td className="tb-muted">{row.status}</td>
                    <td style={{ textAlign: "right" }}>
                      <span className="tb-tabs" style={{ justifyContent: "flex-end" }}>
                        <a className="tb-btn" href={row.href}>View</a>
                        {row.download ? <a className="tb-btn" href={`${row.href}?download=1`}>Download</a> : null}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="tb-muted" style={{ padding: "12px 16px" }}>Certificates (COA, COO, TDS) are Aquifert copies.</p>
      </section>
    </div>
  );
}
