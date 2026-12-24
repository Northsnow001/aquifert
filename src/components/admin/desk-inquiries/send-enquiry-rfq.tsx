"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { approveEnquiryRfq } from "@/app/admin/(console)/desk/email/actions";
import { btnGhost, btnPrimary, btnSecondary, input, textarea } from "@/components/admin/ui";
import type { EnquiryRfqFields } from "@/lib/email-enquiries/rfq-fields";
import { supplierRfqPreview } from "@/lib/email-enquiries/rfq-preview";

const FIELDS: { name: keyof EnquiryRfqFields; label: string }[] = [
  { name: "product", label: "Product" },
  { name: "specification", label: "Specification" },
  { name: "quantity", label: "Quantity" },
  { name: "packing", label: "Packing" },
  { name: "dischargePort", label: "Discharge port" },
  { name: "destination", label: "Destination" },
  { name: "incoterm", label: "Incoterm" },
  { name: "shipment", label: "Shipment" },
];

export function SendEnquiryRfq({
  threadId,
  enquiryRef,
  rfqNote,
  fields,
  buyerName,
  buyerEmail,
  company,
  subject,
  trigger = "send",
}: {
  threadId: string;
  enquiryRef: string;
  rfqNote: string;
  fields: EnquiryRfqFields;
  buyerName: string;
  buyerEmail: string;
  company: string;
  subject: string;
  trigger?: "send" | "hand";
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(fields);
  const [note, setNote] = useState(rfqNote);
  const [ref, setRef] = useState(enquiryRef);
  const filed = /rfq#?\s*\d+/i.test(ref);
  const preview = useMemo(() => supplierRfqPreview(draft), [draft]);
  const gap = !draft.product.trim() ? "Add the product before creating the RFQ." : !draft.quantity.trim() ? "Add the quantity before creating the RFQ." : "";

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pending) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pending]);

  function openReview() {
    setDraft(fields);
    setOpen(true);
  }

  return (
    <div className={trigger === "send" ? "border-b border-border px-5 py-4" : ""}>
      <button type="button" className={trigger === "hand" ? btnGhost : btnPrimary} disabled={pending} onClick={openReview}>
        {trigger === "hand" ? "Hand to the trade desk" : "Review RFQ to suppliers"}
      </button>
      {trigger === "send" ? (
        <p className="mt-2 text-[12px] leading-relaxed text-dim">Opens the RFQ and the captured details. Nothing is created or sent until you approve.</p>
      ) : null}
      {trigger === "send" && note ? <p className="mt-2 text-[12.5px] leading-relaxed text-ink">{note}</p> : null}
      {trigger === "send" && filed ? (
        <p className="mt-2 text-[12.5px] leading-relaxed text-ink">
          Filed as {ref}.{" "}
          <Link href="/admin/desk/inquiries" className="font-semibold text-ink underline">Open Enquiries</Link>
        </p>
      ) : null}
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setOpen(false); }}>
          <section className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-[0_24px_60px_-28px_rgb(16_38_59/0.55)]" role="dialog" aria-modal="true" aria-labelledby={`${threadId}-rfq-title`}>
            <div className="border-b border-border px-5 py-4">
              <h2 id={`${threadId}-rfq-title`} className="text-[16px] font-semibold text-ink">Review the RFQ before it is created</h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-mid">Edit any captured field. The supplier letter updates as you type. The RFQ number, the buyer email, and the supplier requests happen only after you approve.</p>
            </div>
            <div className="grid gap-4 overflow-y-auto px-5 py-4 md:grid-cols-2">
              <div className="space-y-3">
                <p className="text-[12px] font-semibold text-dim">Captured from the email</p>
                <p className="text-[13px] text-ink">{buyerName || "Buyer"} · {buyerEmail}</p>
                {company ? <p className="text-[13px] text-ink">{company}</p> : null}
                <p className="text-[13px] text-mid">{subject}</p>
                <p className="text-[12px] leading-relaxed text-dim">The buyer is not named on the supplier RFQ, and no price is sent.</p>
                {FIELDS.map((field) => (
                  <label key={field.name} className="block text-[12px] text-dim">
                    {field.label}
                    <input
                      className={`${input} mt-1`}
                      value={draft[field.name]}
                      onChange={(event) => setDraft((current) => ({ ...current, [field.name]: event.target.value }))}
                    />
                  </label>
                ))}
              </div>
              <div>
                <p className="text-[12px] font-semibold text-dim">RFQ to suppliers</p>
                <textarea readOnly value={preview} rows={18} className={`${textarea} mt-2 font-mono text-[12.5px]`} aria-label="RFQ to suppliers" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-4">
              <button
                type="button"
                className={btnPrimary}
                disabled={pending || Boolean(gap)}
                onClick={() => {
                  start(async () => {
                    const result = await approveEnquiryRfq({ threadId, fields: draft });
                    setNote(result?.note || "The RFQ could not be created.");
                    if (result?.requestId) setRef(result.requestId);
                    if (result?.ok) setOpen(false);
                    router.refresh();
                  });
                }}
              >
                {pending ? "Creating RFQ…" : filed ? "Approve and send RFQ" : "Approve and create RFQ"}
              </button>
              <button type="button" className={btnSecondary} disabled={pending} onClick={() => setOpen(false)}>Cancel</button>
              {gap ? <p className="text-[12.5px] text-mid">{gap}</p> : null}
              {note && open ? <p className="w-full text-[12.5px] text-ink">{note}</p> : null}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
