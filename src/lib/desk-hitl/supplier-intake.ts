import type { DeskDeal, DeskOffer, SupplierAnswer, SupplierRequestLink } from "@/lib/desk-hitl/types";

export const QUALITY_SLOTS = ["coa", "tds", "photos"] as const;
export type QualitySlot = (typeof QUALITY_SLOTS)[number];
export const FINAL_SLOTS = ["final_coa", "final_tds"] as const;
export type FinalSlot = (typeof FINAL_SLOTS)[number];
export type IntakeKind = "quality" | "firm_offer" | "final_quality";
export type IntakeSlot = QualitySlot | FinalSlot | "firm_offer";

export const SLOT_LABEL: Record<IntakeSlot, string> = {
  coa: "Certificate of analysis",
  tds: "Technical data sheet",
  photos: "Product photos",
  firm_offer: "Firm offer",
  final_coa: "Final COA",
  final_tds: "Final TDS",
};

/** Names the supplier sees on the form link. */
export const FORM_SLOT_LABEL: Record<IntakeSlot, string> = {
  ...SLOT_LABEL,
  coa: "COA - Typical",
  tds: "TDS - Typical",
  final_coa: "Final COA",
  final_tds: "Final TDS",
};

/** What a complete document contains. The right-hand column is whatever the supplier left blank. */
export const SLOT_TEMPLATE: Record<IntakeSlot, string[]> = {
  coa: ["Product", "Batch", "Quantity", "Sampled", "Origin", "Laboratory", "Results"],
  tds: ["Product", "Grade", "Appearance", "Composition", "Packing"],
  photos: ["What the photo shows", "Packing visible", "Label visible"],
  firm_offer: ["Product", "Quantity MT", "Unit price", "Currency", "Incoterm", "Load port", "Packing", "Shipment window", "Payment terms", "Validity"],
  final_coa: ["Product", "Batch", "Quantity", "Sampled", "Origin", "Laboratory", "Results"],
  final_tds: ["Product", "Grade", "Appearance", "Composition", "Packing"],
};

export function answerFor(offer: DeskOffer, slot: IntakeSlot): SupplierAnswer | null {
  if (slot === "firm_offer") return offer.firmOfferAnswer ?? null;
  if (slot === "final_coa" || slot === "final_tds") return offer.finalQualityAnswers?.[slot] ?? null;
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

export function fileHref(dealId: string, offerId: string, slot: IntakeSlot) {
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

export function uploadAllowed(slot: IntakeSlot, contentType: string) {
  if (slot === "photos") return contentType.startsWith("image/") || contentType === "application/pdf";
  if (slot === "coa" || slot === "tds" || slot === "final_coa" || slot === "final_tds") return contentType === "application/pdf" || contentType === DOCX_MIME || contentType.startsWith("image/");
  return contentType === "application/pdf" || contentType.startsWith("image/");
}

export function uploadTypeError(slot: IntakeSlot) {
  if (slot === "photos") return "Product photos should be an image or a PDF.";
  if (slot === "coa" || slot === "tds" || slot === "final_coa" || slot === "final_tds") return "Use a PDF, a Word document (.docx), or an image.";
  return "Use a PDF or an image (JPG, PNG, WebP, GIF).";
}

/** The stored file name is enough to show the upload again when the trade record lost it. */
export function uploadContentType(filename: string) {
  return resolveUploadType(filename, "") || "application/pdf";
}

/** A certificate review belongs to the upload that was read. A newer file stays as the supplier sent it. */
export function sameSupplierUpload(live: SupplierAnswer | null, seen: Pick<SupplierAnswer, "filename" | "at">) {
  return Boolean(live && live.filename === seen.filename && live.at === seen.at);
}

/** Puts one Aquifert review on the offer and leaves the other supplier files where they are. */
export function withCertificateAnswer(offer: DeskOffer, slot: "coa" | "tds" | FinalSlot, answer: SupplierAnswer): DeskOffer {
  if (slot === "coa" || slot === "tds") {
    return { ...offer, qualityAnswers: { ...(offer.qualityAnswers ?? {}), [slot]: answer } };
  }
  return { ...offer, finalQualityAnswers: { ...(offer.finalQualityAnswers ?? {}), [slot]: answer } };
}

export function restoredSupplierAnswer(input: {
  request: SupplierRequestLink;
  filename: string;
  contentType: string;
  destination: SupplierAnswer["destination"];
  at?: string;
}): SupplierAnswer {
  return {
    at: input.at || new Date().toISOString(),
    round: input.request.round,
    destination: input.destination,
    filename: input.filename,
    contentType: input.contentType,
    fields: [],
    note: "",
  };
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
    : input.kind === "final_quality"
      ? `Please upload the Final COA and Final TDS for ${input.product} on this form.`
      : `Please reply to our email with your firm offer for ${input.product}.`;
  const lines = [`Aquifert — ${input.reference}`, ask];
  if (input.kind === "firm_offer") {
    if (input.again) lines.push("This is the same request as before.");
    return lines.join("\n");
  }
  if (input.again) lines.push("This is the same link as before.");
  lines.push(input.url);
  return lines.join("\n");
}

/** The email that asks the supplier to put the firm offer on the thread. */
export function firmOfferReplyAsk(input: { supplierName: string; reference: string; product: string; quantity?: string }) {
  const qty = input.quantity?.trim() ? ` · ${input.quantity.trim()}` : "";
  return [
    `Hello ${input.supplierName},`,
    "",
    `Please reply to this email with your firm offer for ${input.reference} · ${input.product}${qty}.`,
    "Write the firm offer in your reply. Include product, quantity, price, currency, incoterm, load port, packing, shipment window, payment terms and validity.",
    "We will read the firm offer from this email. You can keep replying on this same thread.",
  ].join("\n");
}

/** Plain letter for the supplier. No designed layout. */
export function firmOfferRequestLetter(input: { supplierName: string; reference: string; product: string; quantity?: string }) {
  return `${firmOfferReplyAsk(input)}\n\nKind regards,\nAquifert`;
}
