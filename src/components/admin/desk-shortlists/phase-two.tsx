"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { issueSupplierPackAction, savePiDraftAction, saveSalesContractDraftAction, sendPiToBuyerAction, sendSalesContractAndSupplierPackAction } from "@/app/admin/(console)/desk/actions";
import { fileReady, money, tradeFiles, whenLondon, withDeskActivity, type TradeFile } from "@/components/admin/desk-shortlists/present";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { valuesFromPi, type PiEditorValues } from "@/lib/desk-hitl/pi";
import { AQUIFERT_BANK } from "@/lib/firm-order/types";
import type { DeskDeal } from "@/lib/desk-hitl/types";

const BOARDS: { title: string; ids: string[] }[] = [
  { title: "Send to the buyer", ids: ["firm_offer", "proforma", "sales_contract", "commercial_invoice"] },
  { title: "Send to the supplier", ids: ["purchase_order", "purchase_contract", "documentary_instructions"] },
  { title: "Collect certificates", ids: ["coa", "coo", "sgs", "bl"] },
];

export function PhaseTwo({ deal, onOpenOffer }: { deal: DeskDeal; onOpenOffer: () => void }) {
  const files = tradeFiles(deal).map((file) => withDeskActivity(deal, file));
  const [openId, setOpenId] = useState<string | null>(null);
  const offer = selectedOffer(deal);
  return (
    <div className="ds-stack">
      {BOARDS.map((board) => {
        const rows = board.ids.map((id) => files.find((file) => file.id === id)).filter((file) => file != null);
        const done = rows.filter((file) => fileReady(file.status)).length;
        return (
          <section key={board.title} className="ds-card" style={{ padding: 16 }}>
            <div className="ds-head"><h2>{board.title}</h2><span style={{ color: "var(--ds-muted)" }}>{done} of {rows.length} done</span></div>
            <div className="ds-stack" style={{ marginTop: 12 }}>
              {rows.map((file) => (
                <button key={file.id} type="button" className="ds-step" data-state={openId === file.id ? "now" : file.noted ? "event" : undefined} onClick={() => setOpenId(openId === file.id ? null : file.id)}>
                  <strong style={{ display: "block" }}>{file.title}</strong>
                  <span className={file.noted ? "ds-event" : undefined} style={{ color: file.noted ? undefined : "var(--ds-muted)", fontSize: 13 }}>{file.status}{file.noted && file.at ? ` · ${whenLondon(file.at)}` : ""}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {openId ? <DocEditor deal={deal} file={files.find((file) => file.id === openId) ?? null} supplierCost={offer ? `${money(offer.unitPrice, offer.currency)} / MT` : "—"} onOpenOffer={onOpenOffer} /> : null}
    </div>
  );
}

function DocEditor({ deal, file, supplierCost, onOpenOffer }: { deal: DeskDeal; file: TradeFile | null; supplierCost: string; onOpenOffer: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!file) return null;
  const buyerDoc = file.id === "proforma" || file.id === "sales_contract";
  const order = file.id === "proforma" ? deal.pi?.order : file.id === "sales_contract" ? deal.salesContract?.order : null;
  if (file.id === "firm_offer") {
    return <section className="ds-card" style={{ padding: 16 }}><h2>Firm offer</h2><p style={{ marginTop: 8 }}>Edit and send the firm offer in Negotiation and firm offer.</p><button type="button" className="ds-btn" style={{ marginTop: 12 }} onClick={onOpenOffer}>Open firm offer</button></section>;
  }
  if (!file.href && !buyerDoc) {
    return <section className="ds-card" style={{ padding: 16 }}><h2>{file.title}</h2><p style={{ marginTop: 8 }}>This document is not on the trade yet.</p></section>;
  }
  if (file.group === "Supplier") {
    return (
      <section className="ds-card" style={{ padding: 16 }}>
        <h2>{file.title}</h2>
        <p style={{ marginTop: 8 }}>This document uses the supplier cost: {supplierCost}. Buyers do not see this price.</p>
        <p style={{ marginTop: 8 }}>Bank account ending {AQUIFERT_BANK.account.slice(-4)}.</p>
        {file.href ? <iframe title={file.title} className="ds-pdf" src={file.href} /> : null}
        <button type="button" className="ds-btn" style={{ marginTop: 12 }} disabled={pending} onClick={() => start(async () => {
          const result = await issueSupplierPackAction({ id: deal.id });
          if (!result.ok) { toast.error(result.message); return; }
          toast.success("Supplier pack emailed.");
          router.refresh();
        })}>Email supplier pack</button>
      </section>
    );
  }
  if (!order) return <section className="ds-card" style={{ padding: 16 }}><h2>{file.title}</h2><p style={{ marginTop: 8 }}>This document is not on the trade yet.</p></section>;
  return <OrderForm key={`${file.id}-${order.unit_price_usd ?? ""}`} deal={deal} file={file} initial={valuesFromPi(order)} pending={pending} start={start} />;
}

function OrderForm({ deal, file, initial, pending, start }: { deal: DeskDeal; file: TradeFile; initial: PiEditorValues; pending: boolean; start: (work: () => Promise<void>) => void }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const set = (key: keyof PiEditorValues, value: string) => setValues((prev) => ({ ...prev, [key]: value }));
  const save = file.id === "sales_contract" ? saveSalesContractDraftAction : savePiDraftAction;
  const send = file.id === "sales_contract" ? sendSalesContractAndSupplierPackAction : sendPiToBuyerAction;
  return (
    <section className="ds-card" style={{ padding: 16 }}>
      <h2>{file.title}</h2>
      <p style={{ marginTop: 6, color: "var(--ds-muted)" }}>Buyer documents show the buyer price only. Bank account ending {AQUIFERT_BANK.account.slice(-4)}.</p>
      <div className="ds-split" style={{ marginTop: 12 }}>
        <div className="ds-stack">
          {([
            ["buyerName", "Buyer"],
            ["buyerEmail", "Email"],
            ["product", "Product"],
            ["specification", "Specification"],
            ["quantityMt", "Quantity MT"],
            ["unitPrice", "Buyer price / MT"],
            ["packing", "Packing"],
            ["incoterm", "Incoterm"],
            ["loadPort", "Load port"],
            ["dischargePort", "Discharge"],
            ["shipping", "Shipment window"],
          ] as const).map(([key, caption]) => (
            <label key={key} className="ds-field">{caption}<input value={values[key]} data-empty={key === "loadPort" && !values.loadPort.trim() ? "true" : undefined} style={key === "loadPort" && !values.loadPort.trim() ? { borderColor: "#E8873A" } : undefined} onChange={(event) => set(key, event.target.value)} /></label>
          ))}
          <label className="ds-field">Payment terms<textarea value={values.paymentTerms} onChange={(event) => set("paymentTerms", event.target.value)} /></label>
        </div>
        {file.href ? <iframe title={`${file.title} preview`} className="ds-pdf" src={`${file.href}?t=${encodeURIComponent(deal.updatedAt)}`} /> : <p>No PDF on file yet. Save to refresh it.</p>}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button type="button" className="ds-btn ds-btn-ghost" disabled={pending} onClick={() => start(async () => {
          const result = await save({ id: deal.id, values });
          if (!result.ok) { toast.error(result.message); return; }
          toast.success("Saved. The PDF will refresh.");
          router.refresh();
        })}>Save and refresh PDF</button>
        <button type="button" className="ds-btn" disabled={pending} onClick={() => start(async () => {
          const result = await send({ id: deal.id, values });
          if (!result.ok) { toast.error(result.message); return; }
          toast.success(file.id === "sales_contract" ? "Sales contract sent." : "Proforma sent.");
          router.refresh();
        })}>{fileReady(file.status) ? "Send again" : "Send to buyer"}</button>
      </div>
    </section>
  );
}
