"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addDocumentAction, sendRequestAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import { requestTemplate } from "@/lib/trade-book/templates";
import type { BookDocument, BookTrade, Party } from "@/lib/trade-book/types";

const DEFAULTS: Record<Party, string[]> = {
  buyer: ["sales_contract", "proforma_invoice", "documentary_instructions"],
  supplier: ["purchase_contract", "coa", "bag_label"],
};

export function RequestComposer({ trade, party, documents, preselect }: { trade: BookTrade; party: Party; documents: BookDocument[]; preselect: string }) {
  const router = useRouter();
  const sideDocs = documents.filter((doc) => doc.counterparty === party);
  const [picked, setPicked] = useState<string[]>(() => {
    if (preselect) return [preselect];
    return sideDocs.filter((doc) => DEFAULTS[party].includes(doc.type)).map((doc) => doc.id);
  });
  const selected = sideDocs.filter((doc) => picked.includes(doc.id));
  const template = useMemo(() => requestTemplate(trade, party, selected, true), [trade, party, selected]);
  const [to, setTo] = useState(template.to);
  const [cc, setCc] = useState(template.cc);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [include, setInclude] = useState(true);
  const [edited, setEdited] = useState(false);
  const [custom, setCustom] = useState("");
  const [sent, setSent] = useState<{ preview: string; names: string[] } | null>(null);
  const [pending, start] = useTransition();
  const who = party === "buyer" ? trade.buyer : trade.supplier;

  const reset = () => {
    const next = requestTemplate(trade, party, selected, include);
    setTo(next.to);
    setCc(next.cc);
    setSubject(next.subject);
    setBody(next.body);
    setEdited(false);
  };

  if (sent) {
    return (
      <div className="tb">
        <section className="tb-card">
          <p className="tb-crumb">Trade execution / {trade.ref} / <b>Request sent</b></p>
          <h1 style={{ marginTop: 8 }}>Request sent to {who.contact}</h1>
          <p className="tb-lead">These documents are now Requested.</p>
          <ul style={{ margin: "12px 0 0", paddingLeft: 18 }}>{sent.names.map((name) => <li key={name}>{name}</li>)}</ul>
          {sent.preview ? <p style={{ marginTop: 12 }}><a className="tb-textlink" href={sent.preview}>Preview their upload page</a></p> : null}
          <div className="tb-actions" style={{ marginTop: 16 }}>
            {party === "buyer" ? <Link className="tb-btn teal" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/request?party=supplier`}>Next: request from the supplier</Link> : null}
            <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Back to trade workspace</Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="tb">
      <div className="tb-pagehead">
        <div>
          <p className="tb-crumb">Trade execution / {trade.ref} / <b>Request documents</b></p>
          <h1 style={{ marginTop: 8 }}>Compose the {party} request</h1>
          <p className="tb-lead">The email is prefilled from this trade. Every field stays editable before it is sent.</p>
        </div>
      </div>
      <div className="tb-compose">
        <div className="tb-stack">
          <section className="tb-card">
            <h2>Recipient</h2>
            <div className="tb-pick">
              <Link className="tb-pickcard" aria-current={party === "buyer" ? "page" : undefined} href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/request?party=buyer`}>
                <strong>Buyer</strong>
                <span>{trade.buyer.company}</span>
                <span>{trade.buyer.contact}</span>
              </Link>
              <Link className="tb-pickcard" aria-current={party === "supplier" ? "page" : undefined} href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/request?party=supplier`}>
                <strong>Supplier</strong>
                <span>{trade.supplier.company}</span>
                <span>{trade.supplier.contact}</span>
              </Link>
            </div>
          </section>
          <section className="tb-card">
            <h2>Documents to request</h2>
            <p className="tb-muted" style={{ marginTop: 4 }}>Bundle several in one email. Each becomes its own document item.</p>
            {sideDocs.map((doc) => (
              <label key={doc.id} className="tb-pickrow">
                <input type="checkbox" checked={picked.includes(doc.id)} onChange={(event) => {
                  setPicked((current) => event.target.checked ? [...current, doc.id] : current.filter((id) => id !== doc.id));
                  if (edited) toast.message("The document list changed. The message may be out of date.");
                }} />
                <strong>{doc.name}</strong>
                <span className="tb-muted">{doc.status === "requested" ? "already requested" : doc.type === "custom" ? "custom" : "on trade"}</span>
              </label>
            ))}
            {!sideDocs.length ? <p className="tb-muted" style={{ marginTop: 8 }}>No documents are on this side yet. Add one below.</p> : null}
            <div className="tb-addrow">
              <input className="tb-search" aria-label="Custom document name" value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Add a custom document" />
              <button type="button" className="tb-btn" disabled={!custom.trim() || pending} onClick={() => start(async () => {
                const form = new FormData();
                form.set("ref", trade.ref);
                form.set("type", "custom");
                form.set("name", custom.trim());
                form.set("counterparty", party);
                form.set("source", "request");
                const result = await addDocumentAction(form);
                if (!result.ok) toast.error(result.message);
                else {
                  setCustom("");
                  router.refresh();
                }
              })}>Add</button>
            </div>
          </section>
          <section className="tb-card">
            <label className="tb-check" style={{ marginTop: 0 }}><input type="checkbox" checked={include} onChange={(event) => { setInclude(event.target.checked); setEdited(true); }} /> <span><strong>Include secure upload link</strong><span className="tb-muted" style={{ display: "block" }}>Signed link, tied to this trade and these documents. It expires in 14 days.</span></span></label>
          </section>
        </div>
        <section className="tb-card">
          <div className="tb-cardhead"><h2>Email</h2>{edited ? <span className="tb-pill">Edited</span> : <span className="tb-muted">Prefilled from the trade. Every field is editable.</span>}</div>
          <div className="tb-mail">
            <label className="tb-mailrow"><span>To</span><input value={to} onChange={(event) => { setTo(event.target.value); setEdited(true); }} /></label>
            <label className="tb-mailrow"><span>Cc</span><input value={cc} onChange={(event) => { setCc(event.target.value); setEdited(true); }} /></label>
            <label className="tb-mailrow"><span>Subject</span><input value={subject} onChange={(event) => { setSubject(event.target.value); setEdited(true); }} /></label>
            <label className="tb-mailrow stack"><span>Message</span><textarea rows={12} value={body} onChange={(event) => { setBody(event.target.value); setEdited(true); }} /></label>
          </div>
          {edited ? <button type="button" className="tb-btn" style={{ marginTop: 12 }} onClick={reset}>Reset to template</button> : null}
          {include ? <div className="tb-uploadnote"><strong>Upload documents for {trade.ref}</strong><div>The button is included in the email. The link expires in 14 days.</div></div> : null}
          <div className="tb-confirm" style={{ marginTop: 16 }}>
            <p>{picked.length} {picked.length === 1 ? "document" : "documents"} will be set to Requested</p>
            <div className="tb-actions">
              <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Cancel</Link>
              <button type="button" className="tb-btn primary" disabled={pending || !picked.length} onClick={() => start(async () => {
                const result = await sendRequestAction({ ref: trade.ref, party, documentIds: picked, to, cc, subject, body, includeUploadLink: include });
                if (!result.ok) toast.error(result.message);
                else setSent({ preview: result.preview, names: selected.map((doc) => doc.name) });
              })}>Send request</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
