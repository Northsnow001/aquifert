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
      <div className="tb-top">
        <div>
          <p className="tb-crumb">Trade execution / {refCode} / Audit trail</p>
          <h1>Audit trail</h1>
        </div>
        <a className="tb-btn" href={`/admin/desk/execution/${encodeURIComponent(refCode)}/audit/csv?action=${encodeURIComponent(filter)}`}>Export CSV</a>
      </div>
      <div className="tb-tabs" style={{ marginBottom: 12 }}>
        {FILTERS.map((item) => <button key={item} type="button" className="tb-btn" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
      </div>
      <section className="tb-card">
        <table className="tb-table">
          <thead><tr><th>When</th><th>Action</th><th>Document(s)</th><th>Detail</th><th>By</th></tr></thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.id}>
                <td>{clock(row.at)}</td>
                <td><span className="tb-pill">{row.action}</span></td>
                <td>{row.documentIds.map((id) => documents.find((doc) => doc.id === id)?.name || id).join(", ") || "—"}</td>
                <td>{row.detail}</td>
                <td>{row.actorName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p><Link href={`/admin/desk/execution/${encodeURIComponent(refCode)}`}>Back to trade workspace</Link></p>
    </div>
  );
}
