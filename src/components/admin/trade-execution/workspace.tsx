"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { moveTrackerAction, requestCertificateAction, saveCertificateAction, sendDocumentsAction, setVisibilityAction, uploadCertificateAction } from "@/app/admin/(console)/desk/execution/actions";
import { saveCadenceAction, sendCadenceNowAction } from "@/app/admin/(console)/desk/follow-up-actions";
import { TradeTracker } from "@/components/trade-tracker/tracker";
import { buyerLabel } from "@/components/admin/desk-shortlists/present";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { documentCatalogue, lockFor, type CatalogDoc } from "@/lib/trade-execution/documents";
import { DEFAULT_REDACTION, moneyMt, normaliseRules, type RedactionRule } from "@/lib/trade-execution/rules";
import { CADENCE_FREQUENCIES } from "@/lib/desk-hitl/types";
import { TRACKER_STEPS, isTrackerStep } from "@/lib/trade-execution/tracker";
import "@/components/trade-screens/screens.css";

type Cert = { cert_type: "COA" | "COO" | "TDS"; state: string; rules: unknown; original_path: string | null; copy_path: string | null; extracted: unknown };
type Audit = { id: string; at: string; actor: string | null; what: string; detail: string | null };

const GROUPS = ["Contract and payment", "Supplier order", "Quality and origin", "Shipping"] as const;

