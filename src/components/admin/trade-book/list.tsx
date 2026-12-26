"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import "@/components/admin/trade-book/trade-book.css";

type Row = {
  ref: string;
  href: string;
  product: string;
  specification: string;
  buyer: string;
  buyerPlace: string;
  supplier: string;
  supplierPlace: string;
  quantity: string;
  done: number;
  total: number;
  stage: string;
  filter: "awaiting" | "ready" | "signing" | "other";
  earlier: boolean;
};

function stageTone(row: Row) {
  if (row.filter === "awaiting") return "warn";
  if (row.filter === "ready") return "ready";
  if (row.filter === "signing") return "sign";
  if (row.stage === "Documents complete" || row.stage === "Discharge complete") return "ok";
  return "";
}

export function TradeBookList({ rows }: { rows: Row[] }) {
  const [filter, setFilter] = useState<"all" | "awaiting" | "ready" | "signing">("all");
  const [query, setQuery] = useState("");
  const shown = useMemo(() => rows.filter((row) => {
    if (filter !== "all" && row.filter !== filter) return false;
    const hay = `${row.ref} ${row.product} ${row.specification} ${row.buyer} ${row.supplier}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  }), [rows, filter, query]);
  const count = (key: typeof filter) => key === "all" ? rows.length : rows.filter((row) => row.filter === key).length;
  return (
    <div className="tb">
      <div className="tb-pagehead">
        <div>
          <p className="tb-crumb">Trade book / <b>Trade execution</b></p>
          <h1 style={{ marginTop: 8 }}>Trade execution</h1>
          <p className="tb-lead">Pick a trade to open its workspace. Every document you request, upload, convert or send is stored against that trade, so nothing is filed as an orphan.</p>
        </div>
        <input className="tb-search" aria-label="Search trades" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by trade ID, buyer, supplier or product" />
      </div>
      <div className="tb-filters">
        {([["all", "All active"], ["awaiting", "Awaiting documents"], ["ready", "Ready to send"], ["signing", "Signing"]] as const).map(([key, label]) => (
          <button key={key} type="button" className="tb-filter" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label} {count(key)}</button>
        ))}
      </div>
      <div className="tb-card" style={{ padding: 0 }}>
        <div className="tb-scroll">
          <table className="tb-table fit">
            <thead>
              <tr>
                <th>Trade ID</th><th>Product</th><th>Buyer</th><th>Supplier</th><th>Quantity</th><th>Documents</th><th>Stage</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.ref}>
                  <td><Link className="tb-tradeid" href={row.href}>{row.ref}</Link></td>
                  <td>{row.specification || row.product}</td>
                  <td>{row.buyer}<div className="tb-muted">{row.buyerPlace}</div></td>
                  <td>{row.supplier}<div className="tb-muted">{row.supplierPlace}</div></td>
                  <td>{row.quantity}</td>
                  <td>
                    <div>{row.done} of {row.total} complete</div>
                    <div className="tb-progress"><i style={{ width: `${row.total ? (row.done / row.total) * 100 : 0}%` }} /></div>
                  </td>
                  <td><span className={`tb-stage ${stageTone(row)}`}>{row.stage}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length ? <p className="tb-muted" style={{ padding: 18 }}>No trades match this filter.</p> : null}
      </div>
      <p className="tb-foot">Opening a trade locks its Trade ID, buyer, supplier and firm offer as the context for every action that follows.</p>
    </div>
  );
}
