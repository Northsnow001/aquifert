"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { openStudioAction, sendDocumentsAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import { rawCrossSend } from "@/lib/trade-book/rules";
import { sendTemplate } from "@/lib/trade-book/templates";
import { fileCell } from "@/lib/trade-book/view";
import type { BookDocument, BookTrade, BookVersion, Party } from "@/lib/trade-book/types";
import { useRouter } from "next/navigation";

export function SendComposer({ trade, documents, versions, party }: { trade: BookTrade; documents: BookDocument[]; versions: BookVersion[]; party: Party }) {
  const router = useRouter();
  const defaults = useMemo(() => {
    const wanted = party === "buyer" ? ["sales_contract", "proforma_invoice", "coa"] : ["purchase_contract", "purchase_order"];
    return documents.filter((doc) => wanted.includes(doc.type)).map((doc) => doc.currentAquifertVersionId || doc.currentOriginalVersionId).filter(Boolean);
  }, [documents, party]);
  const [picked, setPicked] = useState<string[]>(defaults);
  const [signed, setSigned] = useState(party === "buyer");
  const [buttonText, setButtonText] = useState(party === "buyer" ? "Upload signed copy" : "Upload signed contract");
  const template = sendTemplate(trade, party, signed, buttonText);
  const [to, setTo] = useState(template.to);
  const [cc, setCc] = useState(template.cc);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [edited, setEdited] = useState(false);
  const [ack, setAck] = useState(false);
  const [done, setDone] = useState("");
  const [pending, start] = useTransition();
  const chosen = versions.filter((version) => picked.includes(version.id));
  const raw = chosen.filter((version) => rawCrossSend(version, party));
  const who = party === "buyer" ? trade.buyer : trade.supplier;

  if (done) {
    return (
      <div className="tb">
        <section className="tb-card">
          <p className="tb-crumb">Trade execution / {trade.ref} / <b>Sent</b></p>
          <h1 style={{ marginTop: 8 }}>Sent to {who.contact}</h1>
          <p className="tb-lead">{signed ? "A signed-copy link was included." : "The documents were sent."} {done}</p>
          <div className="tb-actions" style={{ marginTop: 16 }}>
            <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/audit`}>See the audit trail</Link>
            <Link className="tb-btn teal" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Back to trade workspace</Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="tb">
      <div className="tb-pagehead">
        <div>
          <p className="tb-crumb">Trade execution / {trade.ref} / <b>Send documents</b></p>
          <h1 style={{ marginTop: 8 }}>Pick attachments and send</h1>
          <p className="tb-lead">Choose files from this trade and send them to the {party}. Raw files stay flagged until you confirm.</p>
        </div>
      </div>
      <div className="tb-compose">
        <div className="tb-stack">
          <section className="tb-card">
            <h2>Recipient</h2>
            <div className="tb-pick">
              <Link className="tb-pickcard" aria-current={party === "buyer" ? "page" : undefined} href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/send?party=buyer`}>
                <strong>Buyer</strong>
                <span>{trade.buyer.company}</span>
                <span>{trade.buyer.contact}</span>
              </Link>
              <Link className="tb-pickcard" aria-current={party === "supplier" ? "page" : undefined} href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/send?party=supplier`}>
                <strong>Supplier</strong>
                <span>{trade.supplier.company}</span>
                <span>{trade.supplier.contact}</span>
              </Link>
            </div>
          </section>
          <section className="tb-card">
            <h2>Attachments from this trade</h2>
            <p className="tb-muted" style={{ marginTop: 4 }}>Pick any mix of converted, uploaded and template files.</p>
            {versions.map((version) => {
              const doc = documents.find((item) => item.id === version.documentId);
              const cell = fileCell(version);
              return (
                <label key={version.id} className="tb-pickrow">
                  <input type="checkbox" checked={picked.includes(version.id)} onChange={(event) => setPicked((current) => event.target.checked ? [...current, version.id] : current.filter((id) => id !== version.id))} />
                  <span>
                    <strong>{doc?.name || version.fileName}</strong>
                    <span className="tb-muted" style={{ display: "block" }}>v{version.versionNo} · {version.fileName}</span>
                  </span>
                  <span className={`tb-badge ${cell?.badgeClass}`}>{cell?.badge}</span>
                </label>
              );
            })}
            {!versions.length ? <p className="tb-muted" style={{ marginTop: 8 }}>There are no files on this trade yet.</p> : null}
          </section>
          <section className="tb-card">
            <label className="tb-check" style={{ marginTop: 0 }}><input type="checkbox" checked={signed} onChange={(event) => setSigned(event.target.checked)} /> <span><strong>Ask them to return a signed copy</strong><span className="tb-muted" style={{ display: "block" }}>Adds a secure upload link. The signed file lands on the same document item as a new version.</span></span></label>
          </section>
        </div>
        <section className="tb-card">
          <div className="tb-cardhead"><h2>Email</h2>{edited ? <span className="tb-pill">Edited</span> : <span className="tb-muted">Prefilled from the trade. Every field is editable.</span>}</div>
          <div className="tb-mail">
            <label className="tb-mailrow"><span>To</span><input value={to} onChange={(event) => { setTo(event.target.value); setEdited(true); }} /></label>
            <label className="tb-mailrow"><span>Cc</span><input value={cc} onChange={(event) => { setCc(event.target.value); setEdited(true); }} /></label>
            <label className="tb-mailrow"><span>Subject</span><input value={subject} onChange={(event) => { setSubject(event.target.value); setEdited(true); }} /></label>
            <label className="tb-mailrow stack"><span>Message</span><textarea rows={10} value={body} onChange={(event) => { setBody(event.target.value); setEdited(true); }} /></label>
          </div>
          {edited ? <button type="button" className="tb-btn" style={{ marginTop: 12 }} onClick={() => { const next = sendTemplate(trade, party, signed, buttonText); setTo(next.to); setCc(next.cc); setSubject(next.subject); setBody(next.body); setEdited(false); }}>Reset to template</button> : null}
          {signed ? (
            <div className="tb-uploadnote">
              <strong>Button in the email, optional for the recipient</strong>
              <label className="tb-field">Button text<input value={buttonText} onChange={(event) => setButtonText(event.target.value)} /></label>
              <p className="tb-muted" style={{ marginTop: 8 }}>The email shows “{buttonText}”. The link expires in 14 days.</p>
            </div>
          ) : null}
          {raw.length ? (
            <div className="tb-banner" style={{ margin: "14px 0 0", background: "#fff6e8", color: "#7a5300", borderColor: "#f0dfb8" }}>
              <div>
                <strong>This file is not an Aquifert-converted version.</strong>
                <p>Are you sure you want to send it to the {party}?</p>
                {raw.map((version) => <p key={version.id}>{version.fileName}</p>)}
                <div className="tb-actions" style={{ marginTop: 8 }}>
                  <button type="button" className="tb-btn" onClick={() => setPicked((current) => current.filter((id) => !raw.some((version) => version.id === id)))}>Remove it</button>
                  <button type="button" className="tb-btn" onClick={() => start(async () => {
                    const result = await openStudioAction(raw[0].documentId, trade.ref);
                    if (!result.ok) toast.error(result.message);
                    else router.push(result.href);
                  })}>Convert it first</button>
                </div>
                <label className="tb-check"><input type="checkbox" checked={ack} onChange={(event) => setAck(event.target.checked)} /> Yes, send the raw file</label>
              </div>
            </div>
          ) : null}
          <div className="tb-confirm" style={{ marginTop: 16 }}>
            <p>{picked.length} attachment{picked.length === 1 ? "" : "s"}{signed ? " · signed-copy link included" : ""}</p>
            <div className="tb-actions">
              <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Cancel</Link>
              <button type="button" className="tb-btn primary" disabled={pending || !picked.length || (raw.length > 0 && !ack)} onClick={() => start(async () => {
                const result = await sendDocumentsAction({ ref: trade.ref, party, versionIds: picked, to, cc, subject, body, signedCopy: signed, buttonText, rawAcknowledged: ack });
                if (!result.ok) toast.error(result.message);
                else setDone(result.preview ? `Upload link: ${result.preview}` : "");
              })}>Send</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
