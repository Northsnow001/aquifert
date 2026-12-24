"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { acceptOfferAction, withdrawOfferAction } from "@/app/admin/(console)/desk/execution/book-actions";
import "@/components/admin/trade-book/trade-book.css";
import { acceptChecks, contractValue, money, spreadOf } from "@/lib/trade-book/rules";
import type { BookTrade } from "@/lib/trade-book/types";

function when(value: string) {
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
}

export function NegotiationOffer({ trade }: { trade: BookTrade }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const checks = acceptChecks(trade);
  const ready = checks.buyer && checks.supplier && checks.valid && trade.stage === "negotiation" && !trade.withdrawnAt;
  const spread = spreadOf(trade);
  return (
    <div className="tb">
      <div className="tb-top">
        <p className="tb-crumb">Trade book / Trade Negotiation / {trade.ref}</p>
        <span className="tb-pill">{trade.stage === "negotiation" ? "Firm offer agreed · awaiting acceptance" : "Accepted"}</span>
      </div>
      <h1 style={{ margin: "0 0 4px", fontSize: 28 }}>{trade.ref} · {trade.specification || trade.product}</h1>
      <p className="tb-muted">{trade.quantityMt.toLocaleString("en-GB")} MT {trade.tolerance} · {trade.loadPort} to {trade.dischargePort} · shipment {trade.shipmentWindow}</p>
      <div className="tb-grid" style={{ marginTop: 16 }}>
        <div>
          <section className="tb-card">
            <div className="tb-top">
              <div>
                <h2 style={{ margin: 0 }}>Firm offer</h2>
                <p className="tb-muted">Issued {when(trade.offer.issuedOn)} · valid until {when(trade.offer.validUntil)} London</p>
              </div>
              <span className="tb-pill lock">Both sides confirmed</span>
            </div>
            <div className="tb-parties" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div>
                <p className="tb-kicker">SELL · BUYER</p>
                <strong>{trade.buyer.company}</strong>
                <p className="tb-muted">{trade.buyer.contact}, {trade.buyer.role} · {trade.buyer.place}</p>
                <p style={{ fontSize: 22, fontWeight: 700 }}>{money(trade.offer.sellPrice, trade.offer.currency)} <span className="tb-muted">/ MT {trade.offer.sellIncoterm}</span></p>
                <p>Value {money(contractValue(trade, "buyer"), trade.offer.currency)}</p>
                <p>Payment {trade.offer.paymentSell}</p>
                <p>Packing {trade.offer.packing}</p>
              </div>
              <div>
                <p className="tb-kicker">BUY · SUPPLIER</p>
                <strong>{trade.supplier.company}</strong>
                <p className="tb-muted">{trade.supplier.contact}, {trade.supplier.role} · {trade.supplier.place}</p>
                <p style={{ fontSize: 22, fontWeight: 700 }}>{money(trade.offer.buyPrice, trade.offer.currency)} <span className="tb-muted">/ MT {trade.offer.buyIncoterm}</span></p>
                <p>Value {money(contractValue(trade, "supplier"), trade.offer.currency)}</p>
                <p>Payment {trade.offer.paymentBuy}</p>
                <p>Inspection {trade.offer.inspection}</p>
              </div>
            </div>
            <p style={{ marginTop: 12 }}>Gross spread <strong>{money(spread.perMt, trade.offer.currency)} / MT · {money(spread.total, trade.offer.currency)}</strong> on {trade.quantityMt.toLocaleString("en-GB")} MT <span className="tb-muted">Before insurance and finance costs</span></p>
          </section>
          <section className="tb-card" style={{ marginTop: 16 }}>
            <h2 style={{ marginTop: 0 }}>Negotiation history</h2>
            {trade.history.map((row) => (
              <p key={`${row.at}-${row.line}`}><span className="tb-muted">{when(row.at)}</span> <span className="tb-pill">{row.side}</span> {row.line}</p>
            ))}
          </section>
        </div>
        <aside className="tb-side">
          <section className="tb-card">
            <h2 style={{ marginTop: 0 }}>Ready to accept</h2>
            <p>{checks.buyer ? "✓" : "•"} Buyer confirmed<div className="tb-muted">{trade.buyer.contact}, {trade.offer.buyerConfirmedAt ? when(trade.offer.buyerConfirmedAt) : "Not yet"}</div></p>
            <p>{checks.supplier ? "✓" : "•"} Supplier confirmed<div className="tb-muted">{trade.supplier.contact}, {trade.offer.supplierConfirmedAt ? when(trade.offer.supplierConfirmedAt) : "Not yet"}</div></p>
            <p>{checks.valid ? "✓" : "•"} Firm offer still valid<div className="tb-muted">Until {when(trade.offer.validUntil)} London</div></p>
            <button type="button" className="tb-btn teal" disabled={!ready || pending} onClick={() => setOpen(true)}>Mark as accepted firm offer</button>
            <p className="tb-muted">Accepting closes negotiation and opens this trade in Trade Execution, where its documents are requested, converted and sent.</p>
            <div className="tb-actions">
              <button type="button" className="tb-btn" onClick={() => toast.message("The firm offer stays locked to the agreed terms. Change them in Trade Negotiation before acceptance.")}>Edit firm offer</button>
              <button type="button" className="tb-btn danger" disabled={pending || trade.stage !== "negotiation"} onClick={() => start(async () => {
                const result = await withdrawOfferAction(trade.ref);
                if (!result.ok) toast.error(result.message);
                else {
                  toast.success("Firm offer withdrawn.");
                  router.refresh();
                }
              })}>Withdraw</button>
            </div>
          </section>
        </aside>
      </div>
      {open ? (
        <div className="tb-modal" role="dialog" aria-modal="true" aria-labelledby="accept-title">
          <div className="tb-dialog">
            <h2 id="accept-title">Accept this firm offer?</h2>
            <ul>
              <li>Negotiation closes and the firm offer locks.</li>
              <li>The trade opens in Trade Execution with its Trade ID, buyer, supplier and firm offer as context.</li>
              <li>The acceptance is logged on the audit trail.</li>
            </ul>
            <div className="tb-actions">
              <button type="button" className="tb-btn" onClick={() => setOpen(false)}>Not yet</button>
              <button type="button" className="tb-btn teal" disabled={pending} onClick={() => start(async () => {
                const result = await acceptOfferAction(trade.ref);
                if (!result.ok) {
                  toast.error(result.message);
                  return;
                }
                router.push(result.href);
              })}>Accept and move to Trade Execution</button>
            </div>
          </div>
        </div>
      ) : null}
      {trade.stage !== "negotiation" ? <p><Link href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}`}>Open the execution workspace</Link></p> : null}
    </div>
  );
}
