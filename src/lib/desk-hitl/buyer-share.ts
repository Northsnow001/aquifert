import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal } from "@/lib/desk-hitl/types";

const SUPPLIER_COST = new Set(["purchase_order", "purchase_contract", "documentary_instructions", "supplier_sales_contract", "supplier_proforma"]);
const NEEDS_COPY = new Set(["coa", "tds", "final_coa", "final_tds", "packing_list", "commercial_invoice", "coo", "draft_bl", "draft_coa", "draft_coo", "phytosanitary", "declarations", "free_export", "quality_certificate", "quantity_certificate", "original_coa", "original_bl", "supplier_sales_contract", "supplier_proforma"]);

function hasCopy(deal: DeskDeal, docId: string) {
  return Boolean(deal.aquifertCopies?.some((item) => item.docId === docId));
}

function hasManual(deal: DeskDeal, docId: string) {
  return Boolean(deal.manualFiles?.some((item) => item.docId === docId));
}

function hasCertificateSource(deal: DeskDeal, docId: "coa" | "tds" | "final_coa" | "final_tds") {
  const offer = selectedOffer(deal);
  if (docId === "final_coa" || docId === "final_tds") return Boolean(offer?.documents?.[docId] || offer?.finalQualityAnswers?.[docId]);
  return Boolean(offer?.documents?.[docId] || offer?.qualityAnswers?.[docId]);
}

/** A file the buyer can be given. Supplier cost sheets and raw supplier certificates are not included. */
export function buyerShareBlock(deal: DeskDeal, docId: string) {
  if (SUPPLIER_COST.has(docId)) return "That document shows the supplier cost, so it stays off the buyer's documents.";
  if (docId === "firm_offer") return deal.firmOffer ? "" : "Put a file on this row before showing it to the buyer.";
  if (docId === "proforma") {
    if (deal.pi || hasCopy(deal, docId)) return "";
    if (hasManual(deal, docId)) return "Convert this document to an Aquifert copy before showing it to the buyer.";
    return "Put a file on this row before showing it to the buyer.";
  }
  if (docId === "sales_contract") return deal.salesContract || hasCopy(deal, docId) ? "" : "Put a file on this row before showing it to the buyer.";
  if (NEEDS_COPY.has(docId)) {
    if (hasCopy(deal, docId)) return "";
    if ((docId === "coa" || docId === "tds" || docId === "final_coa" || docId === "final_tds") && hasCertificateSource(deal, docId)) return "";
    if (hasManual(deal, docId)) return "Convert this document to an Aquifert copy before showing it to the buyer.";
    return "Put a file on this row before showing it to the buyer.";
  }
  if (hasCopy(deal, docId) || hasManual(deal, docId)) return "";
  if (deal.foPack?.attachments.some((file) => file.id === docId)) return "";
  const photos = selectedOffer(deal)?.documents?.photos ?? [];
  if (photos.some((photo) => photo.fileId === docId || `photo-${photo.filename}` === docId)) return "";
  return "Put a file on this row before showing it to the buyer.";
}

function sentByDefault(deal: DeskDeal, docId: string) {
  if (docId === "firm_offer") return deal.firmOffer?.status === "sent";
  if (docId === "proforma") return deal.pi?.status === "sent";
  if (docId === "sales_contract") return deal.salesContract?.status === "sent";
  return false;
}

/** True when this row is ticked for the buyer, or it was already sent and has not been hidden. */
export function buyerShown(deal: DeskDeal, docId: string) {
  if (SUPPLIER_COST.has(docId)) return false;
  if (deal.buyerVisible?.[docId] === false) return false;
  if (buyerShareBlock(deal, docId)) return false;
  if (deal.buyerVisible?.[docId] === true) return true;
  return sentByDefault(deal, docId);
}
