import type { DeskDeal, DeskOffer, SupplierAnswer } from "@/lib/desk-hitl/types";

export const QUALITY_SLOTS = ["coa", "tds", "photos"] as const;
export type QualitySlot = (typeof QUALITY_SLOTS)[number];
export type IntakeKind = "quality" | "firm_offer";

export const SLOT_LABEL: Record<QualitySlot | "firm_offer", string> = {
  coa: "Certificate of analysis",
  tds: "Technical data sheet",
  photos: "Product photos",
  firm_offer: "Firm offer",
};

/** Names the supplier sees on the form link. */
export const FORM_SLOT_LABEL: Record<QualitySlot | "firm_offer", string> = {
  ...SLOT_LABEL,
  coa: "COA - Typical",
  tds: "TDS - Typical",
};

/** What a complete document contains. The right-hand column is whatever the supplier left blank. */
export const SLOT_TEMPLATE: Record<QualitySlot | "firm_offer", string[]> = {
  coa: ["Product", "Batch", "Quantity", "Sampled", "Origin", "Laboratory", "Results"],
  tds: ["Product", "Grade", "Appearance", "Composition", "Packing"],
  photos: ["What the photo shows", "Packing visible", "Label visible"],
  firm_offer: ["Product", "Quantity MT", "Unit price", "Currency", "Incoterm", "Load port", "Packing", "Shipment window", "Payment terms", "Validity"],
};

export function answerFor(offer: DeskOffer, slot: QualitySlot | "firm_offer"): SupplierAnswer | null {
  if (slot === "firm_offer") return offer.firmOfferAnswer ?? null;
  return offer.qualityAnswers?.[slot] ?? null;
}

export function fieldValue(answer: SupplierAnswer | null, label: string) {
  return answer?.fields.find((field) => field.label === label)?.value.trim() ?? "";
}

export function missingLabels(slot: QualitySlot | "firm_offer", answer: SupplierAnswer | null) {
  return SLOT_TEMPLATE[slot].filter((label) => !fieldValue(answer, label));
}

/** Extra gaps a firm offer can have against the enquiry. Never compares the supplier price with the buyer price. */
export function firmOfferGaps(deal: DeskDeal, answer: SupplierAnswer | null) {
  const missing = missingLabels("firm_offer", answer);
  const product = fieldValue(answer, "Product");
  const quantity = fieldValue(answer, "Quantity MT");
  const expectedProduct = deal.product.trim();
  const expectedQty = deal.quantityMt;
  if (product && expectedProduct && !product.toLowerCase().includes(expectedProduct.toLowerCase()) && !expectedProduct.toLowerCase().includes(product.toLowerCase())) {
    missing.push(`Product does not match the enquiry (${expectedProduct}).`);
  }
  const qty = Number(quantity.replace(/,/g, ""));
  if (quantity && expectedQty && Number.isFinite(qty) && Math.abs(qty - expectedQty) > Math.max(1, expectedQty * 0.01)) {
    missing.push(`Quantity does not match the enquiry (${expectedQty} MT).`);
  }
  return missing;
}

export function fileHref(dealId: string, offerId: string, slot: QualitySlot | "firm_offer") {
  const kind = slot === "firm_offer" ? "firm-offer" : slot;
  return `/admin/desk/${dealId}/supply-file/${offerId}/${kind}`;
}

export function formPath(token: string) {
  return `/supply/${token}`;
}

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const IMAGE_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

/** Browsers often leave the type blank for a .docx. The file name fills that in. */
export function resolveUploadType(filename: string, reported: string) {
  const type = reported.trim().toLowerCase().split(";")[0]?.trim() ?? "";
  if (type === "application/pdf" || type === DOCX_MIME || type.startsWith("image/")) return type;
  const ext = filename.trim().toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return "application/pdf";
  if (ext === "docx") return DOCX_MIME;
  return IMAGE_BY_EXT[ext] ?? type;
}

export function uploadAllowed(slot: QualitySlot | "firm_offer", contentType: string) {
  if (slot === "photos") return contentType.startsWith("image/") || contentType === "application/pdf";
  if (slot === "coa" || slot === "tds") return contentType === "application/pdf" || contentType === DOCX_MIME || contentType.startsWith("image/");
  return contentType === "application/pdf" || contentType.startsWith("image/");
}

export function uploadTypeError(slot: QualitySlot | "firm_offer") {
  if (slot === "photos") return "Product photos should be an image or a PDF.";
  if (slot === "coa" || slot === "tds") return "Use a PDF, a Word document (.docx), or an image.";
  return "Use a PDF or an image (JPG, PNG, WebP, GIF).";
}

/** The WeChat openid on the suppliers table for this email. Names are not used. */
export function supplierOpenIdForEmail(rows: { email: string; wechatOpenid?: string | null }[], email: string) {
  const want = email.trim().toLowerCase();
  if (!want.includes("@")) return "";
  const hit = rows.find((row) => row.email.trim().toLowerCase() === want && row.wechatOpenid?.trim());
  return hit?.wechatOpenid?.trim() ?? "";
}

/** The form link as a WeChat message. The same link as the email. No buyer price. */
export function supplierFormWechatText(input: { kind: IntakeKind; again: boolean; reference: string; product: string; url: string }) {
  const ask = input.kind === "quality"
    ? `Please upload ${FORM_SLOT_LABEL.coa}, ${FORM_SLOT_LABEL.tds} and the product photos for ${input.product} on this form.`
    : `Please upload your firm offer for ${input.product} on this form.`;
  const lines = [`Aquifert — ${input.reference}`, ask];
  if (input.again) lines.push("This is the same link as before.");
  lines.push(input.url);
  return lines.join("\n");
}
