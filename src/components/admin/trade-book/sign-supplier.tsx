"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { sendDocumentsAction, signedContractAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import { sendTemplate } from "@/lib/trade-book/templates";
import type { BookDocument, BookTrade, BookVersion } from "@/lib/trade-book/types";

export function SignSupplier({ trade, documents, versions }: { trade: BookTrade; documents: BookDocument[]; versions: BookVersion[] }) {
  const purchase = documents.find((doc) => doc.type === "purchase_contract");
  const signed = versions.filter((row) => row.documentId === purchase?.id && row.kind === "signed").at(-1);
  const po = documents.find((doc) => doc.type === "purchase_order");
  const bag = documents.find((doc) => doc.type === "bag_label");
  const [stored, setStored] = useState(signed?.id || "");
  const [initialled, setInitialled] = useState(false);
  const [includePo, setIncludePo] = useState(true);
  const [includeBag, setIncludeBag] = useState(false);
  const [askBack, setAskBack] = useState(true);
  const template = sendTemplate(trade, "supplier", askBack, "Upload countersigned copy");
  const [to, setTo] = useState(trade.supplier.email);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const ready = Boolean(stored && initialled);

  if (done) {
    return (
      <div className="tb">
        <h1>Contract sent to {trade.supplier.contact}</h1>
        <Link className="tb-btn teal" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Back to trade workspace</Link>
      </div>
    );
  }

  return (
    <div className="tb">
      <div className="tb-pagehead">
        <div>
          <p className="tb-crumb">Trade execution / {trade.ref} / <b>Sign supplier contract</b></p>
          <h1 style={{ marginTop: 8 }}>Upload and send to supplier</h1>
          <p className="tb-lead">Store Aquifert’s signed copy, then send it with the purchase documents.</p>
        </div>
      </div>
      <section className="tb-card">
        <h2 style={{ marginTop: 0 }}>1. Upload Aquifert’s signed copy</h2>
        <form onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          form.set("ref", trade.ref);
          form.set("initialled", initialled ? "yes" : "no");
          start(async () => {
            const result = await signedContractAction(form);
            if (!result.ok) toast.error(result.message);
            else {
              toast.success("Signed copy stored.");
              setStored("stored");
            }
          });
        }}>
          <label className="tb-field">Signed contract<input type="file" name="file" required accept=".pdf,.docx,.jpg,.jpeg,.png" /></label>
          <label className="tb-field">Signed by<input name="signer" defaultValue="Trade desk" /></label>
          <label className="tb-field">Date signed<input type="date" name="signedOn" required /></label>
          <label className="tb-check"><input type="checkbox" checked={initialled} onChange={(event) => setInitialled(event.target.checked)} /> Every page is initialled and the signature page is complete</label>
          <button type="submit" className="tb-btn" disabled={pending || !initialled}>Store signed copy</button>
        </form>
        {stored ? <p>Stored as a signed version.</p> : null}
      </section>
      <section className="tb-card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>2. Attachments</h2>
        <label className="tb-check"><input type="checkbox" checked readOnly /> Signed purchase contract</label>
        <label className="tb-check"><input type="checkbox" checked={includePo} onChange={(event) => setIncludePo(event.target.checked)} /> Purchase Order Aquifert copy</label>
        <label className="tb-check"><input type="checkbox" checked={includeBag} onChange={(event) => setIncludeBag(event.target.checked)} /> Bag / Label Design</label>
      </section>
      <section className="tb-card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>3. Email to {trade.supplier.contact}</h2>
        <label className="tb-field">To<input value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <label className="tb-field">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
        <label className="tb-field">Message<textarea rows={8} value={body} onChange={(event) => setBody(event.target.value)} /></label>
        <label className="tb-check"><input type="checkbox" checked={askBack} onChange={(event) => setAskBack(event.target.checked)} /> Ask {trade.supplier.contact} to return the countersigned copy</label>
      </section>
      {!ready ? <p className="tb-muted">Send stays closed until the signed file is uploaded and the page check is ticked.</p> : null}
      <div className="tb-actions" style={{ marginTop: 16 }}>
        <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Cancel</Link>
        <button type="button" className="tb-btn teal" disabled={pending || !ready} onClick={() => start(async () => {
          const ids = [
            versions.filter((row) => row.documentId === purchase?.id && row.kind === "signed").at(-1)?.id || stored,
            includePo ? po?.currentAquifertVersionId || po?.currentOriginalVersionId : "",
            includeBag ? bag?.currentOriginalVersionId : "",
          ].filter((id): id is string => Boolean(id));
          const result = await sendDocumentsAction({ ref: trade.ref, party: "supplier", versionIds: ids, to, cc: "", subject, body, signedCopy: askBack, buttonText: "Upload countersigned copy", rawAcknowledged: true });
          if (!result.ok) toast.error(result.message);
          else setDone(true);
        })}>Send to supplier</button>
      </div>
    </div>
  );
}
