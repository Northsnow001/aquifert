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
      <div className="tb-top">
        <div>
          <p className="tb-crumb">Trade book / Trade execution</p>
          <h1 style={{ margin: "8px 0 4px", fontSize: 28 }}>Trade execution</h1>
          <p className="tb-muted">Pick a trade to open its workspace. Every document you request, upload, convert or send is stored against that trade.</p>
        </div>
        <input aria-label="Search trades" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by trade ID, buyer, supplier or product" style={{ minHeight: 40, minWidth: 280, border: "1px solid #e4e7e3", borderRadius: 10, padding: "0 12px" }} />
      </div>
      <div className="tb-tabs" style={{ marginBottom: 12 }}>
        {([["all", "All active"], ["awaiting", "Awaiting documents"], ["ready", "Ready to send"], ["signing", "Signing"]] as const).map(([key, label]) => (
          <button key={key} type="button" className="tb-btn" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label} {count(key)}</button>
        ))}
      </div>
      <div className="tb-card">
        <table className="tb-table">
          <thead>
            <tr>
              <th>Trade ID</th><th>Product</th><th>Buyer</th><th>Supplier</th><th>Quantity</th><th>Documents</th><th>Stage</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.ref}>
                <td><Link href={row.href}>{row.ref}</Link></td>
                <td>{row.specification || row.product}</td>
                <td>{row.buyer}<div className="tb-muted">{row.buyerPlace}</div></td>
                <td>{row.supplier}<div className="tb-muted">{row.supplierPlace}</div></td>
                <td>{row.quantity}</td>
                <td>
                  {row.earlier ? <div>Earlier workspace</div> : (
                    <>
                      <div>{row.done} of {row.total} complete</div>
                      <div className="tb-progress"><i style={{ width: `${row.total ? (row.done / row.total) * 100 : 0}%` }} /></div>
                    </>
                  )}
                </td>
                <td><span className="tb-pill">{row.stage}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length ? <p className="tb-muted">No trades match this filter.</p> : null}
      </div>
      <p className="tb-muted" style={{ marginTop: 12 }}>Opening a trade locks its Trade ID, buyer, supplier and firm offer as the context for every action that follows. <Link href="/admin/desk/execution/legacy">Earlier execution workspace</Link></p>
    </div>
  );
}
