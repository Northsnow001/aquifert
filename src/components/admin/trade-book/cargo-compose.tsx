"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveCargoMessageAction } from "@/app/admin/(console)/desk/execution/cargo-actions";
import "@/components/admin/trade-book/trade-book.css";
import { isoToLondonLocal, londonLocalToIso } from "@/lib/trade-book/cargo";
import type { BookMilestone, BookTrade, BookVersion } from "@/lib/trade-book/types";

export function CargoCompose({ trade, milestone, audience, draft, versions, messageId = "", scheduledFor: initialSchedule = "" }: { trade: BookTrade; milestone: BookMilestone; audience: "supplier" | "buyer"; draft: { to: string; cc: string; subject: string; body: string }; versions: BookVersion[]; messageId?: string; scheduledFor?: string }) {
  const router = useRouter();
  const [to, setTo] = useState(draft.to);
  const [cc, setCc] = useState(draft.cc);
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [when, setWhen] = useState<"now" | "schedule">(initialSchedule ? "schedule" : "now");
  const [scheduledFor, setScheduledFor] = useState(isoToLondonLocal(initialSchedule));
  const [chase, setChase] = useState(true);
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [versionId, setVersionId] = useState("");
  const [done, setDone] = useState("");
  const [pending, start] = useTransition();
  const edited = to !== draft.to || subject !== draft.subject || body !== draft.body;

  if (done) {
    return (
      <div className="tb">
        <h1>{done}</h1>
        <Link className="tb-btn teal" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo`}>Go to the cargo dashboard</Link>
      </div>
    );
  }

  return (
    <div className="tb">
      <p className="tb-crumb">Trade execution / {trade.ref} / Cargo in transit / {milestone.name}</p>
      <h1>{audience === "supplier" ? `Ask ${trade.supplier.contact} about ${milestone.name.toLowerCase()}` : `Update ${trade.buyer.contact} on ${milestone.name.toLowerCase()}`}</h1>
      <form className="tb-grid" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set("ref", trade.ref);
        form.set("messageId", messageId);
        form.set("milestoneId", milestone.id);
        form.set("audience", audience);
        form.set("to", to);
        form.set("cc", cc);
        form.set("subject", subject);
        form.set("body", body);
        form.set("when", when);
        form.set("scheduledFor", scheduledFor ? londonLocalToIso(scheduledFor) : "");
        form.set("postToPortal", audience === "buyer" ? "yes" : "no");
        form.set("saveTemplate", saveTemplate ? "yes" : "no");
        form.set("chase", chase ? "yes" : "no");
        form.set("versionIds", versionId);
        start(async () => {
          const result = await saveCargoMessageAction(form);
          if (!result.ok) toast.error(result.message);
          else setDone(when === "schedule" ? "Message scheduled." : "Message sent.");
        });
      }}>
        <section className="tb-card">
          <div className="tb-top"><h2 style={{ margin: 0 }}>Email to the {audience}</h2>{edited ? <span className="tb-pill">Edited</span> : <span className="tb-muted">Every field is editable</span>}</div>
          {edited ? <button type="button" className="tb-btn" onClick={() => { setTo(draft.to); setCc(draft.cc); setSubject(draft.subject); setBody(draft.body); }}>Reset to template</button> : null}
          <label className="tb-field">To<input value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <label className="tb-field">Cc<input value={cc} onChange={(event) => setCc(event.target.value)} /></label>
          <label className="tb-field">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
          <label className="tb-field">Message<textarea rows={12} value={body} onChange={(event) => setBody(event.target.value)} /></label>
          <label className="tb-field">Attach from this trade
            <select value={versionId} onChange={(event) => setVersionId(event.target.value)}>
              <option value="">No trade file</option>
              {versions.map((version) => <option key={version.id} value={version.id}>{version.fileName}</option>)}
            </select>
          </label>
          <label className="tb-field">Upload a file<input type="file" name="file" /></label>
        </section>
        <aside className="tb-side">
          <section className="tb-card">
            <h2 style={{ marginTop: 0 }}>When to send</h2>
            <label className="tb-check"><input type="radio" checked={when === "now"} onChange={() => setWhen("now")} /> Send now</label>
            <label className="tb-check"><input type="radio" checked={when === "schedule"} onChange={() => setWhen("schedule")} /> Schedule</label>
            {when === "schedule" ? <label className="tb-field">Date and time, Europe/London<input type="datetime-local" value={scheduledFor} onChange={(event) => setScheduledFor(event.target.value)} required /></label> : null}
            {audience === "supplier" ? <label className="tb-check"><input type="checkbox" checked={chase} onChange={(event) => setChase(event.target.checked)} /> If there is no reply, chase after 2 days, up to 3 times</label> : null}
            <label className="tb-check"><input type="checkbox" checked={saveTemplate} onChange={(event) => setSaveTemplate(event.target.checked)} /> Save my changes as the template for this milestone</label>
          </section>
        </aside>
        <div className="tb-actions">
          <Link className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/setup`}>Back to the plan</Link>
          <button type="submit" className="tb-btn primary" disabled={pending}>{when === "schedule" ? "Schedule" : "Send now"}</button>
        </div>
      </form>
    </div>
  );
}
