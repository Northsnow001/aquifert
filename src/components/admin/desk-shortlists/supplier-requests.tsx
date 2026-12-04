"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { emailSupplierRequestAction } from "@/app/admin/(console)/desk/actions";
import { answerFor, fieldValue, fileHref, firmOfferGaps, formPath, missingLabels, SLOT_LABEL, SLOT_TEMPLATE, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import type { DeskDeal, DeskOffer, SupplierAnswer } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";

const QUALITY: QualitySlot[] = ["coa", "tds", "photos"];

function statusOf(offer: DeskOffer, slot: QualitySlot | "firm_offer", asked: boolean) {
  if (answerFor(offer, slot) || (slot !== "firm_offer" && slot !== "photos" && offer.documents?.[slot]) || (slot === "photos" && offer.documents?.photos?.length) || (slot === "firm_offer" && offer.documents?.firmOffer)) {
    return "Received";
  }
  return asked ? "Requested" : "Missing";
}

export function SupplierRequests({ deal, offer }: { deal: DeskDeal; offer: DeskOffer }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState(offer.supplierEmail || "");
  const quality = offer.qualityRequest;
  const firm = offer.firmOfferRequest;
  const needsEmail = !email.includes("@") && !offer.supplierEmail?.includes("@");

  const send = (kind: "quality" | "firm_offer", again = false) => {
    if (needsEmail) {
      toast.error("Add the supplier email first.");
      return;
    }
    start(async () => {
      const result = await emailSupplierRequestAction({ id: deal.id, offerId: offer.id, kind, again, email });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  };

  const copy = (token: string) => {
    const url = `${window.location.origin}${formPath(token)}`;
    void navigator.clipboard.writeText(url).then(
      () => toast.success("Form link copied."),
      () => toast.error("Could not copy the link."),
    );
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div>
        <p style={{ margin: "0 0 6px", fontSize: 13, color: "var(--ds-muted, #5c6b73)" }}>COA, TDS and product photos go in one email. The supplier uploads each one on the form.</p>
        {needsEmail ? (
          <label style={{ display: "grid", gap: 4, maxWidth: 320, fontSize: 13, fontWeight: 700 }}>
            Supplier email
            <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@mill.com" style={{ fontWeight: 500, minHeight: 36, borderRadius: 8, border: "1px solid #d7dde3", padding: "0 10px" }} />
          </label>
        ) : (
          <p style={{ margin: 0, fontSize: 13 }}>To {offer.supplierName} &lt;{quality?.sentTo || firm?.sentTo || offer.supplierEmail || email}&gt;</p>
        )}
        <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0 }}>
          {QUALITY.map((slot) => (
            <li key={slot} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderTop: "1px solid var(--ds-line-soft, #e6ebe8)" }}>
              <span>{SLOT_LABEL[slot]}</span>
              <strong>{statusOf(offer, slot, Boolean(quality))}</strong>
            </li>
          ))}
        </ul>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          <button type="button" disabled={pending || Boolean(quality)} onClick={() => send("quality")} style={btn}>
            {quality ? "Form emailed" : "Email COA, TDS and photos"}
          </button>
          {quality ? (
            <button type="button" disabled={pending} onClick={() => send("quality", true)} style={btn}>
              Send again
            </button>
          ) : null}
          {quality ? (
            <button type="button" disabled={pending} onClick={() => copy(quality.token)} style={btn}>
              Copy form link
            </button>
          ) : null}
        </div>
        {quality?.round === 2 ? <p style={{ margin: "8px 0 0", fontSize: 13 }}>The same link was sent again. The next upload appears on Trade execution.</p> : null}
      </div>
      <div>
        <p style={{ margin: "0 0 6px", fontSize: 13, color: "var(--ds-muted, #5c6b73)" }}>The firm offer is a separate email and a separate form.</p>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderTop: "1px solid var(--ds-line-soft, #e6ebe8)" }}>
          <span>Firm offer</span>
          <strong>{statusOf(offer, "firm_offer", Boolean(firm))}</strong>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" disabled={pending || Boolean(firm)} onClick={() => send("firm_offer")} style={btn}>
            {firm ? "Firm offer form emailed" : "Email firm offer form"}
          </button>
          {firm ? (
            <button type="button" disabled={pending} onClick={() => send("firm_offer", true)} style={btn}>
              Send again
            </button>
          ) : null}
          {firm ? (
            <button type="button" disabled={pending} onClick={() => copy(firm.token)} style={btn}>
              Copy firm offer link
            </button>
          ) : null}
        </div>
        {firm?.round === 2 ? <p style={{ margin: "8px 0 0", fontSize: 13 }}>The same firm-offer link was sent again. The next upload appears on Trade execution.</p> : null}
      </div>
      <SupplierReplyBoard deal={deal} offer={offer} />
    </div>
  );
}

