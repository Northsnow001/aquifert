"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

  const openStudio = (documentId: string) => start(async () => {
    const result = await openStudioAction(documentId, trade.ref);
    if (!result.ok) toast.error(result.message);
    else router.push(result.href);
  });

  return (
    <div className="tb">
      <div className="tb-top">
        <p className="tb-crumb">Trade execution / {trade.ref}</p>
        <div className="tb-actions">
          <button type="button" className="tb-btn" onClick={() => setAdding(true)}>+ Add document</button>
          <Link className="tb-btn" href={`${href}/request?party=buyer`}>Request documents</Link>
          <Link className="tb-btn primary" href={`${href}/send`}>Send documents</Link>
        </div>
      </div>
      {documentsDone ? (
        <div className="tb-banner">
          <div>
            <strong>Documents complete: both contracts signed</strong>
            <div>Every document is signed, sent or verified. Move the trade to Cargo in transit to start the supplier and buyer update cadence.</div>
          </div>
          <button type="button" className="tb-btn teal" onClick={() => setMoving(true)}>Move to Cargo in transit</button>
        </div>
      ) : inCargo ? (
        <div className="tb-banner blue">
          <div>
            <strong>Cargo in transit</strong>
            <div>Supplier requests and buyer updates follow the milestone cadence. The trade summary is generated when discharge completes.</div>
          </div>
          <Link className="tb-btn teal" href={`${href}/cargo`}>Open cargo dashboard</Link>
        </div>
      ) : discharged ? (
        <div className="tb-banner">
          <div>
            <strong>Discharge complete</strong>
            <div>The trade summary is ready for the buyer.</div>
          </div>
          <Link className="tb-btn teal" href={`${href}/summary`}>Review trade summary</Link>
        </div>
      ) : (
        <div className="tb-banner">
          <div>
            <strong>Firm offer accepted in Trade Negotiation</strong>
            <div>{trade.ref} is now in Trade Execution. Its Trade ID, buyer, supplier and firm offer are locked as the context for every document.</div>
          </div>
          <Link className="tb-btn teal" href={`/admin/desk/negotiation/${encodeURIComponent(trade.ref)}`}>View negotiation</Link>
        </div>
      )}
      <div className="tb-grid">
        <div>
          <section className="tb-card">
            <div className="tb-top">
              <div>
                <h1 style={{ margin: 0 }}>{trade.ref} <span className="tb-pill">{stage}</span></h1>
                <p className="tb-muted">{trade.specification || trade.product} · {trade.quantityMt.toLocaleString("en-GB")} MT · {trade.loadPort} to {trade.dischargePort}</p>
              </div>
              <span className="tb-pill lock">Trade context locked</span>
            </div>
            <div className="tb-parties">
              <div>
                <p className="tb-kicker">BUYER</p>
                <strong>{trade.buyer.company}</strong>
                <div className="tb-muted">{trade.buyer.contact}, {trade.buyer.role}</div>
                <div className="tb-muted">{trade.buyer.email}</div>
              </div>
              <div>
                <p className="tb-kicker">SUPPLIER</p>
                <strong>{trade.supplier.company}</strong>
                <div className="tb-muted">{trade.supplier.contact}, {trade.supplier.role}</div>
                <div className="tb-muted">{trade.supplier.email}</div>
              </div>
              <div>
                <p className="tb-kicker">FIRM OFFER</p>
                <div>Sell {sell}</div>
                <div>Buy {buy}</div>
                <div>Shipment {trade.shipmentWindow}</div>
              </div>
            </div>
          </section>
          <section className="tb-card" style={{ marginTop: 16 }}>
            <div className="tb-top">
              <div>
                <h2 style={{ margin: 0 }}>Trade documents</h2>
                <p className="tb-muted">{subtitle}</p>
              </div>
              <div className="tb-tabs">
                {(["all", "buyer", "supplier"] as const).map((key) => (
                  <button key={key} type="button" className="tb-btn" aria-pressed={tab === key} onClick={() => setTab(key)}>{key === "all" ? "All" : key === "buyer" ? "Buyer" : "Supplier"}</button>
                ))}
              </div>
            </div>
            {!documents.length ? (
              <div>
                <h3>No documents on this trade yet</h3>
                <p className="tb-muted">Start with one of three actions. Everything you add, request or send is stored against {trade.ref}.</p>
                <div className="tb-empty">
                  <button type="button" className="tb-card" onClick={() => setAdding(true)}><strong>Add document</strong><p className="tb-muted">Create a document entry, standard or custom, and upload a file you already have.</p></button>
                  <Link className="tb-card" href={`${href}/request?party=buyer`}><strong>Request documents</strong><p className="tb-muted">Email the buyer or supplier with a secure upload link for the documents you need.</p></Link>
                  <Link className="tb-card" href={`${href}/send`}><strong>Send documents</strong><p className="tb-muted">Pick documents from this trade and send them to the buyer or supplier.</p></Link>
                </div>
              </div>
            ) : (
              <table className="tb-table">
                <colgroup>
                  <col style={{ width: "22%" }} /><col style={{ width: "22%" }} /><col style={{ width: "20%" }} /><col style={{ width: "12%" }} /><col style={{ width: "14%" }} /><col style={{ width: "10%" }} />
                </colgroup>
                <thead>
                  <tr><th>Document</th><th>Original file</th><th>Aquifert version</th><th>Status</th><th>Next action</th><th>Show to client</th></tr>
                </thead>
                <tbody>
                  {shown.map((doc) => (
                    <tr key={doc.id} className={doc.isNew ? "tb-new" : ""}>
                      <td>
                        <Link href={`${href}/documents/${doc.id}/view`}>{doc.name}</Link>
                        {doc.isNew ? <span className="tb-pill">NEW</span> : null}
                        <div className="tb-muted">{doc.party === "buyer" ? "Buyer" : "Supplier"}{doc.status === "requested" && doc.linkSentTo ? ` · Link sent to ${doc.linkSentTo}` : ""}</div>
                      </td>
                      <td>
                        {doc.original ? (
                          <>
                            <span className={`tb-badge ${doc.original.badgeClass}`}>{doc.original.badge}</span>
                            <div className="tb-ellipsis">{doc.original.label} {doc.original.fileName}</div>
                            <a href={`/admin/desk/execution/file/${doc.original.versionId}`}>View</a>{" · "}
                            <a href={`/admin/desk/execution/file/${doc.original.versionId}?download=1`}>Download</a>
                          </>
                        ) : <span className="tb-muted">No file yet</span>}
                      </td>
                      <td>
                        {doc.aquifert ? (
                          <>
                            <span className={`tb-badge ${doc.aquifert.badgeClass}`}>{doc.aquifert.badge}</span>
                            <div className="tb-ellipsis">{doc.aquifert.label} {doc.aquifert.fileName}</div>
                            <a href={`/admin/desk/execution/file/${doc.aquifert.versionId}`}>View</a>
                          </>
                        ) : doc.converts ? (
                          <button type="button" className="tb-btn" disabled={!doc.original || pending} onClick={() => openStudio(doc.id)}>{doc.original ? "Convert in Studio" : "Not converted"}</button>
                        ) : <span className="tb-muted">{doc.source === "create_in_aquifert" ? "Created in Aquifert" : "Not needed"}</span>}
                      </td>
                      <td><span className="tb-pill">{doc.statusLabel}</span></td>
                      <td>
                        {doc.next === "Compare" ? <Link className="tb-btn" href={`${href}/documents/${doc.id}`}>Compare</Link>
                          : doc.next === "Convert in Studio" ? <button type="button" className="tb-btn" onClick={() => openStudio(doc.id)}>Convert in Studio</button>
                          : doc.next === "Request" || doc.next === "Send reminder" ? <Link className="tb-btn" href={`${href}/request?party=${doc.party}&doc=${doc.id}`}>{doc.next}</Link>
                          : doc.next === "Send" ? <Link className="tb-btn" href={`${href}/send?party=${doc.audience}`}>{doc.next}</Link>
                          : <Link className="tb-btn" href={`${href}/documents/${doc.id}/view`}>Open</Link>}
                        <button type="button" className="tb-btn" aria-label={`Remove ${doc.name}`} onClick={() => start(async () => { await removeDocumentAction(doc.id, trade.ref); router.refresh(); })}>Remove</button>
                      </td>
                      <td>
                        <button type="button" className="tb-switch" role="switch" aria-checked={doc.visible} aria-label={`Show ${doc.name} to client`} onClick={() => start(async () => {
                          const result = await visibilityAction(doc.id, !doc.visible, trade.ref);
                          if (!result.ok) toast.error(result.message);
                          else {
                            toast.success(result.message);
                            router.refresh();
                          }
                        })}><span /></button>
                        <div className="tb-muted">{doc.visibilityNote}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <aside className="tb-side">
          <section className="tb-card">
            <h2 style={{ marginTop: 0 }}>Back-to-back signing</h2>
            <p className="tb-muted">Before the supplier contract is signed, check the buyer side is secured.</p>
            <p>{checks.buyerSigned ? "✓" : "•"} Buyer signed sales contract</p>
            <p>{checks.buyerDiVerified ? "✓" : "•"} Buyer documentary instructions</p>
            <p>{checks.prepaymentConfirmed ? "✓" : "•"} Buyer prepayment, bank-confirmed {checks.paymentAmount}</p>
            {!checks.prepaymentConfirmed ? <button type="button" className="tb-btn" onClick={() => start(async () => { await prepaymentAction(trade.ref, Math.round(trade.offer.sellPrice * trade.quantityMt * 0.3)); router.refresh(); toast.success("Prepayment confirmed."); })}>Confirm prepayment</button> : null}
            <button type="button" className="tb-btn" onClick={() => setSigning(true)}>Send signed contract to supplier</button>
            {discharged ? <Link className="tb-btn teal" href={`${href}/summary`}>Review trade summary</Link> : null}
            {inCargo ? <Link className="tb-btn" href={`${href}/cargo`}>Cargo dashboard</Link> : null}
          </section>
          <section className="tb-card">
            <div className="tb-top"><h2 style={{ margin: 0 }}>Activity</h2><Link href={`${href}/audit`}>Full audit trail</Link></div>
            {audit.slice(0, 5).map((row) => <p key={row.id}><strong>{row.action}</strong> {row.detail}<span className="tb-muted" style={{ display: "block" }}>{clock(row.at)}</span></p>)}
          </section>
        </aside>
      </div>
      {adding ? <AddDocument refCode={trade.ref} onClose={() => setAdding(false)} /> : null}
      {signing ? <SigningModal refCode={trade.ref} checks={checks} onClose={() => setSigning(false)} /> : null}
      {moving ? <MoveModal trade={trade} onClose={() => setMoving(false)} /> : null}
    </div>
  );
}

function AddDocument({ refCode, onClose }: { refCode: string; onClose: () => void }) {
  const router = useRouter();
  const [type, setType] = useState("sales_contract");
  const [name, setName] = useState("");
  const [party, setParty] = useState<"buyer" | "supplier">("buyer");
  const [source, setSource] = useState<"request" | "upload">("request");
  const [pending, start] = useTransition();
  const standard = STANDARD_DOCS.find((item) => item.type === type);
  return (
    <div className="tb-modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
      <form className="tb-dialog" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set("ref", refCode);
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
          if (result.source === "request") router.push(`/admin/desk/execution/${encodeURIComponent(refCode)}/request?party=${result.party}&doc=${result.id}`);
          else router.refresh();
        });
      }}>
        <h2 id="add-title">Add a document</h2>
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
        {type === "custom" ? <label className="tb-field">Name<input value={name} onChange={(event) => setName(event.target.value)} required /></label> : null}
        <div className="tb-choice" style={{ marginTop: 12 }}>
          <button type="button" className="tb-btn tb-radio" aria-pressed={party === "buyer"} onClick={() => setParty("buyer")}>Buyer</button>
          <button type="button" className="tb-btn tb-radio" aria-pressed={party === "supplier"} onClick={() => setParty("supplier")}>Supplier</button>
        </div>
        <div className="tb-choice" style={{ marginTop: 12 }}>
          <button type="button" className="tb-btn tb-radio" aria-pressed={source === "request"} onClick={() => setSource("request")}>Request from counterparty</button>
          <button type="button" className="tb-btn tb-radio" aria-pressed={source === "upload"} onClick={() => setSource("upload")}>Upload directly</button>
        </div>
        {source === "upload" ? <label className="tb-field">File<input type="file" name="file" required accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png" /></label> : null}
        <p className="tb-muted">{standard?.name || name || "This document"} will be added for the {party}. {source === "request" ? "Next you will compose the request email." : "The file is stored on this trade."}</p>
        <div className="tb-actions">
          <button type="button" className="tb-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="tb-btn teal" disabled={pending}>Continue</button>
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
        <p>{checks.buyerSigned ? "✓" : "•"} Buyer signed sales contract</p>
        <p>{checks.buyerDiVerified ? "✓" : "•"} Buyer documentary instructions verified</p>
        <p>{checks.prepaymentConfirmed ? "✓" : "•"} Buyer prepayment confirmed {checks.paymentAmount}</p>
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
