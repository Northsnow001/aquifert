"use client";

import { useState } from "react";
import Link from "next/link";
import { offerValidity } from "@/lib/aq-zero/welcome";

export type OfferCard = {
  id: string;
  code: string;
  product: string;
  quantity: string;
  destination: string;
  status: string;
  group: "In progress" | "Offer issued" | "Accepted" | "Expired";
  stage: number;
  submittedAt: string;
  validUntil: string | null;
  price: string;
  tradeHref: string | null;
};

const TABS = ["All", "In progress", "Offer issued", "Accepted", "Expired"] as const;
const STEPS = ["Request sent", "Desk reviewing", "Supplier price confirmed", "Firm offer issued", "Accepted, contract drawn up"];

export function OffersBoard({ offers }: { offers: OfferCard[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [selected, setSelected] = useState(offers[0]?.id ?? "");
  const visible = offers.filter((offer) => tab === "All" || offer.group === tab);
  const current = offers.find((offer) => offer.id === selected) ?? visible[0] ?? null;
  const validity = current ? offerValidity(current.validUntil, current.submittedAt) : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {TABS.map((item) => {
          const count = item === "All" ? offers.length : offers.filter((offer) => offer.group === item).length;
          return <button key={item} type="button" className="aqz-chip" aria-pressed={tab === item} onClick={() => setTab(item)}>{item} {count}</button>;
        })}
      </div>
      <div className="aqz-grid">
        <div className="aqz-card">
          {visible.length === 0 ? <p style={{ padding: 18 }}>You have not sent a firm offer request yet.</p> : visible.map((offer) => (
            <button key={offer.id} type="button" onClick={() => setSelected(offer.id)} style={{ display: "block", width: "100%", textAlign: "left", padding: 14, border: 0, borderBottom: "1px solid var(--aqz-line-soft)", background: current?.id === offer.id ? "#f3f8fe" : "#fff", cursor: "pointer", minHeight: 44 }}>
              <strong>{offer.code}</strong> · {offer.product}
              <div style={{ color: "var(--aqz-muted)", fontSize: 13 }}>{offer.quantity} → {offer.destination || "Destination to confirm"} · {offer.group}</div>
            </button>
          ))}
        </div>
        {current ? (
          <article className="aqz-card" style={{ padding: 18 }}>
            <h2>{current.product || current.code}</h2>
            <p style={{ color: "var(--aqz-muted)" }}>{current.quantity} · {current.destination}</p>
            <ol style={{ paddingLeft: 18 }}>
              {STEPS.map((step, index) => <li key={step} style={{ fontWeight: index <= current.stage ? 700 : 500 }}>{step}</li>)}
            </ol>
            {current.price ? <p className="aqz-mono" style={{ fontSize: 24, fontWeight: 700 }}>{current.price}</p> : null}
            {validity?.known ? (
              <>
                <div style={{ height: 6, borderRadius: 999, background: "#f8dcc4", marginTop: 12 }}><div style={{ height: "100%", width: `${validity.pct}%`, background: "#e8873a", borderRadius: 999 }} /></div>
                <p style={{ color: "var(--aqz-warn-text)", fontWeight: 700, marginTop: 6 }}>{validity.left}</p>
              </>
            ) : <p style={{ color: "var(--aqz-muted)" }}>No validity time is stored on this request.</p>}
            {current.tradeHref ? <Link className="aqz-btn aqz-btn-ok" href={current.tradeHref}>Open the trade</Link> : null}
            {current.status === "submitted" ? <p style={{ marginTop: 8 }}>You can withdraw this request while it is still with the desk.</p> : null}
          </article>
        ) : null}
      </div>
    </div>
  );
}
