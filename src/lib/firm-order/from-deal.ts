import { selectedOffer } from "@/lib/desk-hitl/logic";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import {
  AQUIFERT_PO_ISSUER,
  DEFAULT_PO_ADDITIONAL,
  contractReference,
  firmOfferNumber,
  invoiceNumber,
  purchaseOrderNumber,
  type FirmOrderDraft,
} from "@/lib/firm-order/types";

function packingFromNotes(notes: string) {
  const match = notes.match(/packing\s*[:\-]\s*(.+)/i);
  return match?.[1]?.trim().slice(0, 200) ?? "";
}

function docsFromDeal(deal: DeskDeal) {
  const execution = deal.execution;
  return [execution?.inspection, execution?.documentation].filter(Boolean).join("\n");
}

function additionalFromDeal(deal: DeskDeal) {
  const notes = deal.execution?.notes?.trim();
  if (notes) return notes;
  return DEFAULT_PO_ADDITIONAL;
}

function baseFromDeal(deal: DeskDeal) {
  const offer = selectedOffer(deal);
  const execution = deal.execution;
  const qty = deal.quantityMt ?? offer?.quantityMt ?? 0;
  const destination = execution?.destinationPort || offer?.destination || deal.destination;
  const incoterm = execution?.incoterm || offer?.incoterm || deal.incoterm;
  return {
    offer,
    qty,
    destination,
    incoterm,
    packing: execution?.packing || packingFromNotes(offer?.notes ?? ""),
    origin: execution?.origin || "",
    shipping: execution?.shipmentWindow || "",
    payment_terms: execution?.paymentTerms || "",
    form_grade: shownSpecification(deal.product, execution?.specification || deal.specification || "") || execution?.specification || deal.specification || "",
    documents: docsFromDeal(deal),
    additional_information: additionalFromDeal(deal),
    currency: offer?.currency || deal.currency || "USD",
    load_port: offer?.loadPort ?? "",
  };
}

/** Buyer firm offer / PI / sales contract. Price is indication (supplier + margin). Never includes supplier identity or cost. */
export function buyerDocumentFromDeal(
  deal: DeskDeal,
  document: "firm_offer" | "proforma" | "sales_contract",
): FirmOrderDraft | null {
  if (deal.buyerPrice == null || deal.buyerPrice <= 0) return null;
  const {
    qty,
    destination,
    incoterm,
    packing,
    origin,
    shipping,
    payment_terms,
    form_grade,
    documents,
    additional_information,
    currency,
    load_port,
  } = baseFromDeal(deal);
  const ref = deal.requestId;
  return {
    document,
    status: document.toUpperCase(),
    order_ref:
      document === "proforma"
        ? invoiceNumber(ref)
        : document === "firm_offer"
          ? firmOfferNumber(ref)
          : contractReference(ref),
    reference: ref,
    po_date: new Date().toISOString().slice(0, 10),
    delivery_date: "",
    vat_number: "457847344",
    supplier: {
      name: "",
      attention: "",
      address: "",
      city: "",
      country: "",
      wechat_open_id: "",
    },
    buyer: {
      name: deal.buyerName || deal.buyerCompany || null,
      email: deal.buyerEmail || null,
      phone: deal.buyerPhone || null,
    },
    product: deal.product,
    form_grade,
    packing,
    quantity_mt: qty,
    tolerance_pct: 5,
    unit_price_usd: deal.buyerPrice,
    discount_pct: 0,
    vat_applicable: false,
    currency,
    incoterm,
    price_basis: destination,
    load_port,
    discharge_port: destination,
    origin,
    shipping,
    laycan_from: "",
    laycan_to: "",
    payment_terms,
    inspection: deal.execution?.inspection || "",
    free_days: "",
    law: "",
    validity: "",
    additional_information,
    documents,
    flags: [],
    negotiation_summary: "",
    assumed: [],
  };
}

function withDealBuyer(deal: DeskDeal, order: FirmOrderDraft): FirmOrderDraft {
  return {
    ...order,
    supplier: emptySupplier(),
    buyer: {
      ...order.buyer,
      name: order.buyer.name || deal.buyerName || deal.buyerCompany || null,
      email: order.buyer.email || deal.buyerEmail || null,
      phone: order.buyer.phone || deal.buyerPhone || null,
    },
  };
}

