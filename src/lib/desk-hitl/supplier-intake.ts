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
