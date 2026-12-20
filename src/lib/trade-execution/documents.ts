import type { DeskDeal } from "@/lib/desk-hitl/types";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { visibilityLock, type BuyerVisibilityLock } from "@/lib/trade-execution/rules";

export type CatalogDoc = {
  id: string;
  name: string;
  group: "Contract and payment" | "Supplier order" | "Quality and origin" | "Shipping";
  madeBy: string;
  buyerCopy: "ready" | "waiting" | "not_for_party" | "not_needed" | "after_loading";
  buyerNote: string;
  supplierCopy: "ready" | "waiting" | "not_for_party" | "not_needed";
  supplierNote: string;
  certificate: "COA" | "COO" | "TDS" | "FINAL_COA" | "FINAL_TDS" | null;
  issued: boolean;
  defaultVisible: boolean;
  href: string | null;
  buyerSafe: boolean;
  supplierSafe: boolean;
};

export function documentCatalogue(deal: DeskDeal, approved: Set<string>): CatalogDoc[] {
  const offer = selectedOffer(deal);
  const supplier = offer?.supplierName || "Supplier";
  const ref = displayRfqCode(deal.requestId);
  const sent = (flag: boolean, ready: string, waiting: string) => (flag ? { copy: "ready" as const, note: ready } : { copy: "waiting" as const, note: waiting });
  const fo = sent(deal.firmOffer?.status === "sent", "Sent to the buyer", "Not sent yet");
  const pi = sent(deal.pi?.status === "sent", "Sent to the buyer", deal.pi ? "On the desk" : "Not issued yet");
  const contract = sent(deal.salesContract?.status === "sent", "Sent to the buyer", "Not issued yet");
  const pack = sent(Boolean(deal.supplierPackSentAt), "Sent to the supplier", offer ? "Ready after payment" : "No supplier selected");
  const cert = (type: "COA" | "COO" | "TDS", file: boolean): CatalogDoc => {
    const ok = approved.has(type);
    return {
      id: type.toLowerCase(),
      name: type === "COA" ? "Certificate of analysis" : type === "COO" ? "Certificate of origin" : "Technical data sheet",
      group: "Quality and origin",
      madeBy: ok ? "Aquifert" : supplier,
      buyerCopy: ok ? "ready" : "waiting",
      buyerNote: ok ? "Aquifert copy ready" : "Approve the Aquifert copy first",
      supplierCopy: "not_for_party",
      supplierNote: "The buyer receives the Aquifert copy",
      certificate: type,
      issued: file || ok,
      defaultVisible: false,
      href: null,
      buyerSafe: ok,
      supplierSafe: false,
    };
  };
  const finalCert = (type: "FINAL_COA" | "FINAL_TDS", file: boolean): CatalogDoc => {
    const ok = approved.has(type);
    return {
      id: type === "FINAL_COA" ? "final_coa" : "final_tds",
      name: type === "FINAL_COA" ? "Final COA" : "Final TDS",
      group: "Quality and origin",
      madeBy: ok ? "Aquifert" : supplier,
      buyerCopy: ok ? "ready" : "waiting",
      buyerNote: ok ? "Aquifert copy ready" : "Approve the Aquifert copy first",
      supplierCopy: "not_for_party",
      supplierNote: "The buyer receives the Aquifert copy",
      certificate: type,
      issued: file || ok,
      defaultVisible: false,
      href: null,
      buyerSafe: ok,
      supplierSafe: false,
    };
  };
  const rows: CatalogDoc[] = [
    { id: "firm_offer", name: "Firm offer", group: "Contract and payment", madeBy: "Aquifert", buyerCopy: fo.copy, buyerNote: fo.note, supplierCopy: "not_for_party", supplierNote: "Not for the supplier: it shows the buyer price", certificate: null, issued: Boolean(deal.firmOffer), defaultVisible: deal.firmOffer?.status === "sent", href: `/admin/desk/${deal.id}/file/firm_offer`, buyerSafe: true, supplierSafe: false },
    { id: "proforma_invoice", name: "Proforma invoice", group: "Contract and payment", madeBy: "Aquifert", buyerCopy: pi.copy, buyerNote: pi.note, supplierCopy: "not_for_party", supplierNote: "Not for the supplier: it shows the buyer price", certificate: null, issued: Boolean(deal.pi), defaultVisible: deal.pi?.status === "sent", href: deal.pi ? `/admin/desk/${deal.id}/file/proforma` : null, buyerSafe: true, supplierSafe: false },
    { id: "sales_contract", name: "Sales contract", group: "Contract and payment", madeBy: "Aquifert", buyerCopy: contract.copy, buyerNote: contract.note, supplierCopy: "not_for_party", supplierNote: "Not for the supplier: it shows the buyer price", certificate: null, issued: Boolean(deal.salesContract), defaultVisible: deal.salesContract?.status === "sent", href: deal.salesContract ? `/admin/desk/${deal.id}/file/sales_contract` : null, buyerSafe: true, supplierSafe: false },
    { id: "sblc_copy", name: "SBLC copy", group: "Contract and payment", madeBy: "Buyer", buyerCopy: "waiting", buyerNote: "Waiting for the buyer to upload", supplierCopy: "not_needed", supplierNote: "Not sent to the supplier", certificate: null, issued: false, defaultVisible: false, href: null, buyerSafe: true, supplierSafe: false },
    { id: "purchase_order", name: "Purchase order", group: "Supplier order", madeBy: "Aquifert", buyerCopy: "not_for_party", buyerNote: "Not for the buyer: it shows the supplier cost", supplierCopy: pack.copy, supplierNote: pack.note, certificate: null, issued: Boolean(deal.supplierPackSentAt), defaultVisible: false, href: `/admin/desk/${deal.id}/file/purchase_order`, buyerSafe: false, supplierSafe: true },
    { id: "documentary_instructions", name: "Documentary instructions", group: "Supplier order", madeBy: "Aquifert", buyerCopy: "not_needed", buyerNote: "Not for the buyer", supplierCopy: pack.copy, supplierNote: pack.note, certificate: null, issued: Boolean(deal.supplierPackSentAt), defaultVisible: false, href: `/admin/desk/${deal.id}/file/documentary_instructions`, buyerSafe: false, supplierSafe: true },
    { id: "supplier_proforma", name: "Supplier proforma", group: "Supplier order", madeBy: supplier, buyerCopy: "not_for_party", buyerNote: "Not for the buyer: it shows the supplier cost", supplierCopy: "waiting", supplierNote: "Held on the desk", certificate: null, issued: false, defaultVisible: false, href: null, buyerSafe: false, supplierSafe: true },
    cert("COA", Boolean(offer?.documents?.coa)),
    cert("COO", false),
    cert("TDS", Boolean(offer?.documents?.tds)),
    finalCert("FINAL_COA", Boolean(offer?.documents?.final_coa || offer?.finalQualityAnswers?.final_coa)),
    finalCert("FINAL_TDS", Boolean(offer?.documents?.final_tds || offer?.finalQualityAnswers?.final_tds)),
    { id: "sgs_inspection", name: "SGS inspection", group: "Quality and origin", madeBy: "SGS", buyerCopy: "waiting", buyerNote: "Not issued yet", supplierCopy: "not_needed", supplierNote: "Not needed", certificate: null, issued: false, defaultVisible: false, href: null, buyerSafe: true, supplierSafe: false },
    { id: "commercial_invoice", name: "Commercial invoice", group: "Shipping", madeBy: "Aquifert", buyerCopy: "after_loading", buyerNote: "Issued after loading", supplierCopy: "not_needed", supplierNote: "Not for the supplier", certificate: null, issued: false, defaultVisible: false, href: null, buyerSafe: true, supplierSafe: false },
    { id: "packing_list", name: "Packing list", group: "Shipping", madeBy: "Aquifert", buyerCopy: "after_loading", buyerNote: "Issued after loading", supplierCopy: "not_needed", supplierNote: "Not for the supplier", certificate: null, issued: false, defaultVisible: false, href: null, buyerSafe: true, supplierSafe: false },
    { id: "bill_of_lading", name: "Bill of lading", group: "Shipping", madeBy: "Carrier", buyerCopy: "after_loading", buyerNote: "Issued after loading", supplierCopy: "not_needed", supplierNote: "Not for the supplier", certificate: null, issued: false, defaultVisible: false, href: null, buyerSafe: true, supplierSafe: false },
    { id: "shipping_advice", name: "Shipping advice", group: "Shipping", madeBy: "Aquifert", buyerCopy: "after_loading", buyerNote: "Issued after loading", supplierCopy: "not_needed", supplierNote: "Not for the supplier", certificate: null, issued: false, defaultVisible: false, href: null, buyerSafe: true, supplierSafe: false },
    { id: "trade_summary", name: "Trade summary", group: "Shipping", madeBy: "Aquifert", buyerCopy: "ready", buyerNote: "Generated for the buyer", supplierCopy: "not_for_party", supplierNote: "Buyer only", certificate: null, issued: true, defaultVisible: true, href: `/hub/trade/${encodeURIComponent(deal.id)}/summary`, buyerSafe: true, supplierSafe: false },
  ];
  return withSavedCopies(deal, rows.map((row) => ({ ...row, name: row.id === "trade_summary" ? row.name : row.name, buyerNote: row.buyerNote || ref })));
}

