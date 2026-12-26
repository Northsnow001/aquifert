"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import "@/components/admin/trade-book/trade-book.css";
import { clock } from "@/lib/trade-book/cargo";
import type { BookAudit, BookDocument } from "@/lib/trade-book/types";

const FILTERS = ["All", "Accepted", "Requested", "Shared", "Uploaded", "Verified", "Flagged", "Converted", "Sent", "Signed", "Moved", "Scheduled", "Replied", "Filed", "Milestone", "Generated"] as const;

export function AuditTrail({ refCode, rows, documents }: { refCode: string; rows: BookAudit[]; documents: BookDocument[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const shown = useMemo(() => rows.filter((row) => filter === "All" || row.action === filter), [rows, filter]);
  return (
    <div className="tb">
      <div className="tb-pagehead">
        <div>
          <p className="tb-crumb">Trade execution / {refCode} / <b>Audit trail</b></p>
          <h1 style={{ marginTop: 8 }}>Audit trail</h1>
        </div>
        <a className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(refCode)}/audit/csv?action=${encodeURIComponent(filter)}`}>Export CSV</a>
      </div>
      <div className="tb-filters">
        {FILTERS.map((item) => <button key={item} type="button" className="tb-filter" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
      </div>
      <section className="tb-card" style={{ padding: 0 }}>
        <div className="tb-scroll">
        <table className="tb-table fit">
          <thead><tr><th>When</th><th>Action</th><th>Document(s)</th><th>Detail</th><th>By</th></tr></thead>
          <tbody>
            {shown.length ? shown.map((row) => (
              <tr key={row.id}>
                <td>{clock(row.at)}</td>
                <td><span className="tb-pill">{row.action}</span></td>
                <td>{row.documentIds.map((id) => documents.find((doc) => doc.id === id)?.name || id).join(", ") || "—"}</td>
                <td>{row.detail}</td>
                <td>{row.actorName}</td>
              </tr>
            )) : (
              <tr><td colSpan={5} className="tb-muted">No audit rows match this filter.</td></tr>
            )}
          </tbody>
        </table>
        </div>
      </section>
      <p className="tb-foot"><Link className="tb-textlink" href={`/admin/desk/execution/${encodeURIComponent(refCode)}`}>Back to trade workspace</Link></p>
    </div>
  );
}
