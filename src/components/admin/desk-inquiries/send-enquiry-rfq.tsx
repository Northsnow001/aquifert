"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sendThreadRfq } from "@/app/admin/(console)/desk/email/actions";
import { btnPrimary } from "@/components/admin/ui";

export function SendEnquiryRfq({ threadId, enquiryRef, rfqNote }: { threadId: string; enquiryRef: string; rfqNote: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState(rfqNote);
  const [ref, setRef] = useState(enquiryRef);
  return (
    <div className="border-b border-border px-5 py-4">
      <button
        type="button"
        className={btnPrimary}
        disabled={pending}
        onClick={() => {
          start(async () => {
            const data = new FormData();
            data.set("threadId", threadId);
            const result = await sendThreadRfq(data);
            setNote(result?.note || "The RFQ could not be sent.");
            if (result?.requestId) setRef(result.requestId);
            router.refresh();
          });
        }}
      >
        {pending ? "Sending RFQ…" : "Send RFQ to suppliers"}
      </button>
      <p className="mt-2 text-[12px] leading-relaxed text-dim">This creates the RFQ number, emails the buyer the request summary, and asks the suppliers who offer this product by email, WeChat and WhatsApp. The buyer is not named to suppliers, and no price is sent.</p>
      {note ? <p className="mt-2 text-[12.5px] leading-relaxed text-ink">{note}</p> : null}
      {ref && /rfq#?\s*\d+/i.test(ref) ? (
        <p className="mt-2 text-[12.5px] leading-relaxed text-ink">
          Filed as {ref}.{" "}
          <Link href="/admin/desk/inquiries" className="font-semibold text-ink underline">Open Enquiries</Link>
        </p>
      ) : null}
    </div>
  );
}
