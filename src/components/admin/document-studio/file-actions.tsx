"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { sendToDocumentStudioAction } from "@/app/admin/(console)/desk/studio/actions";

export function CertificateFileActions({
  dealId,
  offerId,
  slot,
  compact = false,
  original = false,
}: {
  dealId: string;
  offerId: string;
  slot: "coa" | "tds";
  compact?: boolean;
  original?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const href = original
    ? `/admin/desk/${dealId}/supply-file/${offerId}/${slot}`
    : `/admin/desk/${dealId}/supply-file/${offerId}/${slot}?brand=aquifert`;
  const download = original ? `${href}?download=1` : `${href}&download=1`;
  const link = compact ? "text-[12px] font-semibold text-[#1f7a4d]" : "rounded-full border border-line px-2.5 py-1 text-xs font-semibold";
  return (
    <span className="flex flex-wrap items-center gap-2">
      <a href={download} className={link}>
        Download
      </a>
      <a href={href} target="_blank" rel="noreferrer" className={link}>
        View
      </a>
      <button
        type="button"
        disabled={pending}
        className={link}
        onClick={() =>
          start(async () => {
            const result = await sendToDocumentStudioAction({ dealId, offerId, slot });
            if (!result.ok) {
              toast.error(result.message);
              return;
            }
            router.push(`/admin/desk/studio/${result.id}`);
          })
        }
      >
        {pending ? "Sending…" : "Send to Document Studio"}
      </button>
    </span>
  );
}
