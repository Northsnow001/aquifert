"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { submitSupplierForm } from "@/app/supply/actions";
import { SLOT_LABEL, SLOT_TEMPLATE, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";

type Slot = QualitySlot | "firm_offer";

export function SupplierForm({
  token,
  kind,
  product,
  reference,
  quantity,
  received,
}: {
  token: string;
  kind: "quality" | "firm_offer";
  product: string;
  reference: string;
  quantity: string;
  received: Slot[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const slots: Slot[] = kind === "quality" ? ["coa", "tds", "photos"] : ["firm_offer"];

  return (
    <form
      style={{ display: "grid", gap: 22 }}
      onSubmit={(event) => {
        event.preventDefault();
        const body = new FormData(event.currentTarget);
        body.set("token", token);
        start(async () => {
          const result = await submitSupplierForm(body);
          setNote(result.message);
          if (result.ok) router.refresh();
        });
      }}
    >
      <p style={{ margin: 0, color: "#3d4a44" }}>
        {reference} · {product}
        {quantity ? ` · ${quantity}` : ""}. Upload what you have. This link stays the same if we ask again.
      </p>
      {slots.map((slot) => (
        <fieldset key={slot} style={{ border: "1px solid #e4e2d9", borderRadius: 12, padding: 16 }}>
          <legend style={{ fontWeight: 800, padding: "0 6px" }}>{SLOT_LABEL[slot]}</legend>
          {received.includes(slot) ? <p style={{ margin: "0 0 10px", color: "#0E5B45" }}>Already received. Upload again only to replace it.</p> : null}
          <label style={field}>
            File
            <input name={slot} type="file" accept={slot === "photos" ? "image/jpeg,image/png,image/webp,image/gif,application/pdf" : "application/pdf,image/jpeg,image/png,image/webp"} />
          </label>
          {SLOT_TEMPLATE[slot].map((label) => {
            const starting = label === "Product" ? product : label === "Quantity" || label === "Quantity MT" ? quantity.replace(" MT", "") : "";
            const long = label === "Results" || label === "Composition" || label === "Payment terms";
            return (
              <label key={label} style={field}>
                {label}
                {long ? <textarea name={`${slot}:${label}`} rows={3} defaultValue={starting} style={input} /> : <input name={`${slot}:${label}`} defaultValue={starting} style={input} />}
              </label>
            );
          })}
          <label style={field}>
            Note
            <input name={`${slot}:note`} style={input} />
          </label>
        </fieldset>
      ))}
      <button type="submit" disabled={pending} style={{ minHeight: 44, border: 0, borderRadius: 10, background: "#0E5B45", color: "#fff", fontWeight: 800, cursor: "pointer" }}>
        {pending ? "Sending…" : "Send to Aquifert"}
      </button>
      {note ? <p role="status" style={{ margin: 0 }}>{note}</p> : null}
    </form>
  );
}

const field: CSSProperties = { display: "grid", gap: 4, marginTop: 10, fontSize: 14, fontWeight: 700 };
const input: CSSProperties = { fontWeight: 500, minHeight: 36, borderRadius: 8, border: "1px solid #d7dde3", padding: "6px 10px", font: "inherit" };