export function ExecutionWorkspace({ deal, step, visible, certs, audits }: { deal: DeskDeal; step: number | null; visible: Record<string, boolean>; certs: Cert[]; audits: Audit[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<"docs" | "certs" | "send" | "tracking" | "history">("docs");
  const [filter, setFilter] = useState("All");
  const [recipient, setRecipient] = useState<"buyer" | "supplier">("buyer");
  const [picked, setPicked] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const approved = useMemo(() => new Set(certs.filter((row) => row.state === "approved").map((row) => row.cert_type)), [certs]);
  const docs = documentCatalogue(deal, approved);
  const offer = selectedOffer(deal);
  const shown = docs.filter((doc) => {
    if (filter === "For the buyer") return doc.buyerSafe;
    if (filter === "For the supplier") return doc.supplierSafe;
    if (filter === "COA, COO, TDS") return Boolean(doc.certificate);
    return true;
  });
  const buyerVisibleCount = docs.filter((doc) => (visible[doc.id] ?? doc.defaultVisible) && !lockFor(doc, step)).length;
  const run = (work: () => Promise<{ ok: boolean; message: string }>) => start(async () => {
    const result = await work();
    if (!result.ok) { toast.error(result.message); return; }
    toast.success(result.message);
    router.refresh();
  });
  return (
    <div className="tb">
      <header className="tb-hero desk">
        <div className="tb-head">
          <div>
            <p className="tb-kicker" style={{ color: "#7fc9a0" }}>Trade execution · {displayRfqCode(deal.requestId)} · In execution</p>
            <h1>{deal.product}</h1>
            <p>{buyerLabel(deal)} · {deal.incoterm || "Incoterm to confirm"} · {deal.execution?.paymentTerms || "Payment to confirm"} · {moneyMt(deal.buyerPrice, deal.currency)}</p>
          </div>
          <div className="tb-tabs">
            <Link className="tb-btn glass" href={`/admin/desk/${deal.id}`}>Message buyer</Link>
            <button type="button" className="tb-btn inverse" onClick={() => setTab("send")}>Send documents</button>
          </div>
        </div>
        <div className="tb-tiles">
          <button type="button" className="tb-tile" onClick={() => setTab("docs")}><span>To the buyer</span><b>{docs.filter((doc) => doc.buyerCopy === "ready").length} ready</b></button>
          <button type="button" className="tb-tile" onClick={() => setTab("docs")}><span>To the supplier</span><b>{docs.filter((doc) => doc.supplierCopy === "ready").length} ready</b></button>
          <button type="button" className="tb-tile" onClick={() => setTab("certs")}><span>Aquifert copies</span><b>{approved.size} of 3 approved</b></button>
          <button type="button" className="tb-tile" onClick={() => setTab("tracking")}><span>Trade stage</span><b>{step == null ? "Not started" : `Step ${step} of 10`}</b></button>
        </div>
      </header>
      <div className="tb-seg" role="tablist">
        {([["docs", "Documents"], ["certs", "COA, COO and TDS"], ["send", "Send documents"], ["tracking", "Tracking"], ["history", "History"]] as const).map(([id, label]) => (
          <button key={id} type="button" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {tab === "docs" ? <Documents docs={shown} all={docs} dealId={deal.id} step={step} visible={visible} filter={filter} setFilter={setFilter} buyerName={buyerLabel(deal)} count={buyerVisibleCount} pending={pending} run={run} onCert={() => setTab("certs")} onSend={(doc) => { setTab("send"); setRecipient(doc.supplierSafe && !doc.buyerSafe ? "supplier" : "buyer"); setPicked([doc.id]); }} /> : null}
      {tab === "certs" ? <Certificates dealId={deal.id} certs={certs} pending={pending} run={run} /> : null}
      {tab === "send" ? <Send deal={deal} docs={docs} recipient={recipient} setRecipient={setRecipient} picked={picked} setPicked={setPicked} offerEmail={offer?.supplierEmail || ""} pending={pending} run={run} /> : null}
      {tab === "tracking" ? <Tracking deal={deal} step={step} pending={pending} run={run} /> : null}
      {tab === "history" ? <History deal={deal} audits={audits} /> : null}
    </div>
  );
}

function Documents({ docs, all, dealId, step, visible, filter, setFilter, buyerName, count, pending, run, onCert, onSend }: { docs: CatalogDoc[]; all: CatalogDoc[]; dealId: string; step: number | null; visible: Record<string, boolean>; filter: string; setFilter: (value: string) => void; buyerName: string; count: number; pending: boolean; run: (work: () => Promise<{ ok: boolean; message: string }>) => void; onCert: () => void; onSend: (doc: CatalogDoc) => void }) {
  return (
    <section className="tb-stack">
      <div className="tb-explain">
        <article className="b"><strong>Buyer copies</strong><p className="tb-muted">Show the buyer price only. Supplier name and cost never appear.</p></article>
        <article className="o"><strong>Supplier copies</strong><p className="tb-muted">Show the supplier cost only. The buyer price never appears.</p></article>
        <article className="g"><strong>COA, COO, TDS</strong><p className="tb-muted">Go to the buyer as Aquifert copies, made in the Certificates tab.</p></article>
      </div>
      <section className="tb-card">
      <div className="tb-tools">
        <p>{count} documents visible to {buyerName}. <a className="tb-link" href={`/hub/trade/${encodeURIComponent(dealId)}`}>Preview as buyer</a></p>
        <div className="tb-tabs">
          <button type="button" className="tb-btn" disabled={pending} onClick={() => run(async () => {
            for (const doc of all) {
              const lock = lockFor(doc, step);
              if (lock) continue;
              const result = await setVisibilityAction(dealId, doc.id, true);
              if (!result.ok) return { ok: false, message: result.message || "Could not update that document." };
            }
            return { ok: true, message: "Ready documents are visible to the buyer." };
          })}>Show all ready documents</button>
        </div>
      </div>
      <div className="tb-pad" style={{ paddingBottom: 0 }}>
        <div className="tb-seg">
          {["All", "For the buyer", "For the supplier", "COA, COO, TDS"].map((item) => <button key={item} type="button" aria-selected={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
        </div>
      </div>
      {docs.length === 0 ? <p className="tb-empty">Nothing in this filter.</p> : (
        <div className="tb-scroll">
          <table className="tb-table">
            <thead><tr><th>Document</th><th>Made by</th><th>Buyer copy</th><th>Supplier copy</th><th>Shown in buyer&apos;s app</th><th>Actions</th></tr></thead>
            <tbody>
              {GROUPS.map((group) => {
                const rows = docs.filter((doc) => doc.group === group);
                if (!rows.length) return null;
                return (
                  <Fragment key={group}>
                    <tr className="tb-group"><td colSpan={6}>{group}</td></tr>
                    {rows.map((doc) => {
                      const lock = lockFor(doc, step);
                      const on = !lock && (visible[doc.id] ?? doc.defaultVisible);
                      const pill = (copy: string) => copy === "ready" ? { background: "#e3f4ea", color: "#1f7a45" } : copy === "waiting" || copy === "after_loading" ? { background: "#fff1cc", color: "#8a5a00" } : { background: "#eef1f5", color: "#5b6675" };
                      return (
                        <tr key={doc.id}>
                          <td><span style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="tb-file">PDF</span><span><strong>{doc.name}</strong></span></span></td>
                          <td>{doc.madeBy}</td>
                          <td><span className="tb-pill" style={pill(doc.buyerCopy)}>{doc.buyerNote}</span></td>
                          <td><span className="tb-pill" style={pill(doc.supplierCopy)}>{doc.supplierNote}</span></td>
                          <td>
                            <span className="tb-switch-row">
                              <button type="button" className="tb-switch" role="switch" aria-checked={on} aria-label={`Show ${doc.name} in the buyer's app`} disabled={pending || Boolean(lock)} onClick={() => run(async () => {
                                const result = await setVisibilityAction(dealId, doc.id, !on);
                                return { ok: result.ok, message: result.message || "Could not update that document." };
                              })} />
                              <span className="tb-muted">{lock ? lock.replaceAll("_", " ") : on ? "Visible" : "Hidden"}</span>
                            </span>
                          </td>
                          <td className="tb-tabs">
                            {doc.href ? <a className="tb-btn" href={doc.href}>View</a> : null}
                            {doc.certificate && doc.buyerCopy !== "ready" ? <button type="button" className="tb-btn" onClick={onCert}>Make Aquifert copy</button> : null}
                            {(doc.buyerCopy === "ready" || doc.supplierCopy === "ready") ? <button type="button" className="tb-btn dark" onClick={() => onSend(doc)}>{doc.buyerCopy === "ready" && doc.defaultVisible ? "Resend" : "Send"}</button> : <button type="button" className="tb-btn" onClick={() => doc.certificate ? onCert() : onSend(doc)}>Chase</button>}
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      </section>
    </section>
  );
}

function Certificates({ dealId, certs, pending, run }: { dealId: string; certs: Cert[]; pending: boolean; run: (work: () => Promise<{ ok: boolean; message: string }>) => void }) {
  return (
    <div className="tb-stack">
      <p className="tb-muted">1 Upload → 2 Supplier details removed → 3 Review side by side → 4 Approve for the buyer. Scans are checked by the desk. Nothing is read automatically.</p>
      <div className="tb-kpis three" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {(["COA", "COO", "TDS"] as const).map((type) => <CertificateCard key={type} dealId={dealId} type={type} row={certs.find((item) => item.cert_type === type)} pending={pending} run={run} />)}
      </div>
    </div>
  );
}

function CertificateCard({ dealId, type, row, pending, run }: { dealId: string; type: "COA" | "COO" | "TDS"; row?: Cert; pending: boolean; run: (work: () => Promise<{ ok: boolean; message: string }>) => void }) {
  const [rules, setRules] = useState(() => normaliseRules((row?.rules as RedactionRule[] | null) ?? DEFAULT_REDACTION));
  const extracted = (row?.extracted && typeof row.extracted === "object" ? row.extracted : {}) as { product?: string; origin?: string; lab?: string; results?: string };
  const [fields, setFields] = useState({ product: extracted.product || "", origin: extracted.origin || "", lab: extracted.lab || "", results: extracted.results || "" });
  const state = row?.state || "not_uploaded";
  const progress = state === "approved" ? 4 : state === "ready_to_review" ? 3 : state === "requested" ? 1 : row?.original_path ? 2 : 0;
  const title = type === "COA" ? "Certificate of analysis" : type === "COO" ? "Certificate of origin" : "Technical data sheet";
  return (
    <article className="tb-card tb-pad">
      <strong>{type}</strong>
      <p>{title}</p>
      <p className="tb-muted">{state === "approved" ? "Approved" : state === "ready_to_review" ? "Ready to review" : state === "requested" ? "Requested" : "Not uploaded"}</p>
      <span className="tb-bar" aria-hidden>{[0, 1, 2, 3].map((step) => <i key={step} className={step < progress ? "ok" : ""} />)}</span>
      {type === "COO" ? <p className="tb-warn">This is an official certificate. The original still travels with the shipping documents.</p> : null}
      <form action={(formData) => run(async () => {
        formData.set("rules", JSON.stringify(rules));
        return uploadCertificateAction(formData);
      })}>
        <input type="hidden" name="id" value={dealId} />
        <input type="hidden" name="type" value={type} />
        <label>Product<input name="product" value={fields.product} onChange={(event) => setFields({ ...fields, product: event.target.value })} /></label>
        <label>Country of origin<input name="origin" value={fields.origin} onChange={(event) => setFields({ ...fields, origin: event.target.value })} /></label>
        <label>Issuing lab and certificate no.<input name="lab" value={fields.lab} onChange={(event) => setFields({ ...fields, lab: event.target.value })} /></label>
        <label>Results and methods<textarea name="results" value={fields.results} onChange={(event) => setFields({ ...fields, results: event.target.value })} /></label>
        <label>PDF or image, up to 10 MB<input name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" /></label>
        <button className="tb-btn" type="submit" disabled={pending}>{row?.original_path ? "Replace upload" : "Choose file"}</button>
      </form>
      <button type="button" className="tb-btn" disabled={pending} onClick={() => run(() => requestCertificateAction(dealId, type))}>Request from supplier</button>
      {row?.original_path ? (
        <div className="tb-split">
          <section>
            <h3>Supplier original · desk only</h3>
            {rules.filter((rule) => rule.action === "remove").map((rule) => <p key={rule.field} className="tb-muted" style={{ textDecoration: "line-through" }}>{rule.label}</p>)}
            <a href={`/admin/desk/execution/${dealId}/certificate/${type}`}>Open original</a>
          </section>
          <section>
            <h3>Aquifert copy</h3>
            {rules.filter((rule) => rule.action === "keep").map((rule) => <p key={rule.field}>{rule.label}</p>)}
            {row.copy_path ? <a href={`/admin/desk/execution/${dealId}/certificate/${type}?copy=1`}>Download Aquifert PDF</a> : null}
          </section>
        </div>
      ) : null}
      <ul>
        {rules.map((rule) => (
          <li key={rule.field}>
            <button type="button" className="tb-btn" disabled={rule.locked || pending} onClick={() => setRules(rules.map((item) => item.field === rule.field ? { ...item, action: item.action === "keep" ? "remove" : "keep" } : item))}>{rule.label}: {rule.locked ? "Kept" : rule.action === "keep" ? "Keep" : "Remove"}</button>
          </li>
        ))}
      </ul>
      <button type="button" className="tb-btn dark" disabled={pending || !row?.copy_path} onClick={() => run(() => saveCertificateAction({ id: dealId, type, state: "approved", rulesJson: JSON.stringify(rules) }))}>Approve for the buyer</button>
    </article>
  );
}

function Send({ deal, docs, recipient, setRecipient, picked, setPicked, offerEmail, pending, run }: { deal: DeskDeal; docs: CatalogDoc[]; recipient: "buyer" | "supplier"; setRecipient: (value: "buyer" | "supplier") => void; picked: string[]; setPicked: (value: string[]) => void; offerEmail: string; pending: boolean; run: (work: () => Promise<{ ok: boolean; message: string }>) => void }) {
  const [subject, setSubject] = useState(`${displayRfqCode(deal.requestId)} | ${deal.product} | ${recipient === "supplier" ? "Order documents" : "Documents"}`);
  const [body, setBody] = useState("Please find the documents for this trade.");
  const [copyTo, setCopyTo] = useState("");
  const [when, setWhen] = useState("");
  const to = recipient === "buyer" ? deal.buyerEmail : offerEmail;
  const name = recipient === "buyer" ? (deal.buyerName || "the buyer") : "the supplier";
  return (
    <section className="tb-card tb-pad">
      <div className="tb-seg">
        <button type="button" aria-selected={recipient === "buyer"} onClick={() => { setRecipient("buyer"); setPicked([]); }}>Buyer</button>
        <button type="button" aria-selected={recipient === "supplier"} onClick={() => { setRecipient("supplier"); setPicked([]); }}>Supplier</button>
      </div>
      <p>To {to || "No email on file"}</p>
      {docs.map((doc) => {
        const copy = recipient === "buyer" ? doc.buyerCopy : doc.supplierCopy;
        const allowed = (recipient === "buyer" ? doc.buyerSafe : doc.supplierSafe) && copy === "ready";
        return (
          <label key={doc.id} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
            <input type="checkbox" disabled={!allowed} checked={picked.includes(doc.id)} onChange={() => setPicked(picked.includes(doc.id) ? picked.filter((id) => id !== doc.id) : [...picked, doc.id])} />
            {doc.name}{allowed ? "" : ` — ${recipient === "buyer" ? doc.buyerNote : doc.supplierNote}`}
          </label>
        );
      })}
      <p className="tb-muted">{recipient === "buyer" ? "Buyer check: no supplier name or cost. Certificates are Aquifert copies." : "Supplier check: no buyer price. The supplier cost is used and the reference is on the documents."}</p>
      <div className="tb-tabs">{picked.map((id) => <span key={id} className="tb-pill">{docs.find((doc) => doc.id === id)?.name}{docs.find((doc) => doc.id === id)?.certificate ? " · Aquifert copy" : ""}</span>)}</div>
      <label>Cc<input className="tb-field" type="email" value={copyTo} onChange={(event) => setCopyTo(event.target.value)} placeholder="Desk copy" /></label>
      <label>Subject<input className="tb-field" value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
      <label>Message<textarea value={body} onChange={(event) => setBody(event.target.value)} rows={4} /></label>
      <label>Schedule<input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} /></label>
      <div className="tb-tabs">
        <button type="button" className="tb-btn" disabled={pending} onClick={() => run(async () => {
          const result = await sendDocumentsAction({ id: deal.id, recipient, to, subject, body, documentIds: picked, mode: "send_to_me_first", key: `${deal.id}:me:${picked.join(",")}:${subject}`, copyTo });
          return { ok: result.ok, message: result.message || "Could not send those documents." };
        })}>Send to my email first</button>
        <button type="button" className="tb-btn" disabled={pending || !when} onClick={() => run(async () => {
          const result = await sendDocumentsAction({ id: deal.id, recipient, to, subject, body, documentIds: picked, mode: "schedule", scheduledAt: new Date(when).toISOString(), key: `${deal.id}:schedule:${picked.join(",")}:${when}`, copyTo });
          return { ok: result.ok, message: result.message || "Could not schedule those documents." };
        })}>Schedule</button>
        <button type="button" className="tb-btn dark" disabled={pending} onClick={() => {
          if (!window.confirm(`Send these documents to ${name}?`)) return;
          run(async () => {
            const result = await sendDocumentsAction({ id: deal.id, recipient, to, subject, body, documentIds: picked, mode: "send_now", key: `${deal.id}:${recipient}:${picked.join(",")}:${subject}`, copyTo });
            return { ok: result.ok, message: result.message || "Could not send those documents." };
          });
        }}>Send to {name}</button>
      </div>
    </section>
  );
}

function Tracking({ deal, step, pending, run }: { deal: DeskDeal; step: number | null; pending: boolean; run: (work: () => Promise<{ ok: boolean; message: string }>) => void }) {
  const current = step ?? 1;
  const next = Math.min(10, current + 1);
  const prev = Math.max(1, current - 1);
  return (
    <section className="tb-stack">
      <TradeTracker step={step} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="tb-btn" disabled={pending || !isTrackerStep(current) || current <= 1} onClick={() => run(async () => {
          const result = await moveTrackerAction(deal.id, prev);
          return { ok: result.ok, message: result.message || "Could not move the tracker." };
        })}>← Back a step</button>
        <button type="button" className="tb-btn dark" disabled={pending || current >= 10} onClick={() => run(async () => {
          const result = await moveTrackerAction(deal.id, step == null ? 1 : next);
          return { ok: result.ok, message: result.message || "Could not move the tracker." };
        })}>{step == null ? "Start at step 1" : `Mark step ${next} done →`}</button>
      </div>
      <article className="tb-card tb-pad">
        <strong>Supplier status requests</strong>
        <p className="tb-muted">Email the supplier. Choose how often.</p>
        <div className="tb-tabs">
          {CADENCE_FREQUENCIES.map((frequency) => (
            <button key={frequency} type="button" className="tb-btn" disabled={pending} onClick={() => run(async () => {
              const saved = await saveCadenceAction({ id: deal.id, audience: "supplier", enabled: true, frequency, subject: "[RFQ] | Status", body: "Please send a status update on [RFQ]." });
              return saved.ok ? { ok: true, message: `Supplier requests are on, ${frequency.toLowerCase()}.` } : { ok: false, message: saved.message || "Could not save that cadence." };
            })}>{frequency}</button>
          ))}
          <button type="button" className="tb-btn" disabled={pending} onClick={() => run(async () => {
            const saved = await saveCadenceAction({ id: deal.id, audience: "supplier", enabled: false, frequency: "Every 2 days", subject: "[RFQ] | Status", body: "Please send a status update on [RFQ]." });
            return saved.ok ? { ok: true, message: "Supplier requests are off." } : { ok: false, message: saved.message || "Could not save that cadence." };
          })}>Turn off</button>
        </div>
      </article>
      <article className="tb-card tb-pad">
        <strong>Buyer updates</strong>
        <p className="tb-muted">Every 2 days, plus an email at every step change. Buyers cannot change this.</p>
        <button type="button" className="tb-btn" disabled={pending} onClick={() => run(async () => {
          const saved = await saveCadenceAction({ id: deal.id, audience: "buyer", enabled: true, frequency: "Every 2 days", subject: "[RFQ] | [PRODUCT] | Update", body: "Update on [RFQ]." });
          if (!saved.ok) return { ok: false, message: saved.message || "Could not save that cadence." };
          return { ok: true, message: "Buyer updates are on, every 2 days." };
        })}>Turn buyer updates on</button>
        <button type="button" className="tb-btn" disabled={pending} onClick={() => run(async () => {
          const sent = await sendCadenceNowAction({ id: deal.id, audience: "buyer" });
          if (!sent.ok) return { ok: false, message: sent.message || "The update was not sent." };
          return { ok: true, message: "Update sent." };
        })}>Send update now</button>
      </article>
      <article className="tb-card tb-pad">
        <h2>Replies</h2>
        {deal.messages.length === 0 ? <p className="tb-muted">No replies yet.</p> : deal.messages.slice(-8).reverse().map((message) => (
          <p key={message.id}><span className="tb-pill">{message.channel}</span> {message.from}: {message.text}</p>
        ))}
      </article>
      <p className="tb-muted">{TRACKER_STEPS[Math.max(0, (step ?? 1) - 1)]}</p>
    </section>
  );
}

function History({ deal, audits }: { deal: DeskDeal; audits: Audit[] }) {
  const download = () => {
    const csv = [["time", "who", "what", "detail"], ...audits.map((row) => [row.at, row.actor ?? "", row.what, row.detail ?? ""])].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${displayRfqCode(deal.requestId)}-execution-audit.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="tb-card tb-pad">
      {audits.length === 0 ? <p className="tb-empty">No execution history yet.</p> : audits.map((row) => <p key={row.id}><strong>{row.what}</strong><br /><span className="tb-muted">{row.actor} · {row.detail}</span></p>)}
      <button type="button" className="tb-btn" onClick={download}>Download audit log</button>
    </section>
  );
}