const SAVED_COPY_META: Record<string, { name: string; group: CatalogDoc["group"] }> = {
  purchase_order: { name: "Purchase order", group: "Supplier order" },
  purchase_contract: { name: "Purchase contract", group: "Supplier order" },
  documentary_instructions: { name: "Documentary instructions", group: "Supplier order" },
  packing_list: { name: "Packing list", group: "Shipping" },
  coa: { name: "Certificate of analysis", group: "Quality and origin" },
  tds: { name: "Technical data sheet", group: "Quality and origin" },
  final_coa: { name: "Final COA", group: "Quality and origin" },
  final_tds: { name: "Final TDS", group: "Quality and origin" },
};

function savedCopyHref(dealId: string, docId: string) {
  return `/admin/desk/${dealId}/aquifert-copy/${encodeURIComponent(docId)}`;
}

/** A Document Studio save lands on the trade as an Aquifert copy. The Documents tab reads that copy. */
function withSavedCopies(deal: DeskDeal, rows: CatalogDoc[]): CatalogDoc[] {
  const copies = deal.aquifertCopies ?? [];
  if (!copies.length) return rows;
  const next = rows.map((row) => {
    if (!copies.some((copy) => copy.docId === row.id)) return row;
    const supplierDoc = row.supplierCopy !== "not_for_party" && row.supplierCopy !== "not_needed";
    return {
      ...row,
      madeBy: "Aquifert",
      issued: true,
      href: savedCopyHref(deal.id, row.id),
      supplierCopy: supplierDoc ? "ready" : row.supplierCopy,
      supplierNote: supplierDoc ? "Aquifert copy saved" : row.supplierNote,
      buyerNote: row.buyerCopy === "not_for_party" || row.buyerCopy === "not_needed" ? row.buyerNote : "Aquifert copy saved",
    };
  });
  for (const copy of copies) {
    if (next.some((row) => row.id === copy.docId)) continue;
    const custom = deal.customDocuments?.find((item) => item.id === copy.docId);
    const meta = SAVED_COPY_META[copy.docId];
    const buyer = custom?.party === "buyer";
    next.push({
      id: copy.docId,
      name: custom?.title || meta?.name || copy.filename.replace(/\.pdf$/i, "") || "Document",
      group: meta?.group || "Supplier order",
      madeBy: "Aquifert",
      buyerCopy: buyer ? "ready" : "not_for_party",
      buyerNote: buyer ? "Aquifert copy saved" : "Not for the buyer",
      supplierCopy: buyer ? "not_for_party" : "ready",
      supplierNote: buyer ? "Not for the supplier" : "Aquifert copy saved",
      certificate: null,
      issued: true,
      defaultVisible: false,
      href: savedCopyHref(deal.id, copy.docId),
      buyerSafe: buyer,
      supplierSafe: !buyer,
    });
  }
  return next;
}

export function lockFor(doc: CatalogDoc, trackerStep: number | null): BuyerVisibilityLock {
  const shipped = (trackerStep ?? 0) >= 6;
  return visibilityLock({
    buyerCopy: doc.buyerCopy === "after_loading" && !shipped ? "after_loading" : doc.buyerCopy === "after_loading" ? "ready" : doc.buyerCopy,
    certificateApproved: doc.certificate ? doc.buyerCopy === "ready" : null,
    issued: doc.buyerCopy === "after_loading" ? shipped : doc.issued,
  });
}

export function visibleToBuyer(doc: CatalogDoc, override: boolean | undefined, trackerStep: number | null) {
  const lock = lockFor(doc, trackerStep);
  if (lock) return false;
  return override ?? doc.defaultVisible;
}
