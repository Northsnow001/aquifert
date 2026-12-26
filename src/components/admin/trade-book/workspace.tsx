"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Check, Download, Eye, Lock, Mail, Plus, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { addDocumentAction, openStudioAction, prepaymentAction, removeDocumentAction, visibilityAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import { STANDARD_DOCS } from "@/lib/trade-book/catalogue";
import type { DocumentRow } from "@/lib/trade-book/view";
import { clock } from "@/lib/trade-book/cargo";
import type { BookAudit, BookTrade } from "@/lib/trade-book/types";

type Checks = { buyerSigned: boolean; buyerDiVerified: boolean; prepaymentConfirmed: boolean; paymentAmount: string };

export function TradeWorkspace({
  trade,
  stage,
  documents,
  subtitle,
  sell,
  buy,
  audit,
  checks,
}: {
  trade: BookTrade;
  stage: string;
  documents: DocumentRow[];
  subtitle: string;
  sell: string;
  buy: string;
  audit: BookAudit[];
  checks: Checks;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"all" | "buyer" | "supplier">("all");
  const [adding, setAdding] = useState(false);
  const [signing, setSigning] = useState(false);
  const [moving, setMoving] = useState(false);
  const [pending, start] = useTransition();
  const documentsDone = stage === "Documents complete" || trade.stage === "documents_complete";
  const inCargo = trade.stage === "cargo_in_transit" || stage === "Cargo in transit";
  const discharged = trade.stage === "discharge_complete" || trade.stage === "execution_complete" || stage === "Discharge complete";
  const shown = useMemo(() => documents.filter((doc) => tab === "all" || doc.party === tab), [documents, tab]);
  const href = `/admin/desk/execution/${encodeURIComponent(trade.ref)}`;
  const route = [trade.loadPort, trade.dischargePort].filter(Boolean).join(" to ");

  const openStudio = (documentId: string) => start(async () => {
    const result = await openStudioAction(documentId, trade.ref);
    if (!result.ok) toast.error(result.message);
    else router.push(result.href);
  });

  return (
    <div className="tb">
      <div className="tb-pagehead">
        <p className="tb-crumb">Trade execution / <b>{trade.ref}</b></p>
        <div className="tb-actions">
          <button type="button" className="tb-btn" onClick={() => setAdding(true)}>+ Add document</button>
          <Link className="tb-btn" href={`${href}/request?party=buyer`}>Request documents</Link>
          <Link className="tb-btn primary" href={`${href}/send`}>Send documents</Link>
        </div>
      </div>
      {documentsDone ? (
        <div className="tb-banner">
          <div className="tb-banner-copy">
            <span className="tb-banner-icon"><Check size={18} /></span>
            <div>
              <strong>Documents complete: both contracts signed</strong>
              <p>Every document is signed, sent or verified. Move the trade to Cargo in transit to start the supplier and buyer update cadence.</p>
            </div>
          </div>
          <button type="button" className="tb-btn teal" onClick={() => setMoving(true)}>Move to Cargo in transit</button>
        </div>
      ) : inCargo ? (
        <div className="tb-banner blue">
          <div className="tb-banner-copy">
            <span className="tb-banner-icon"><Bell size={18} /></span>
            <div>
              <strong>Cargo in transit</strong>
              <p>Supplier requests and buyer updates follow the milestone cadence. The trade summary is generated when discharge completes.</p>
            </div>
          </div>
          <Link className="tb-btn teal" href={`${href}/cargo`}>Open cargo dashboard</Link>
        </div>
      ) : discharged ? (
        <div className="tb-banner">
          <div className="tb-banner-copy">
            <span className="tb-banner-icon"><Check size={18} /></span>
            <div>
              <strong>Discharge complete</strong>
              <p>The trade summary is ready for the buyer.</p>
            </div>
          </div>
          <Link className="tb-btn teal" href={`${href}/summary`}>Review trade summary</Link>
        </div>
      ) : (
        <div className="tb-banner">
          <div className="tb-banner-copy">
            <span className="tb-banner-icon"><Bell size={18} /></span>
            <div>
              <strong>Firm offer accepted in Trade Negotiation</strong>
              <p>{trade.ref} is now in Trade Execution. Its Trade ID, buyer, supplier and firm offer are locked as the context for every document.</p>
            </div>
          </div>
          <Link className="tb-btn teal" href={`/admin/desk/negotiation/${encodeURIComponent(trade.ref)}`}>View negotiation</Link>
        </div>
      )}
      <div className="tb-grid">
          <section className="tb-card">
            <div className="tb-cardhead">
              <div>
                <div className="tb-title-row">
                  <h1>{trade.ref}</h1>
                  <span className={`tb-stage ${stageTone(stage)}`}>{stage}</span>
                </div>
                <p className="tb-meta">{trade.specification || trade.product} · {trade.quantityMt.toLocaleString("en-GB")} MT · {route}</p>
              </div>
              <span className="tb-pill lock"><Lock size={13} /> Trade context locked</span>
            </div>
            <div className="tb-parties">
              <div className="tb-party">
                <p className="tb-kicker buyer">Buyer</p>
                <strong>{trade.buyer.company}</strong>
                <span className="tb-muted">{[trade.buyer.contact, trade.buyer.role].filter(Boolean).join(", ")}</span>
                <span className="tb-muted">{trade.buyer.email}</span>
              </div>
              <div className="tb-party">
                <p className="tb-kicker supplier">Supplier</p>
                <strong>{trade.supplier.company}</strong>
                <span className="tb-muted">{[trade.supplier.contact, trade.supplier.role].filter(Boolean).join(", ")}</span>
                <span className="tb-muted">{trade.supplier.email}</span>
              </div>
              <div className="tb-party tb-offer">
                <p className="tb-kicker">Firm offer</p>
                <div className="tb-price">Sell {sell}</div>
                <div className="tb-price">Buy {buy}</div>
                <div className="tb-muted">Shipment {trade.shipmentWindow}</div>
              </div>
            </div>
          </section>
        <aside className="tb-side">
          <section className="tb-card">
            <h2>Back-to-back signing</h2>
            <p className="tb-muted" style={{ margin: "6px 0 8px" }}>Before the supplier contract is signed, check the buyer side is secured.</p>
            <div className="tb-checkrow"><span className={`tb-mark ${checks.buyerSigned ? "ok" : "wait"}`}>{checks.buyerSigned ? "✓" : "!"}</span><div><strong>Buyer signed sales contract</strong><div className="tb-muted">{checks.buyerSigned ? "Signed" : "Not started"}</div></div></div>
            <div className="tb-checkrow"><span className={`tb-mark ${checks.buyerDiVerified ? "ok" : "wait"}`}>{checks.buyerDiVerified ? "✓" : "!"}</span><div><strong>Buyer documentary instructions</strong><div className="tb-muted">{checks.buyerDiVerified ? "Verified" : "Not received"}</div></div></div>
            <div className="tb-checkrow"><span className={`tb-mark ${checks.prepaymentConfirmed ? "ok" : "wait"}`}>{checks.prepaymentConfirmed ? "✓" : "!"}</span><div><strong>Buyer prepayment, bank-confirmed</strong><div className="tb-muted">{checks.prepaymentConfirmed ? checks.paymentAmount || "Confirmed" : "Awaiting payment"}</div></div></div>
            {!checks.prepaymentConfirmed ? <button type="button" className="tb-btn" onClick={() => start(async () => { await prepaymentAction(trade.ref, Math.round(trade.offer.sellPrice * trade.quantityMt * 0.3)); router.refresh(); toast.success("Prepayment confirmed."); })}>Confirm prepayment</button> : null}
            <button type="button" className="tb-btn" onClick={() => setSigning(true)}>Send signed contract to supplier</button>
            {discharged ? <Link className="tb-btn teal" href={`${href}/summary`}>Review trade summary</Link> : null}
            {inCargo ? <Link className="tb-btn" href={`${href}/cargo`}>Cargo dashboard</Link> : null}
          </section>
        </aside>
      </div>
      <section className="tb-card tb-docs">
            <div className="tb-cardhead">
              <div>
                <h2>Trade documents</h2>
                <p className="tb-muted">{subtitle}</p>
              </div>
              <div className="tb-seg" role="tablist" aria-label="Document party">
                {(["all", "buyer", "supplier"] as const).map((key) => (
                  <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{key === "all" ? "All" : key === "buyer" ? "Buyer" : "Supplier"}</button>
                ))}
              </div>
            </div>
            {!documents.length ? (
              <div className="tb-blank">
                <div className="tb-blank-icon"><Check size={22} /></div>
                <h3>No documents on this trade yet</h3>
                <p className="tb-muted">Start with one of three actions. Everything you add, request or send is stored against {trade.ref}.</p>
                <div className="tb-empty">
                  <button type="button" className="tb-card tb-choicebtn" onClick={() => setAdding(true)}><span className="tb-choice-icon"><Plus size={18} /></span><h3>Add document</h3><p className="tb-muted">Create a document entry, standard or custom, and upload a file you already have.</p></button>
                  <Link className="tb-card tb-choicebtn" href={`${href}/request?party=buyer`}><span className="tb-choice-icon"><Mail size={18} /></span><h3>Request documents</h3><p className="tb-muted">Email the buyer or supplier with a secure upload link for the documents you need.</p></Link>
                  <Link className="tb-card tb-choicebtn" href={`${href}/send`}><span className="tb-choice-icon"><Send size={18} /></span><h3>Send documents</h3><p className="tb-muted">Pick documents from this trade and send them to the buyer or supplier.</p></Link>
                </div>
              </div>
            ) : (
              <div className="tb-scroll">
                <table className="tb-table">
                  <thead>
                    <tr><th>Document</th><th>Original file</th><th>Aquifert version</th><th>Status</th><th>Next action</th><th>Show to client</th></tr>
                  </thead>
                  <tbody>
                    {shown.map((doc) => (
                      <tr key={doc.id} className={doc.isNew ? "tb-new" : ""}>
                        <td>
                          <Link className="tb-docname" href={`${href}/documents/${doc.id}/view`}>{doc.name}</Link>
                          <div className="tb-docmeta">
                            {doc.isNew ? <span className="tb-badge tb-newflag">NEW</span> : null}
                            <span className={`tb-partyline ${doc.party}`}>{doc.party === "buyer" ? "Buyer" : "Supplier"}</span>
                            {doc.status === "requested" && doc.linkSentTo ? <span>Link sent to {doc.linkSentTo}</span> : null}
                          </div>
                        </td>
                        <td>
                          {doc.original ? (
                            <div className="tb-file">
                              <span className={`tb-badge ${doc.original.badgeClass}`}>{doc.original.label}</span>
                              <div className="tb-filecopy">
                                <strong className="tb-ellipsis" title={doc.original.fileName}>{doc.original.fileName}</strong>
                                <div className="tb-fileactions">
                                  <a className="tb-iconbtn" href={`/admin/desk/execution/file/${doc.original.versionId}`} aria-label={`View ${doc.original.fileName}`}><Eye size={15} /></a>
                                  <a className="tb-iconbtn" href={`/admin/desk/execution/file/${doc.original.versionId}?download=1`} aria-label={`Download ${doc.original.fileName}`}><Download size={15} /></a>
                                </div>
                              </div>
                            </div>
                          ) : <span className="tb-muted">{doc.source === "create_in_aquifert" ? "Created in Aquifert" : "No file yet"}</span>}
                        </td>
                        <td>
                          {doc.aquifert ? (
                            <div className="tb-file">
                              <span className={`tb-badge ${doc.aquifert.badgeClass}`}>{doc.aquifert.label}</span>
                              <div className="tb-filecopy">
                                <strong className="tb-ellipsis" title={doc.aquifert.fileName}>{doc.aquifert.fileName}</strong>
                                <div className="tb-fileactions">
                                  <a className="tb-iconbtn" href={`/admin/desk/execution/file/${doc.aquifert.versionId}`} aria-label={`View ${doc.aquifert.fileName}`}><Eye size={15} /></a>
                                </div>
                              </div>
                            </div>
                          ) : doc.converts ? (
                            doc.original ? <button type="button" className="tb-textlink" disabled={pending} onClick={() => openStudio(doc.id)}>Convert in Studio</button> : <span className="tb-muted">Not converted</span>
                          ) : <span className="tb-muted">{doc.source === "create_in_aquifert" ? "Created in Aquifert" : "Not needed"}</span>}
                        </td>
                        <td><span className={`tb-stage ${docTone(doc.status)}`}>{doc.statusLabel}</span></td>
                        <td>
                          <div className="tb-rowactions">
                            {doc.next === "Compare" ? <Link className="tb-textlink" href={`${href}/documents/${doc.id}`}>Compare</Link>
                              : doc.next === "Convert in Studio" ? <button type="button" className="tb-textlink" onClick={() => openStudio(doc.id)}>Convert in Studio</button>
                              : doc.next === "Request" || doc.next === "Send reminder" ? <Link className="tb-textlink" href={`${href}/request?party=${doc.party}&doc=${doc.id}`}>{doc.next}</Link>
                              : doc.next === "Send" ? <Link className="tb-textlink" href={`${href}/send?party=${doc.audience}`}>{doc.next}</Link>
                              : <Link className="tb-textlink" href={`${href}/documents/${doc.id}/view`}>Open</Link>}
                            <button type="button" className="tb-iconbtn" aria-label={`Remove ${doc.name}`} onClick={() => start(async () => { await removeDocumentAction(doc.id, trade.ref); router.refresh(); })}><Trash2 size={15} /></button>
                          </div>
                        </td>
                        <td>
                          <div className="tb-visibility">
                            <button type="button" className="tb-switch" role="switch" aria-checked={doc.visible} aria-label={`Show ${doc.name} to client`} onClick={() => start(async () => {
                              const result = await visibilityAction(doc.id, !doc.visible, trade.ref);
                              if (!result.ok) toast.error(result.message);
                              else {
                                toast.success(result.message);
                                router.refresh();
                              }
                            })}><span /></button>
                            <div className="tb-visnote">{doc.visible ? `Shown on ${doc.audience}'s page` : `Hidden from ${doc.audience}'s page`}</div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </section>
      <section className="tb-card" style={{ marginTop: 16 }}>
        <div className="tb-cardhead"><h2>Activity</h2><Link className="tb-textlink" href={`${href}/audit`}>Full audit trail</Link></div>
        <div className="tb-activity tb-activity-wide">
          {audit.slice(0, 5).map((row) => (
            <article key={row.id}>
              <i />
              <div><strong>{row.action}</strong> {row.detail}<time>{clock(row.at)}</time></div>
            </article>
          ))}
        </div>
      </section>
      {adding ? <AddDocument trade={trade} onClose={() => setAdding(false)} /> : null}
      {signing ? <SigningModal refCode={trade.ref} checks={checks} onClose={() => setSigning(false)} /> : null}
      {moving ? <MoveModal trade={trade} onClose={() => setMoving(false)} /> : null}
    </div>
  );
}

function stageTone(stage: string) {
  if (stage === "Awaiting documents" || stage === "New trade") return "warn";
  if (stage === "Ready to send" || stage === "Files received" || stage === "Converting documents") return "ready";
  if (stage === "Back-to-back signing" || stage === "Documents complete" || stage === "Discharge complete") return "sign";
  return "";
}

function docTone(status: string) {
  if (["verified", "converted", "ready_to_send", "sent", "signed", "signed_by_buyer"].includes(status)) return "ok";
  if (status === "requested" || status === "awaiting_signature") return "wait";
  if (status === "received" || status === "ready_to_sign") return "warn";
  if (status === "discrepancy") return "bad";
  return "";
}

function AddDocument({ trade, onClose }: { trade: BookTrade; onClose: () => void }) {
  const router = useRouter();
  const [type, setType] = useState("sales_contract");
  const [name, setName] = useState("");
  const [party, setParty] = useState<"buyer" | "supplier">("buyer");
  const [source, setSource] = useState<"request" | "upload">("request");
  const [pending, start] = useTransition();
  const standard = STANDARD_DOCS.find((item) => item.type === type);
  const who = party === "buyer" ? trade.buyer : trade.supplier;
  return (
    <div className="tb-modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
      <form className="tb-dialog" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set("ref", trade.ref);
        form.set("type", type);
        form.set("name", name);
        form.set("counterparty", party);
        form.set("source", source);
        start(async () => {
          const result = await addDocumentAction(form);
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          onClose();
          if (result.source === "request") router.push(`/admin/desk/execution/${encodeURIComponent(trade.ref)}/request?party=${result.party}&doc=${result.id}`);
          else router.refresh();
        });
      }}>
        <div className="tb-dialoghead">
          <div>
            <p className="tb-muted">Create a document entry</p>
            <h2 id="add-title">Add a document to {trade.ref}</h2>
          </div>
          <button type="button" className="tb-iconbtn" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </div>
        <label className="tb-field">Document type
          <select value={type} onChange={(event) => {
            setType(event.target.value);
            const next = STANDARD_DOCS.find((item) => item.type === event.target.value);
            if (next) setParty(next.party);
          }}>
            {STANDARD_DOCS.map((item) => <option key={item.type} value={item.type}>{item.name}</option>)}
            <option value="custom">Custom…</option>
          </select>
        </label>
        {type === "custom" ? <label className="tb-field">Custom document name<input value={name} onChange={(event) => setName(event.target.value)} required /></label> : null}
        <p className="tb-field" style={{ marginBottom: 0 }}>Counterparty</p>
        <div className="tb-pick">
          <button type="button" className="tb-pickcard" aria-current={party === "buyer" ? "page" : undefined} onClick={() => setParty("buyer")}>
            <strong>Buyer</strong>
            <span>{trade.buyer.company} · {trade.buyer.contact}</span>
          </button>
          <button type="button" className="tb-pickcard" aria-current={party === "supplier" ? "page" : undefined} onClick={() => setParty("supplier")}>
            <strong>Supplier</strong>
            <span>{trade.supplier.company} · {trade.supplier.contact}</span>
          </button>
        </div>
        <p className="tb-field" style={{ marginBottom: 0 }}>Where will the file come from?</p>
        <div className="tb-source">
          <button type="button" aria-pressed={source === "request"} onClick={() => setSource("request")}>
            <strong>Request from counterparty</strong>
            <span className="tb-muted">Email {who.contact || "the counterparty"} with a secure upload link. Status becomes Requested.</span>
          </button>
          <button type="button" aria-pressed={source === "upload"} onClick={() => setSource("upload")}>
            <strong>Upload directly</strong>
            <span className="tb-muted">You already have the file, for example a proforma invoice or a file received by email.</span>
          </button>
        </div>
        {source === "upload" ? <label className="tb-field">File<input type="file" name="file" required accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png" /></label> : null}
        <p className="tb-muted" style={{ marginTop: 12 }}>{standard?.name || name || "This document"} will be added on {trade.ref} for the {party}{source === "request" ? ", with status Requested" : ""}.</p>
        <div className="tb-actions">
          <button type="button" className="tb-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="tb-btn primary" disabled={pending}>{source === "request" ? "Continue to request email" : "Add document"}</button>
        </div>
      </form>
    </div>
  );
}

function MoveModal({ trade, onClose }: { trade: BookTrade; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="tb-modal" role="dialog" aria-modal="true" aria-labelledby="move-title">
      <div className="tb-dialog">
        <p className="tb-muted">Trade execution · {trade.ref}</p>
        <h2 id="move-title">Move this trade to Cargo in transit?</h2>
        <p>All documents are in place. Both contracts are signed and every buyer and supplier document is verified. The trade now follows the cargo from bagging to discharge at {trade.dischargePort}.</p>
        <ol>
          <li>The trade’s stage changes to Cargo in transit. Documents stay where they are and can still be added or sent.</li>
          <li>You set up the update cadence: questions to the supplier and updates to the buyer, milestone by milestone.</li>
          <li>Live vessel tracking starts once the vessel is named, and milestones tick off as it reaches them.</li>
          <li>The move is recorded in the audit trail. The trade summary is generated when discharge is complete.</li>
        </ol>
        <p><strong>Vessel</strong> {trade.vesselName || "To be nominated"}</p>
        <p><strong>Route</strong> {trade.loadPort} to {trade.dischargePort}</p>
        <p><strong>Loading window</strong> {trade.loadingWindowStart && trade.loadingWindowEnd ? `${trade.loadingWindowStart} to ${trade.loadingWindowEnd}` : trade.shipmentWindow}</p>
        <div className="tb-actions">
          <button type="button" className="tb-btn" onClick={onClose}>Not yet</button>
          <button type="button" className="tb-btn primary" disabled={pending} onClick={() => start(async () => {
            const { startCargoAction } = await import("@/app/admin/(console)/desk/execution/cargo-actions");
            const result = await startCargoAction(trade.ref);
            if (!result.ok) {
              toast.error(result.message);
              return;
            }
            router.push(`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/setup`);
          })}>Move and set up the cadence</button>
        </div>
      </div>
    </div>
  );
}

function SigningModal({ refCode, checks, onClose }: { refCode: string; checks: Checks; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const allMet = checks.buyerSigned && checks.buyerDiVerified && checks.prepaymentConfirmed;
  return (
    <div className="tb-modal" role="dialog" aria-modal="true" aria-labelledby="sign-title">
      <div className="tb-dialog">
        <h2 id="sign-title">Send signed contract to the supplier?</h2>
        <div className="tb-checkrow"><span className={`tb-mark ${checks.buyerSigned ? "ok" : "wait"}`}>{checks.buyerSigned ? "✓" : "!"}</span><div><strong>Buyer signed sales contract</strong></div></div>
        <div className="tb-checkrow"><span className={`tb-mark ${checks.buyerDiVerified ? "ok" : "wait"}`}>{checks.buyerDiVerified ? "✓" : "!"}</span><div><strong>Buyer documentary instructions verified</strong></div></div>
        <div className="tb-checkrow"><span className={`tb-mark ${checks.prepaymentConfirmed ? "ok" : "wait"}`}>{checks.prepaymentConfirmed ? "✓" : "!"}</span><div><strong>Buyer prepayment confirmed</strong><div className="tb-muted">{checks.paymentAmount}</div></div></div>
        {!allMet ? <label className="tb-field">Reason for sending now<input value={reason} onChange={(event) => setReason(event.target.value)} required /></label> : null}
        <div className="tb-actions">
          <button type="button" className="tb-btn" onClick={onClose}>Not yet</button>
          <button type="button" className="tb-btn teal" disabled={pending || (!allMet && !reason.trim())} onClick={() => start(async () => {
            const { signingCheckAction } = await import("@/app/admin/(console)/desk/execution/book-actions");
            const result = await signingCheckAction(refCode, reason);
            if (!result.ok) {
              toast.error(result.message);
              return;
            }
            router.push(`/admin/desk/execution/${encodeURIComponent(refCode)}/sign-supplier`);
          })}>{allMet ? "Continue: upload signed contract" : "Continue anyway"}</button>
        </div>
      </div>
    </div>
  );
}