/** Firm offer after negotiation. The agreed price, the buyer's incoterm, and the selected quote replace the previous letter. Law, validity, and other lines the desk already typed stay. */
export function firmOfferFromNegotiation(deal: DeskDeal, price: number): FirmOrderDraft | null {
  const fresh = buyerDocumentFromDeal({ ...deal, buyerPrice: price }, "firm_offer");
  if (!fresh) return null;
  const prior = deal.firmOffer?.order?.document === "firm_offer" ? deal.firmOffer.order : null;
  const incoterm = (deal.incoterm || fresh.incoterm || "").trim();
  const packing = (deal.packing || prior?.packing || fresh.packing || "").trim();
  return {
    ...fresh,
    unit_price_usd: price,
    incoterm,
    packing,
    origin: prior?.origin || fresh.origin,
    shipping: prior?.shipping || fresh.shipping,
    payment_terms: prior?.payment_terms || fresh.payment_terms,
    form_grade: prior?.form_grade || fresh.form_grade,
    inspection: prior?.inspection || fresh.inspection,
    free_days: prior?.free_days || fresh.free_days,
    law: prior?.law || fresh.law,
    validity: prior?.validity || fresh.validity,
    additional_information: prior?.additional_information || fresh.additional_information,
    buyer: {
      ...fresh.buyer,
      name: prior?.buyer.name || fresh.buyer.name,
      email: prior?.buyer.email || fresh.buyer.email,
      phone: prior?.buyer.phone || fresh.buyer.phone,
    },
  };
}

/** Saved FO draft if Matt edited it; otherwise built from the deal + WhatsApp terms. A blank inspection or load port is filled from the terms already on the trade. */
export function firmOfferDraftFromDeal(deal: DeskDeal): FirmOrderDraft | null {
  const stored = deal.firmOffer?.order;
  if (stored?.document === "firm_offer") {
    const fresh = buyerDocumentFromDeal(deal, "firm_offer");
    return withDealBuyer(deal, {
      ...stored,
      inspection: stored.inspection?.trim() || fresh?.inspection || deal.execution?.inspection || "",
      load_port: stored.load_port?.trim() || fresh?.load_port || "",
    });
  }
  const generated = buyerDocumentFromDeal(deal, "firm_offer");
  return generated ? withDealBuyer(deal, generated) : null;
}

/** Saved desk draft if Matt edited it; otherwise a contract cloned from the PI. */
export function salesContractDraftFromDeal(deal: DeskDeal): FirmOrderDraft | null {
  const stored = deal.salesContract?.order;
  if (stored) {
    return stored.document === "sales_contract" ? { ...stored, supplier: emptySupplier() } : salesContractFromPi(stored);
  }
  if (deal.pi?.order) return salesContractFromPi(deal.pi.order);
  return buyerDocumentFromDeal(deal, "sales_contract");
}

function emptySupplier(): FirmOrderDraft["supplier"] {
  return { name: "", attention: "", address: "", city: "", country: "", wechat_open_id: "" };
}

/** Sales contract from the PI Matt already approved. Buyer price only. Never the supplier. */
export function salesContractFromPi(pi: FirmOrderDraft): FirmOrderDraft {
  return {
    ...pi,
    document: "sales_contract",
    status: "SALES_CONTRACT",
    order_ref: contractReference(pi.reference || pi.order_ref || ""),
    supplier: emptySupplier(),
  };
}

/** PO JSON for the desk button after payment. Supplier cost only. */
export function firmOrderFromDeal(deal: DeskDeal): FirmOrderDraft | null {
  const {
    offer,
    qty,
    destination,
    incoterm,
    packing,
    origin,
    shipping,
    payment_terms,
    form_grade,
    documents,
    additional_information,
    currency,
    load_port,
  } = baseFromDeal(deal);
  if (!offer) return null;
  return {
    document: "purchase_order",
    status: "PURCHASE_ORDER",
    order_ref: purchaseOrderNumber(deal.requestId),
    reference: deal.requestId,
    po_date: new Date().toISOString().slice(0, 10),
    delivery_date: "",
    vat_number: "457847344",
    supplier: {
      name: offer.supplierName,
      attention: "",
      address: "",
      city: "",
      country: "",
      wechat_open_id: offer.wechatOpenId ?? "",
    },
    buyer: {
      name: AQUIFERT_PO_ISSUER.name,
      email: null,
      phone: null,
    },
    product: deal.product,
    form_grade,
    packing,
    quantity_mt: qty,
    tolerance_pct: 5,
    unit_price_usd: offer.unitPrice,
    discount_pct: 0,
    vat_applicable: false,
    currency,
    incoterm,
    price_basis: destination,
    load_port,
    discharge_port: destination,
    origin,
    shipping,
    laycan_from: "",
    laycan_to: "",
    payment_terms,
    inspection: deal.execution?.inspection || "",
    free_days: "",
    law: "",
    validity: "",
    additional_information,
    documents,
    flags: [],
    negotiation_summary: "",
    assumed: [],
  };
}

/** Supplier pack after payment: PO, purchase contract, documentary instructions at supplier cost. */
export function supplierDocumentFromDeal(
  deal: DeskDeal,
  document: "purchase_order" | "purchase_contract" | "documentary_instructions",
): FirmOrderDraft | null {
  const po = firmOrderFromDeal(deal);
  if (!po) return null;
  return {
    ...po,
    document,
    status: document.toUpperCase(),
    order_ref:
      document === "purchase_order" ? purchaseOrderNumber(deal.requestId) : contractReference(deal.requestId),
  };
}
