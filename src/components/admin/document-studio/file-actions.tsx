"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { sendToDocumentStudioAction } from "@/app/admin/(console)/desk/studio/actions";
import { SupplierFileViewer, type SupplierViewFile } from "@/components/admin/document-studio/file-viewer";
import { fileHref, uploadContentType } from "@/lib/desk-hitl/supplier-intake";
import { shownFileName } from "@/lib/desk-hitl/photo-name";
import type { DeskOffer } from "@/lib/desk-hitl/types";

function downloadHref(href: string) {
  return href.includes("?") ? `${href}&download=1` : `${href}?download=1`;
}

function photoFiles(dealId: string, offer: DeskOffer): SupplierViewFile[] {
  const stored = offer.documents?.photos ?? [];
  if (stored.length) {
    return stored.map((photo) => ({
      href: photo.href || fileHref(dealId, offer.id, "photos"),
      filename: shownFileName(photo),
      contentType: uploadContentType(photo.filename),
    }));
  }
  const answer = offer.qualityAnswers?.photos;
  if (!answer) return [];
  return [{ href: fileHref(dealId, offer.id, "photos"), filename: answer.filename, contentType: answer.contentType }];
}

export function CertificateFileActions({
  dealId,
  offerId,
  slot,
  compact = false,
  original = false,
  filename,
  contentType,
}: {
  dealId: string;
  offerId: string;
  slot: "coa" | "tds";
  compact?: boolean;
  original?: boolean;
  filename?: string;
  contentType?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const href = original
    ? `/admin/desk/${dealId}/supply-file/${offerId}/${slot}`
    : `/admin/desk/${dealId}/supply-file/${offerId}/${slot}?brand=aquifert`;
  const download = original ? `${href}?download=1` : `${href}&download=1`;
  const link = compact ? "text-[12px] font-semibold text-[#1f7a4d]" : "rounded-full border border-line px-2.5 py-1 text-xs font-semibold";
  const title = original
    ? slot === "coa"
      ? "Supplier original certificate of analysis"
      : "Supplier original technical data sheet"
    : slot === "coa"
      ? "Certificate of analysis"
      : "Technical data sheet";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {original ? <span className="text-xs font-semibold text-ink-muted">Supplier original</span> : null}
      <a href={download} className={link}>
        Download
      </a>
      <button type="button" className={link} onClick={() => setOpen(true)}>
        View
      </button>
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
      {open ? (
        <SupplierFileViewer
          title={title}
          files={[{ href, filename: filename || `${title}.pdf`, contentType: contentType || "application/pdf" }]}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

export function BuyerCopyActions({
  dealId,
  slot,
}: {
  dealId: string;
  slot: "coa" | "tds";
}) {
  const [open, setOpen] = useState(false);
  const href = `/admin/desk/${dealId}/aquifert-copy/${slot}`;
  const link = "rounded-full border border-line px-2.5 py-1 text-xs font-semibold";
  const title = slot === "coa" ? "Buyer copy of the certificate of analysis" : "Buyer copy of the technical data sheet";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold text-ink-muted">Buyer copy</span>
      <a href={`${href}?download=1`} className={link}>
        Download
      </a>
      <button type="button" className={link} onClick={() => setOpen(true)}>
        View
      </button>
      {open ? <SupplierFileViewer title={title} files={[{ href, filename: `${title}.pdf`, contentType: "application/pdf" }]} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

export function ProductPhotoActions({
  dealId,
  offer,
  compact = false,
}: {
  dealId: string;
  offer: DeskOffer;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const files = photoFiles(dealId, offer);
  const link = compact ? "text-[12px] font-semibold text-[#1f7a4d]" : "rounded-full border border-line px-2.5 py-1 text-xs font-semibold";
  if (!files.length) return null;
  const first = files[0];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={downloadHref(first.href)} className={link}>
        Download
      </a>
      <button type="button" className={link} onClick={() => setOpen(true)}>
        View
      </button>
      {open ? <SupplierFileViewer title="Product photos" files={files} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}
