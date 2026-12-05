"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitSupplierForm } from "@/app/supply/actions";
import { SLOT_LABEL, SLOT_TEMPLATE, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";

type Slot = QualitySlot | "firm_offer";

const HINT: Record<Slot, string> = {
  coa: "The laboratory certificate for this cargo.",
  tds: "The technical specification for the product.",
  photos: "A clear photo of the product, the packing and the label.",
  firm_offer: "Your firm price and terms, with the offer file attached.",
};

export function SupplierForm({
  token,
  kind,
  product,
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
  const [done, setDone] = useState<string[] | null>(null);
  const slots: Slot[] = kind === "quality" ? ["coa", "tds", "photos"] : ["firm_offer"];

  if (done) {
    return (
      <div className="px-2 py-8 text-center sm:py-14" role="status">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-green-soft text-3xl text-green-text" aria-hidden="true">✓</span>
        <h2 className="mt-5 font-serif text-3xl text-navy-900">Received</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-2">Aquifert has what you sent. You can close this page.</p>
        <ul className="mx-auto mt-6 max-w-sm divide-y divide-line-soft rounded-2xl border border-line bg-white text-left">
          {done.map((name) => (
            <li key={name} className="flex items-center justify-between px-4 py-3 text-sm font-semibold text-navy-900">
              {name}
              <span className="text-xs font-bold text-green-text">Sent</span>
            </li>
          ))}
        </ul>
        <button type="button" className="mt-6 text-sm font-bold text-navy-700 underline-offset-2 hover:underline" onClick={() => { setDone(null); router.refresh(); }}>
          Send another file on this link
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const body = new FormData(event.currentTarget);
        body.set("token", token);
        start(async () => {
          const result = await submitSupplierForm(body);
          if (!result.ok) {
            setNote(result.message);
            return;
          }
          setNote("");
          setDone(result.received);
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }}
    >
      {slots.map((slot, index) => (
        <section key={slot} className="rounded-2xl border border-line bg-surface-muted p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-800 text-sm font-bold text-white">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-navy-900">{SLOT_LABEL[slot]}</h2>
                {received.includes(slot) ? <span className="rounded-full bg-green-soft px-2 py-0.5 text-[11px] font-bold text-green-text">Received</span> : null}
              </div>
              <p className="mt-1 text-sm text-ink-muted">{HINT[slot]}</p>
            </div>
          </div>
          <label className="mt-4 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-line-strong bg-white px-4 py-5 text-center">
            <span className="text-sm font-bold text-navy-800">Choose a file</span>
            <span className="mt-1 text-xs text-ink-subtle">{slot === "photos" ? "Image or PDF, up to 4 MB" : "PDF or image, up to 4 MB"}</span>
            <input
              name={slot}
              type="file"
              accept={slot === "photos" ? "image/jpeg,image/png,image/webp,image/gif,application/pdf" : "application/pdf,image/jpeg,image/png,image/webp"}
              className="mt-3 max-w-full text-xs text-ink-2 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-navy-800"
            />
          </label>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {SLOT_TEMPLATE[slot].map((label) => {
              const starting = label === "Product" ? product : label === "Quantity" || label === "Quantity MT" ? quantity : "";
              const long = label === "Results" || label === "Composition" || label === "Payment terms";
              return (
                <label key={label} className={long ? "grid gap-1.5 text-xs font-bold text-ink-muted sm:col-span-2" : "grid gap-1.5 text-xs font-bold text-ink-muted"}>
                  {label}
                  {long ? (
                    <textarea name={`${slot}:${label}`} rows={3} defaultValue={starting} className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-medium text-navy-900 outline-none focus:border-navy-400" />
                  ) : (
                    <input name={`${slot}:${label}`} defaultValue={starting} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-medium text-navy-900 outline-none focus:border-navy-400" />
                  )}
                </label>
              );
            })}
            <label className="grid gap-1.5 text-xs font-bold text-ink-muted sm:col-span-2">
              Note, if you have one
              <input name={`${slot}:note`} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-medium text-navy-900 outline-none focus:border-navy-400" />
            </label>
          </div>
        </section>
      ))}
      <button type="submit" disabled={pending} className="min-h-12 rounded-xl bg-navy-800 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-60">
        {pending ? "Sending…" : "Send to Aquifert"}
      </button>
      {note ? <p role="alert" className="rounded-xl bg-red-soft px-4 py-3 text-sm text-red-text">{note}</p> : <p className="text-center text-xs text-ink-subtle">You can leave a document for later and come back to this same link.</p>}
    </form>
  );
}
