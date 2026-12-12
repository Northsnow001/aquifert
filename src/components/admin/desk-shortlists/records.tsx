"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { requestTradeDocumentAction, sendTradeDocumentAction, uploadTradeDocumentAction } from "@/app/admin/(console)/desk/actions";
import { auditRows, peopleOnTrade, tradeFiles, whenLondon, type TradeFile } from "@/components/admin/desk-shortlists/present";
import type { DeskDeal } from "@/lib/desk-hitl/types";

function withDeskFile(deal: DeskDeal, file: TradeFile): TradeFile {
  const manual = deal.manualFiles?.find((item) => item.docId === file.id);
  const mail = deal.docMail?.find((item) => item.docId === file.id);
  return {
    ...file,
    href: manual ? `/admin/desk/${deal.id}/manual-file/${encodeURIComponent(file.id)}` : file.href,
    status: mail ? `${mail.kind === "request" ? "Requested from" : "Sent to"} ${mail.party}` : manual ? "Uploaded" : file.status,
    at: mail?.at ?? manual?.uploadedAt ?? file.at,
  };
}

export function DocumentsTab({ deal }: { deal: DeskDeal }) {
  const files = tradeFiles(deal).map((file) => withDeskFile(deal, file));
  const [filter, setFilter] = useState<"All" | "Buyer" | "Supplier" | "Certificates">("All");
  const rows = files.filter((file) => filter === "All" || file.group === filter);
  const downloadable = files.filter((file) => file.href);
  return (
    <section className="ds-card">
      <div className="ds-search">
        <div className="ds-tabs">{(["All", "Buyer", "Supplier", "Certificates"] as const).map((item) => <button key={item} type="button" className="ds-tab" aria-selected={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
        <button type="button" className="ds-btn ds-btn-ghost" onClick={() => {
          if (!downloadable.length) { toast.error("No files on this trade yet."); return; }
          for (const file of downloadable) window.open(file.href!, "_blank", "noopener");
        }}>Download all</button>
      </div>
      <div className="ds-table-wrap">
        <table>
          <thead><tr><th>DOCUMENT</th><th>REFERENCE</th><th>PARTY</th><th>DIRECTION</th><th>STATUS</th><th>LAST ACTIVITY</th><th /></tr></thead>
          <tbody>
            {rows.map((file) => <FileRow key={file.id} dealId={deal.id} file={file} />)}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FileRow({ dealId, file }: { dealId: string; file: TradeFile }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (work: () => Promise<{ ok: boolean; message?: string }>, success?: string) => {
    start(async () => {
      const result = await work();
      if (!result.ok) {
        toast.error(result.message || "That did not send.");
        return;
      }
      toast.success(result.message || success || "Done.");
      router.refresh();
    });
  };
  const upload = (chosen: File | undefined) => {
    if (!chosen) return;
    const body = new FormData();
    body.set("id", dealId);
    body.set("docId", file.id);
    body.set("file", chosen);
    run(() => uploadTradeDocumentAction(body), "Document uploaded.");
  };
  return (
    <tr>
      <td><strong>{file.title}</strong><div style={{ fontSize: 12, color: "var(--ds-muted)" }}>{file.group}</div></td>
      <td className="ds-mono">{file.reference}</td>
      <td>{file.party}</td>
      <td>{file.direction}</td>
      <td>{file.status}</td>
      <td>{file.at ? whenLondon(file.at) : "—"}</td>
      <td>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          {file.href ? <a href={file.href} target="_blank" rel="noreferrer">View</a> : null}
          <label className="ds-btn ds-btn-ghost" style={{ cursor: pending ? "wait" : "pointer" }}>
            Upload
            <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" disabled={pending} style={{ display: "none" }} onChange={(event) => { upload(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
          <select aria-label={`Request ${file.title}`} disabled={pending} value="" onChange={(event) => {
            const party = event.target.value === "supplier" ? "supplier" : event.target.value === "buyer" ? "buyer" : "";
            if (!party) return;
            run(() => requestTradeDocumentAction({ id: dealId, docId: file.id, title: file.title, party }));
          }} className="ds-btn ds-btn-ghost">
            <option value="">Request</option>
            <option value="buyer">From buyer</option>
            <option value="supplier">From supplier</option>
          </select>
          <select aria-label={`Send ${file.title}`} disabled={pending} value="" onChange={(event) => {
            const party = event.target.value === "supplier" ? "supplier" : event.target.value === "buyer" ? "buyer" : "";
            if (!party) return;
            run(() => sendTradeDocumentAction({ id: dealId, docId: file.id, title: file.title, party }));
          }} className="ds-btn ds-btn-ghost">
            <option value="">Send</option>
            <option value="buyer">To buyer</option>
            <option value="supplier">To supplier</option>
          </select>
        </div>
      </td>
    </tr>
  );
}

export function HistoryTab({ deal }: { deal: DeskDeal }) {
  const rows = auditRows(deal);
  const people = peopleOnTrade(deal);
  const phases = [1, 2, 3] as const;
  const download = () => {
    const header = ["time", "phase", "channel", "who", "what", "detail"];
    const body = rows.map((row) => [row.at, `Phase ${row.phase}`, row.channel, row.actor, row.what, row.detail]);
    const csv = [header, ...body].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${deal.requestId}-audit.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="ds-split">
      <section className="ds-card" style={{ padding: 16 }}>
        <h2>History</h2>
        {rows.length === 0 ? <p style={{ marginTop: 12, color: "var(--ds-muted)" }}>No history on this trade yet.</p> : null}
        {phases.map((phase) => {
          const items = rows.filter((row) => row.phase === phase);
          if (!items.length) return null;
          return (
            <div key={phase} style={{ marginTop: 16 }}>
              <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "var(--ds-muted)" }}>PHASE {phase}</p>
              {items.map((row) => (
                <article key={row.id} style={{ padding: "10px 0", borderTop: "1px solid var(--ds-line-soft)" }}>
                  <p style={{ fontSize: 13, color: "var(--ds-muted)" }}>{whenLondon(row.at)} · {row.channel} · {row.actor}</p>
                  <p style={{ fontWeight: 700 }}>{row.what}</p>
                  <p style={{ whiteSpace: "pre-wrap" }}>{row.detail}</p>
                </article>
              ))}
            </div>
          );
        })}
      </section>
      <aside className="ds-card" style={{ padding: 16, alignSelf: "start" }}>
        <h2>People</h2>
        {people.map((person) => <p key={`${person.role}-${person.name}`} style={{ marginTop: 10 }}><strong>{person.name}</strong><br /><span style={{ color: "var(--ds-muted)" }}>{person.role}</span></p>)}
        <button type="button" className="ds-btn" style={{ marginTop: 16 }} onClick={download}>Download audit log</button>
      </aside>
    </div>
  );
}