export function SupplierReplyBoard({ deal, offer, onlyExecution = false }: { deal: DeskDeal; offer: DeskOffer | null; onlyExecution?: boolean }) {
  if (!offer) return null;
  const slots: Array<QualitySlot | "firm_offer"> = [...QUALITY, "firm_offer"];
  const rows = slots.flatMap((slot) => {
    const answer = answerFor(offer, slot);
    if (!answer) return [];
    if (onlyExecution && answer.destination !== "trade_execution") return [];
    return [{ slot, answer }];
  });
  if (rows.length === 0) return null;
  return (
    <div style={{ display: "grid", gap: 18 }}>
      {rows.map(({ slot, answer }) => (
        <ReplyColumns key={slot} deal={deal} offer={offer} slot={slot} answer={answer} />
      ))}
    </div>
  );
}

function ReplyColumns({ deal, offer, slot, answer }: { deal: DeskDeal; offer: DeskOffer; slot: QualitySlot | "firm_offer"; answer: SupplierAnswer }) {
  const gaps = slot === "firm_offer" ? firmOfferGaps(deal, answer) : missingLabels(slot, answer);
  const template = SLOT_TEMPLATE[slot];
  return (
    <section>
      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{SLOT_LABEL[slot]}</h3>
      <p style={{ margin: "0 0 10px", fontSize: 13, color: "#5c6b73" }}>
        {answer.destination === "trade_execution" ? `On Trade execution · ${displayRfqCode(deal.requestId)}` : "On this Closed Trade record"}
        {answer.destination === "trade_execution" ? <a href={`/admin/desk/execution/${deal.id}`} style={{ marginLeft: 8 }}>Open Trade execution</a> : null}
      </p>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <article style={paper}>
          <p style={eyebrow}>Supplier response</p>
          <dl style={{ margin: 0 }}>
            {answer.fields.map((field) => (
              <div key={field.label} style={row}>
                <dt style={dt}>{field.label}</dt>
                <dd style={{ margin: 0 }}>{field.value}</dd>
              </div>
            ))}
          </dl>
          {answer.note ? <p style={{ margin: "10px 0 0", fontSize: 13 }}>{answer.note}</p> : null}
          <p style={{ margin: "12px 0 0" }}>
            <a href={fileHref(deal.id, offer.id, slot)}>{answer.filename}</a>
          </p>
        </article>
        <article style={{ ...paper, border: "1.5px solid #9FC9AE" }}>
          <p style={{ ...eyebrow, color: "#0E5B45" }}>Template</p>
          <dl style={{ margin: 0 }}>
            {template.map((label) => {
              const value = fieldValue(answer, label);
              return (
                <div key={label} style={{ ...row, background: value ? "transparent" : "#F6F5F1" }}>
                  <dt style={dt}>{label}</dt>
                  <dd style={{ margin: 0 }}>{value || "—"}</dd>
                </div>
              );
            })}
          </dl>
        </article>
        <article style={paper}>
          <p style={eyebrow}>Missing</p>
          {gaps.length === 0 ? <p style={{ margin: 0 }}>Nothing missing. The response covers the template.</p> : (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {gaps.map((gap) => <li key={gap}>{gap}</li>)}
            </ul>
          )}
        </article>
      </div>
    </section>
  );
}

const btn: CSSProperties = { minHeight: 36, borderRadius: 8, border: "1px solid #d7dde3", background: "#fff", padding: "0 12px", fontWeight: 700, cursor: "pointer" };
const paper: CSSProperties = { background: "#fff", border: "1px solid #e4e2d9", borderRadius: 12, padding: 14, minHeight: 180 };
const eyebrow: CSSProperties = { margin: "0 0 8px", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#5c6b73" };
const row: CSSProperties = { display: "grid", gridTemplateColumns: "110px 1fr", gap: 8, padding: "3px 0" };
const dt: CSSProperties = { fontSize: 11, fontWeight: 800 };
