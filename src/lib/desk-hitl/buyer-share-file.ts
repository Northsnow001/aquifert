import "server-only";

import { buyerShown } from "@/lib/desk-hitl/buyer-share";
import { readFoAttachmentFile } from "@/lib/desk-hitl/fo-pack";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { ensureAquifertCertificate } from "@/lib/desk-hitl/supplier-intake-store";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { readLibraryFile } from "@/lib/data/files";
import { buyerDocumentFromDeal, firmOfferDraftFromDeal, salesContractDraftFromDeal } from "@/lib/firm-order/from-deal";
import { buildFirmOrderPdf, firmOrderFilename } from "@/lib/firm-order/pdf";

export async function readBuyerShare(deal: DeskDeal, docId: string): Promise<{ filename: string; content: Buffer; contentType: string } | null> {
  if (!buyerShown(deal, docId)) return null;
  const copy = deal.aquifertCopies?.find((item) => item.docId === docId);
  if (copy) {
    const bytes = await readLibraryFile({ id: copy.fileId, storedName: copy.filename });
    if (bytes) return { filename: copy.filename, content: bytes, contentType: copy.contentType || "application/pdf" };
  }
  if (docId === "coa" || docId === "tds" || docId === "final_coa" || docId === "final_tds") {
    const offer = selectedOffer(deal);
    if (!offer) return null;
    const bytes = await ensureAquifertCertificate(deal, offer, docId);
    if (!bytes) return null;
    const label = docId === "final_coa" ? "FINAL_COA" : docId === "final_tds" ? "FINAL_TDS" : docId === "coa" ? "COA" : "TDS";
    return { filename: `aquifert-${label}.pdf`, content: Buffer.from(bytes), contentType: "application/pdf" };
  }
  const manual = deal.manualFiles?.find((file) => file.docId === docId);
  const supplierOriginal = ["coa", "tds", "final_coa", "final_tds", "packing_list", "commercial_invoice", "coo", "draft_bl", "draft_coa", "draft_coo", "phytosanitary", "declarations", "free_export", "quality_certificate", "quantity_certificate", "original_coa", "original_bl", "supplier_sales_contract", "supplier_proforma", "proforma"].includes(docId);
  if (manual && !supplierOriginal) {
    const bytes = await readLibraryFile({ id: manual.fileId, storedName: manual.filename });
    if (!bytes) return null;
    return { filename: manual.filename, content: bytes, contentType: manual.contentType || "application/pdf" };
  }
  const packed = deal.foPack?.attachments.find((file) => file.id === docId);
  if (packed) {
    const bytes = await readFoAttachmentFile(packed);
    if (!bytes) return null;
    return { filename: packed.filename, content: bytes, contentType: packed.contentType || "application/pdf" };
  }
  const photo = selectedOffer(deal)?.documents?.photos?.find((item) => item.fileId === docId || `photo-${item.filename}` === docId);
  if (photo?.fileId) {
    const bytes = await readLibraryFile({ id: photo.fileId, storedName: photo.filename });
    if (!bytes) return null;
    const lower = photo.filename.toLowerCase();
    const contentType = lower.endsWith(".png") ? "image/png" : lower.endsWith(".webp") ? "image/webp" : lower.endsWith(".gif") ? "image/gif" : "image/jpeg";
    return { filename: photo.filename, content: bytes, contentType };
  }
  const order =
    docId === "proforma" ? (deal.pi?.order ?? buyerDocumentFromDeal(deal, "proforma"))
    : docId === "firm_offer" ? firmOfferDraftFromDeal(deal)
    : docId === "sales_contract" ? salesContractDraftFromDeal(deal)
    : docId === "commercial_invoice" ? buyerDocumentFromDeal(deal, "proforma")
    : null;
  if (!order) return null;
  const bytes = await buildFirmOrderPdf(order, docId === "commercial_invoice" ? "COMMERCIAL INVOICE" : undefined);
  return { filename: firmOrderFilename(order), content: Buffer.from(bytes), contentType: "application/pdf" };
}
