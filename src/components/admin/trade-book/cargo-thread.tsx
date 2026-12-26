"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { approveBuyerDraftAction, fileAttachmentAction, recordReplyAction } from "@/app/admin/(console)/desk/execution/cargo-actions";
import "@/components/admin/trade-book/trade-book.css";
import { buyerDraftBlocked } from "@/lib/trade-book/cargo";
import type { BookCargoMessage, BookMilestone, BookTrade } from "@/lib/trade-book/types";

export function CargoThread({ trade, milestone, messages }: { trade: BookTrade; milestone: BookMilestone; messages: BookCargoMessage[] }) {
  const router = useRouter();
  const draft = [...messages].reverse().find((row) => row.direction === "to_buyer" && row.status === "draft");
  const [to, setTo] = useState(draft?.to || trade.buyer.email);
  const [subject, setSubject] = useState(draft?.subject || "");
  const [body, setBody] = useState(draft?.body || "");
  const [postToPortal, setPostToPortal] = useState(draft?.postToPortal ?? true);
  const [reply, setReply] = useState("");
  const [pending, start] = useTransition();
  const blocked = buyerDraftBlocked(trade, `${subject}\n${body}`, draft?.attachments ?? []);

  useEffect(() => {
    setTo(draft?.to || trade.buyer.email);
    setSubject(draft?.subject || "");
    setBody(draft?.body || "");
    setPostToPortal(draft?.postToPortal ?? true);
  }, [draft?.id, draft?.to, draft?.subject, draft?.body, draft?.postToPortal, trade.buyer.email]);

  return (
    <div className="tb">
      <p className="tb-crumb">Trade execution / {trade.ref} / Cargo in transit / {milestone.name}</p>
      <h1>Check the buyer update</h1>
      <p className="tb-muted">The supplier thread is on the left. The update for the buyer is drafted from the reply, without the supplier’s name or prices.</p>
      <div className="tb-grid">
        <section className="tb-card">
          <p className="tb-kicker">SUPPLIER THREAD</p>
          {messages.filter((row) => row.direction !== "to_buyer").map((row) => (
            <article key={row.id} style={{ marginTop: 12 }}>
              <strong>{row.direction === "from_supplier" ? "Supplier replied" : "Request sent"}</strong>
              <p style={{ whiteSpace: "pre-wrap" }}>{row.body}</p>
              {row.attachments.map((file) => (
                <p key={file.id}><span className="tb-badge supplier">Raw supplier file</span> {file.fileName} <button type="button" className="tb-btn" onClick={() => start(async () => { const result = await fileAttachmentAction(row.id, file.id, file.fileName.toLowerCase().includes("bl") || file.fileName.toLowerCase().includes("lading") ? "Bill of Lading" : file.fileName, trade.ref); if (!result.ok) toast.error(result.message); else { toast.success("Filed to the trade documents."); router.refresh(); } })}>File to trade documents</button></p>
              ))}
            </article>
          ))}
          <form onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            form.set("ref", trade.ref);
            form.set("milestoneId", milestone.id);
            form.set("from", trade.supplier.email);
            form.set("body", reply);
            start(async () => {
              const result = await recordReplyAction(form);
              if (!result.ok) toast.error(result.message);
              else { setReply(""); router.refresh(); }
            });
          }}>
            <label className="tb-field">Record a supplier reply<textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={5} required /></label>
            <label className="tb-field">Reply files<input type="file" name="file" multiple /></label>
            <button type="submit" className="tb-btn" disabled={pending}>Save reply</button>
          </form>
        </section>
        <section className="tb-card">
          <div className="tb-top"><h2 style={{ margin: 0 }}>Update to the buyer</h2><span className="tb-pill">NOT SENT</span></div>
          {draft ? (
            <form onSubmit={(event) => {
              event.preventDefault();
              start(async () => {
                const result = await approveBuyerDraftAction({ messageId: draft.id, ref: trade.ref, to, subject, body, postToPortal });
                if (!result.ok) toast.error(result.message);
                else router.push(`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo`);
              });
            }}>
              <label className="tb-field">To<input value={to} onChange={(event) => setTo(event.target.value)} /></label>
              <label className="tb-field">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
              <label className="tb-field">Message<textarea rows={10} value={body} onChange={(event) => setBody(event.target.value)} /></label>
              <label className="tb-check"><input type="checkbox" checked={postToPortal} onChange={(event) => setPostToPortal(event.target.checked)} /> Also post this update on the buyer’s trades page</label>
              {blocked ? <p>{blocked}</p> : null}
              <div className="tb-actions">
                <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo`}>Back to the cargo dashboard</Link>
                <button type="submit" className="tb-btn primary" disabled={pending || Boolean(blocked)}>Approve and send</button>
              </div>
            </form>
          ) : <p className="tb-muted">No buyer update is waiting.</p>}
        </section>
      </div>
    </div>
  );
}
