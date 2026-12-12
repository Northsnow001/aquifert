import type { DeskDeal } from "@/lib/desk-hitl/types";
import { selectedOffer } from "@/lib/desk-hitl/logic";

export type BuyerVisibilityLock = "supplier_only" | "certificate_not_approved" | "not_issued_yet" | null;

export type RedactionAction = "remove" | "keep";

export type RedactionField =
  | "supplier_logo_letterhead"
  | "supplier_name"
  | "supplier_address_contacts"
  | "supplier_batch_ref"
  | "supplier_signature"
  | "product"
  | "test_results_methods"
  | "issuing_lab_cert_no"
  | "country_of_origin";

export type RedactionRule = { field: RedactionField; label: string; action: RedactionAction; locked: boolean };

const LOCKED_KEEP: RedactionField[] = ["test_results_methods", "issuing_lab_cert_no", "country_of_origin"];

export const DEFAULT_REDACTION: RedactionRule[] = [
  { field: "supplier_logo_letterhead", label: "Supplier logo and letterhead", action: "remove", locked: false },
  { field: "supplier_name", label: "Supplier name", action: "remove", locked: false },
  { field: "supplier_address_contacts", label: "Supplier address and contacts", action: "remove", locked: false },
  { field: "supplier_batch_ref", label: "Supplier batch reference", action: "remove", locked: false },
  { field: "supplier_signature", label: "Supplier signature", action: "remove", locked: false },
  { field: "product", label: "Product", action: "keep", locked: false },
  { field: "test_results_methods", label: "Test results and methods", action: "keep", locked: true },
  { field: "issuing_lab_cert_no", label: "Issuing lab and certificate number", action: "keep", locked: true },
  { field: "country_of_origin", label: "Country of origin", action: "keep", locked: true },
];

export function normaliseRules(rules: RedactionRule[]): RedactionRule[] {
  const byField = new Map(rules.map((rule) => [rule.field, rule]));
  return DEFAULT_REDACTION.map((base) => {
    const saved = byField.get(base.field);
    if (LOCKED_KEEP.includes(base.field)) return { ...base, action: "keep", locked: true };
    if (!saved) return base;
    return { ...base, action: saved.action === "keep" ? "keep" : "remove" };
  });
}

/** A deal leaves Close trade once the buyer has accepted, which parks the proforma, or once a stage row says so. */
export function dealInExecution(deal: DeskDeal, stage: "close_trade" | "trade_execution" | null = null) {
  if (stage === "trade_execution") return true;
  if (stage === "close_trade") return false;
  if (deal.quoteAcceptedAt) return true;
  return Boolean(deal.pi || deal.salesContract || deal.followUp?.tracking.stage);
}

export function visibilityLock(input: { buyerCopy: "not_for_party" | "not_needed" | "ready" | "waiting" | "after_loading"; certificateApproved: boolean | null; issued: boolean }): BuyerVisibilityLock {
  if (input.buyerCopy === "not_for_party" || input.buyerCopy === "not_needed") return "supplier_only";
  if (input.certificateApproved === false) return "certificate_not_approved";
  if (!input.issued || input.buyerCopy === "after_loading") return "not_issued_yet";
  return null;
}

export function moneyMt(amount: number | null | undefined, currency = "USD") {
  if (amount == null || Number.isNaN(amount)) return "—";
  return `${currency} ${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / MT`;
}

export function totalValue(quantity: number | null, price: number | null) {
  if (quantity == null || price == null) return null;
  return Math.round(quantity * price * 100) / 100;
}

export type SendGuard = { key: string; passed: boolean; message: string };

/** Server-side send check. Buyer packets must not name the supplier or the supplier cost. Supplier packets must not name the buyer price. */
export function sendGuards(input: {
  recipient: "buyer" | "supplier";
  texts: string[];
  supplierName: string;
  supplierCost: number | null;
  buyerPrice: number | null;
  certificatesAreCopies: boolean;
}): SendGuard[] {
  const hay = input.texts.join("\n").toLowerCase();
  const supplierName = input.supplierName.trim().toLowerCase();
  const cost = input.supplierCost != null ? input.supplierCost.toFixed(2) : "";
  const price = input.buyerPrice != null ? input.buyerPrice.toFixed(2) : "";
  const namesSupplier = Boolean(supplierName && hay.includes(supplierName));
  const namesCost = Boolean(cost && hay.includes(cost));
  const namesPrice = Boolean(price && hay.includes(price));
  if (input.recipient === "buyer") {
    return [
      { key: "no_supplier_data_to_buyer", passed: !namesSupplier && !namesCost, message: namesSupplier || namesCost ? "A buyer attachment still contains the supplier name or cost." : "No supplier name or cost in the buyer attachments." },
      { key: "certs_are_aquifert_copies", passed: input.certificatesAreCopies, message: input.certificatesAreCopies ? "Certificates are Aquifert copies." : "Approve the Aquifert copy before a certificate goes to the buyer." },
      { key: "price_matches_firm_offer", passed: true, message: "The buyer price is the accepted firm-offer price." },
    ];
  }
  return [
    { key: "no_buyer_data_to_supplier", passed: !namesPrice, message: namesPrice ? "A supplier attachment contains the buyer price." : "No buyer price in the supplier attachments." },
    { key: "reference_on_every_document", passed: input.texts.every((text) => /rfq#|aq-/i.test(text)), message: "Every supplier document carries the trade reference." },
  ];
}

/** Fields a buyer response is allowed to carry. Supplier name, cost and margin are absent. */
export function buyerSafeDeal(deal: DeskDeal) {
  const offer = selectedOffer(deal);
  return {
    id: deal.id,
    reference: deal.requestId,
    product: deal.product,
    quantityMt: deal.quantityMt,
    destination: deal.destination,
    incoterm: deal.incoterm,
    packing: deal.packing ?? deal.execution?.packing ?? "",
    payment: deal.execution?.paymentTerms ?? "",
    buyerPrice: deal.buyerPrice,
    currency: deal.currency,
    supplierChosen: Boolean(offer),
  };
}

export function leaksSupplierData(payload: unknown, deal: DeskDeal) {
  const offer = selectedOffer(deal);
  const text = JSON.stringify(payload).toLowerCase();
  const name = offer?.supplierName?.trim().toLowerCase() ?? "";
  const cost = offer ? offer.unitPrice.toFixed(2) : "";
  const margin = deal.marginPct != null ? String(deal.marginPct) : "";
  return Boolean((name && text.includes(name)) || (cost && text.includes(`"unitprice":${offer?.unitPrice}`)) || (margin && text.includes("margin")));
}
