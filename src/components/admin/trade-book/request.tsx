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
        <h1>Request sent to {who.contact}</h1>
        <p>These documents are now Requested:</p>
        <ul>{sent.names.map((name) => <li key={name}>{name}</li>)}</ul>
        {sent.preview ? <p><a href={sent.preview}>Preview their upload page</a></p> : null}
        <div className="tb-actions">
          {party === "buyer" ? <Link className="tb-btn teal" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/request?party=supplier`}>Next: request from the supplier</Link> : null}
          <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Back to trade workspace</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="tb">
      <p className="tb-crumb">Trade execution / {trade.ref} / Request documents</p>
      <h1>Compose the {party} request</h1>
      <div className="tb-grid">
        <section className="tb-card">
          <div className="tb-choice">
            <Link className="tb-btn" aria-pressed={party === "buyer"} href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/request?party=buyer`}>Buyer · {trade.buyer.company}</Link>
            <Link className="tb-btn" aria-pressed={party === "supplier"} href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/request?party=supplier`}>Supplier · {trade.supplier.company}</Link>
          </div>
          <h2>Documents to request</h2>
          {sideDocs.map((doc) => (
            <label key={doc.id} className="tb-check">
              <input type="checkbox" checked={picked.includes(doc.id)} onChange={(event) => {
                setPicked((current) => event.target.checked ? [...current, doc.id] : current.filter((id) => id !== doc.id));
                if (edited) toast.message("The document list changed. The message may be out of date.");
              }} />
              <span>{doc.name} <span className="tb-muted">{doc.type === "custom" ? "custom" : "on trade"}{doc.status === "requested" ? " · already requested" : ""}</span></span>
            </label>
          ))}
          <label className="tb-field">Add a custom document
            <input value={custom} onChange={(event) => setCustom(event.target.value)} />
          </label>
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
          <label className="tb-check"><input type="checkbox" checked={include} onChange={(event) => { setInclude(event.target.checked); setEdited(true); }} /> Include secure upload link (14-day expiry)</label>
        </section>
        <section className="tb-card">
          <div className="tb-top"><h2 style={{ margin: 0 }}>Email</h2>{edited ? <span className="tb-pill">Edited</span> : null}</div>
          <label className="tb-field">To<input value={to} onChange={(event) => { setTo(event.target.value); setEdited(true); }} /></label>
          <label className="tb-field">Cc<input value={cc} onChange={(event) => { setCc(event.target.value); setEdited(true); }} /></label>
          <label className="tb-field">Subject<input value={subject} onChange={(event) => { setSubject(event.target.value); setEdited(true); }} /></label>
          <label className="tb-field">Message<textarea rows={12} value={body} onChange={(event) => { setBody(event.target.value); setEdited(true); }} /></label>
          {edited ? <button type="button" className="tb-btn" onClick={reset}>Reset to template</button> : null}
          {include ? <p className="tb-muted">The email will include the button “Upload documents for {trade.ref}”. The link expires in 14 days.</p> : null}
        </section>
      </div>
      <div className="tb-top" style={{ marginTop: 16 }}>
        <p>{picked.length} {picked.length === 1 ? "document" : "documents"} will be set to Requested</p>
        <div className="tb-actions">
          <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Cancel</Link>
          <button type="button" className="tb-btn teal" disabled={pending || !picked.length} onClick={() => start(async () => {
            const result = await sendRequestAction({ ref: trade.ref, party, documentIds: picked, to, cc, subject, body, includeUploadLink: include });
            if (!result.ok) toast.error(result.message);
            else setSent({ preview: result.preview, names: selected.map((doc) => doc.name) });
          })}>Send request</button>
        </div>
      </div>
    </div>
  );
}
