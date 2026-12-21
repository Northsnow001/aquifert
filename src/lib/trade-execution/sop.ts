import type { DeskDeal } from "@/lib/desk-hitl/types";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { displayRfqCode } from "@/lib/trade/rfq-code";

export const SOP_STATUSES = ["not_started", "in_progress", "complete", "not_applicable", "reopened", "blocked"] as const;
export type SopStatus = (typeof SOP_STATUSES)[number];

export type SopParty = "buyer" | "supplier" | "aquifert" | "forwarder" | "internal";
export type SopDocStatus = "not_requested" | "requested" | "received" | "in_document_studio" | "converted" | "checked" | "sent_to_buyer" | "approved" | "not_applicable";
export type SopFilter = "all" | "from_buyer" | "from_supplier" | "to_buyer" | "to_supplier";

export type SopStepDef = { step: number; title: string; summary: string };

export const SOP_STEPS: SopStepDef[] = [
  { step: 0, title: "KYC", summary: "Record KYC for the buyer and the supplier. Execution cannot proceed until both are complete." },
  { step: 1, title: "Supplier contract and proforma", summary: "Request the supplier sales contract and proforma, then check them against the firm offer." },
  { step: 2, title: "Aquifert documents to the buyer", summary: "Issue the Aquifert sales contract and proforma at the final buyer price, then request documentary instructions." },
  { step: 3, title: "Buyer documents back", summary: "Receive the signed contract, documentary and shipping instructions, packaging, and prepayment confirmation." },
  { step: 4, title: "Supplier contract and finance", summary: "Sign the supplier contract, record finance, and mark a supplier deposit paid only after buyer funds are logged." },
  { step: 5, title: "Production and packaging", summary: "Track production and packaging approval, including evidence from the supplier where it applies." },
  { step: 6, title: "Documentary instructions", summary: "Send documentary instructions to the supplier or forwarder. LC wording is stored and sent exactly." },
  { step: 7, title: "Shipping instructions and draft BL", summary: "Issue shipping instructions and confirm the draft bill of lading." },
  { step: 8, title: "Preloading", summary: "Record cargo readiness, inspection booking, and the expected document list." },
  { step: 9, title: "Inspection, loading and draft documents", summary: "Collect draft certificates and draft shipping documents as supplier originals." },
  { step: 10, title: "Classification and conversion", summary: "Convert supplier drafts in Document Studio. The Aquifert copy sits beside the original." },
  { step: 11, title: "Buyer approval and pack release", summary: "Send the converted pack for buyer approval and record the compliance result before release." },
  { step: 12, title: "Cargo cleared and shipped", summary: "Record clearance, vessel or container, and the bill of lading date. Date gaps stay visible." },
  { step: 13, title: "Originals to Aquifert", summary: "Check each original against its draft and, where it applies, against the LC." },
  { step: 14, title: "Originals to the buyer", summary: "Present Aquifert copies to the buyer and show the payment due date from the BL date and terms." },
  { step: 15, title: "Payment request", summary: "Log the payment request and, later, the payment received off platform." },
];

export type SopDocDef = {
  id: string;
  name: string;
  step: number;
  requestedFrom: SopParty;
  sentTo: SopParty;
  converts: boolean;
  generated: boolean;
};

export const SOP_DOCS: SopDocDef[] = [
  { id: "supplier_sales_contract", name: "Supplier sales contract", step: 1, requestedFrom: "supplier", sentTo: "internal", converts: true, generated: false },
  { id: "supplier_proforma", name: "Supplier proforma", step: 1, requestedFrom: "supplier", sentTo: "internal", converts: true, generated: false },
  { id: "sales_contract", name: "Aquifert sales contract", step: 2, requestedFrom: "aquifert", sentTo: "buyer", converts: false, generated: true },
  { id: "proforma_invoice", name: "Aquifert proforma invoice", step: 2, requestedFrom: "aquifert", sentTo: "buyer", converts: false, generated: true },
  { id: "documentary_instructions_request", name: "Documentary instructions request", step: 2, requestedFrom: "buyer", sentTo: "buyer", converts: false, generated: false },
  { id: "signed_sales_contract", name: "Signed buyer sales contract", step: 3, requestedFrom: "buyer", sentTo: "internal", converts: false, generated: false },
  { id: "buyer_documentary_instructions", name: "Buyer documentary instructions", step: 3, requestedFrom: "buyer", sentTo: "internal", converts: false, generated: false },
  { id: "buyer_shipping_instructions", name: "Buyer shipping instructions", step: 3, requestedFrom: "buyer", sentTo: "internal", converts: false, generated: false },
  { id: "packaging_requirements", name: "Packaging requirements", step: 3, requestedFrom: "buyer", sentTo: "internal", converts: false, generated: false },
  { id: "prepayment_confirmation", name: "Prepayment confirmation", step: 3, requestedFrom: "buyer", sentTo: "internal", converts: false, generated: false },
  { id: "purchase_order", name: "Purchase order", step: 4, requestedFrom: "aquifert", sentTo: "supplier", converts: false, generated: true },
  { id: "packaging_evidence", name: "Packaging evidence", step: 5, requestedFrom: "supplier", sentTo: "internal", converts: false, generated: false },
  { id: "documentary_instructions", name: "Documentary instructions", step: 6, requestedFrom: "aquifert", sentTo: "supplier", converts: false, generated: true },
  { id: "shipping_instructions", name: "Shipping instructions", step: 7, requestedFrom: "aquifert", sentTo: "supplier", converts: false, generated: true },
  { id: "draft_bl", name: "Draft bill of lading", step: 7, requestedFrom: "supplier", sentTo: "internal", converts: true, generated: false },
  { id: "draft_coa", name: "Draft COA", step: 9, requestedFrom: "supplier", sentTo: "internal", converts: true, generated: false },
  { id: "draft_coo", name: "Draft COO", step: 9, requestedFrom: "supplier", sentTo: "internal", converts: true, generated: false },
  { id: "commercial_invoice", name: "Commercial invoice", step: 9, requestedFrom: "aquifert", sentTo: "buyer", converts: false, generated: true },
  { id: "packing_list", name: "Packing list", step: 9, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "phytosanitary", name: "Phytosanitary certificate", step: 9, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "declarations", name: "Declarations", step: 9, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "free_export", name: "Free export certificate", step: 9, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "quality_certificate", name: "Certificate of quality", step: 9, requestedFrom: "supplier", sentTo: "internal", converts: true, generated: false },
  { id: "quantity_certificate", name: "Certificate of quantity", step: 9, requestedFrom: "supplier", sentTo: "internal", converts: true, generated: false },
  { id: "coa", name: "COA", step: 10, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "tds", name: "TDS", step: 10, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "coo", name: "COO", step: 10, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "original_coa", name: "Original COA", step: 13, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "original_bl", name: "Original bill of lading", step: 13, requestedFrom: "supplier", sentTo: "buyer", converts: true, generated: false },
  { id: "payment_request", name: "Payment request", step: 15, requestedFrom: "aquifert", sentTo: "buyer", converts: false, generated: true },
];

export type SopAudit = {
  id: string;
  at: string;
  actor: string;
  what: string;
  detail: string;
  step?: number;
  before?: string;
  after?: string;
};

export type SopPayment = {
  id: string;
  at: string;
  actor: string;
  kind: "buyer_funds" | "supplier_deposit" | "buyer_balance";
  amount: number;
  currency: string;
  payer: string;
  payee: string;
  paidOn: string;
  reference: string;
  evidenceName: string;
};

export type SopCheck = { result: "match" | "mismatch" | "override"; note: string; at: string; by: string };

export type ExecutionSop = {
  steps: Record<string, { status: SopStatus; reason: string; at: string; by: string }>;
  checks: Record<string, SopCheck>;
  payments: SopPayment[];
  finance: { arrangement: string; at: string; by: string } | null;
  production: { status: string; packaging: string; decision: "approved" | "rejected" | ""; reason: string; at: string; by: string } | null;
  lc: { applies: boolean; versions: { text: string; reason: string; at: string; by: string }[] };
  draftBl: { shipperOk: boolean; consignee: string; notify: string; cargo: string; quantity: string; ports: string; confirmed: boolean; corrections: string; at: string; by: string } | null;
  preload: { cargoReady: boolean; inspectionBooked: boolean; docsConfirmed: boolean; at: string; by: string } | null;
  loading: { inspection: string; loaded: boolean; at: string; by: string } | null;
  clearance: { cleared: boolean; vessel: string; container: string; blDate: string; expectedDate: string; at: string; by: string } | null;
  originals: Record<string, SopCheck>;
  approval: { status: "approved" | "corrections" | ""; note: string; at: string; by: string } | null;
  compliance: { passed: boolean; note: string; at: string; by: string } | null;
  packReleasedAt: string | null;
  paymentRequest: { amount: number; currency: string; dueDate: string; reference: string; at: string; by: string } | null;
  priceEdit: { original: number; edited: number; reason: string; at: string; by: string } | null;
  confirmed: Record<string, { at: string; by: string }>;
  supplierKyc: { status: "complete" | "pending"; note: string; at: string; by: string } | null;
  studio: Record<string, { at: string; by: string }>;
  versions: Record<string, { fileId: string; filename: string; at: string }[]>;
  audit: SopAudit[];
};

export type SopKyc = {
  buyerStatus: string;
  buyerComplete: boolean;
  supplierStatus: string;
  supplierComplete: boolean;
  supplierFieldMissing: boolean;
};

export type MoneyInput = {
  unitPrice: number;
  quantityMt: number;
  currency: string;
  charges?: { label: string; amount: number; basis: string }[];
  discount?: { label: string; amount: number; basis: string } | null;
  taxRate?: number | null;
  depositPercent?: number | null;
};

export type MoneyResult = {
  currency: string;
  unitPrice: number;
  quantityMt: number;
  lineTotal: number;
  subtotal: number;
  charges: { label: string; amount: number; basis: string }[];
  discount: number;
  tax: number;
  grandTotal: number;
  deposit: number | null;
  balance: number | null;
  words: string;
  rounding: string;
};

const KYC_DONE = /^(approved|complete|completed|verified|passed|clear|cleared)$/i;

export function emptySop(): ExecutionSop {
  return {
    steps: {},
    checks: {},
    payments: [],
    finance: null,
    production: null,
    lc: { applies: false, versions: [] },
    draftBl: null,
    preload: null,
    loading: null,
    clearance: null,
    originals: {},
    approval: null,
    compliance: null,
    packReleasedAt: null,
    paymentRequest: null,
    priceEdit: null,
    confirmed: {},
    supplierKyc: null,
    studio: {},
    versions: {},
    audit: [],
  };
}

export function sopOf(deal: DeskDeal): ExecutionSop {
  const empty = emptySop();
  const stored = deal.executionSop;
  if (!stored) return empty;
  return {
    ...empty,
    ...stored,
    steps: stored.steps ?? {},
    checks: stored.checks ?? {},
    payments: stored.payments ?? [],
    lc: stored.lc ?? empty.lc,
    originals: stored.originals ?? {},
    confirmed: stored.confirmed ?? {},
    studio: stored.studio ?? {},
    versions: stored.versions ?? {},
    audit: stored.audit ?? [],
  };
}

/** Xero is not connected in this application. Do not invent an invoice or a purchase order. */
export const XERO_BLOCKER = "Xero is not connected. A Xero proforma or purchase order cannot be issued, and no substitute Xero document is created.";

export function xeroConnected() {
  return false;
}

/** LC wording is stored and sent exactly as entered. */
export function verbatimLc(text: string) {
  return text;
}

export function studioKindForDoc(docId: string): { kind: "coa" | "tds" | "packing_list" | "other"; otherName?: string } {
  if (docId === "coa" || docId === "draft_coa" || docId === "original_coa") return { kind: "coa" };
  if (docId === "tds") return { kind: "tds" };
  if (docId === "packing_list") return { kind: "packing_list" };
  const doc = SOP_DOCS.find((item) => item.id === docId);
  return { kind: "other", otherName: doc?.name || docId };
}

export function dealWithBuyerPrice(deal: DeskDeal): DeskDeal {
  const price = buyerSidePrice(deal);
  return price == null ? deal : { ...deal, buyerPrice: price };
}

export function sentToBuyerRecorded(deal: DeskDeal, docId: string) {
  return (deal.docMail ?? []).some((row) => row.docId === docId && row.kind === "send" && row.party === "buyer");
}

export function kycComplete(status: string) {
  return KYC_DONE.test(status.trim());
}

export function firmOfferAccepted(deal: DeskDeal) {
  return Boolean(deal.quoteAcceptedAt);
}

/** Half up to the currency minor unit. The existing trade totals already round to 2 decimals. */
export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currency: string) {
  return `${currency} ${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function underThousand(value: number): string {
  if (value < 20) return ONES[value] ?? "";
  if (value < 100) return `${TENS[Math.floor(value / 10)]}${value % 10 ? `-${ONES[value % 10]}` : ""}`;
  return `${ONES[Math.floor(value / 100)]} hundred${value % 100 ? ` and ${underThousand(value % 100)}` : ""}`;
}

function wholeWords(value: number): string {
  if (value === 0) return "zero";
  const parts: string[] = [];
  const millions = Math.floor(value / 1_000_000);
  const thousands = Math.floor((value % 1_000_000) / 1000);
  const rest = value % 1000;
  if (millions) parts.push(`${underThousand(millions)} million`);
  if (thousands) parts.push(`${underThousand(thousands)} thousand`);
  if (rest) parts.push(underThousand(rest));
  return parts.join(" ");
}

export function amountInWords(amount: number, currency: string) {
  const rounded = roundMoney(amount);
  const whole = Math.floor(rounded);
  const cents = Math.round((rounded - whole) * 100);
  const unit = currency === "USD" ? "US dollars" : currency;
  const fraction = currency === "USD" ? "cents" : "minor units";
  const head = `${wholeWords(whole)} ${unit}`;
  return cents ? `${head} and ${wholeWords(cents)} ${fraction}` : head;
}

export function calculateMoney(input: MoneyInput): MoneyResult | { error: string } {
  if (!Number.isFinite(input.unitPrice) || input.unitPrice <= 0) return { error: "The unit price is missing or is not above zero." };
  if (!Number.isFinite(input.quantityMt) || input.quantityMt <= 0) return { error: "The quantity in metric tons is missing or is not above zero." };
  const currency = input.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "The currency is missing or is not a three-letter code." };
  const lineTotal = roundMoney(input.unitPrice * input.quantityMt);
  if (roundMoney(lineTotal) !== lineTotal) return { error: "The line total does not reconcile after rounding." };
  const charges = (input.charges ?? []).map((charge) => ({ ...charge, amount: roundMoney(charge.amount) }));
  if (charges.some((charge) => !Number.isFinite(charge.amount))) return { error: "A charge amount is not a number." };
  const discount = input.discount ? roundMoney(input.discount.amount) : 0;
  const subtotal = roundMoney(lineTotal);
  const chargeTotal = roundMoney(charges.reduce((sum, charge) => sum + charge.amount, 0));
  const taxBase = roundMoney(subtotal + chargeTotal - discount);
  const tax = input.taxRate ? roundMoney(taxBase * input.taxRate) : 0;
  const grandTotal = roundMoney(taxBase + tax);
  if (roundMoney(subtotal + chargeTotal - discount + tax) !== grandTotal) return { error: "The grand total does not reconcile with the lines above it." };
  let deposit: number | null = null;
  let balance: number | null = null;
  if (input.depositPercent != null) {
    if (!(input.depositPercent > 0 && input.depositPercent < 100)) return { error: "The deposit percentage must be above 0 and below 100." };
    deposit = roundMoney(grandTotal * (input.depositPercent / 100));
    balance = roundMoney(grandTotal - deposit);
    if (roundMoney(deposit + balance) !== grandTotal) return { error: "The deposit and the balance do not add up to the grand total." };
  }
  const words = amountInWords(grandTotal, currency);
  return {
    currency,
    unitPrice: input.unitPrice,
    quantityMt: input.quantityMt,
    lineTotal,
    subtotal,
    charges,
    discount,
    tax,
    grandTotal,
    deposit,
    balance,
    words,
    rounding: "Round half up to 2 decimal places.",
  };
}

export function depositPercentFromTerms(terms: string) {
  const match = terms.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

export function paymentDays(terms: string) {
  const match = terms.match(/(\d+)\s*(?:days|day)\b/i) || terms.match(/\bnet\s*(\d+)\b/i);
  if (!match) return null;
  const days = Number(match[1]);
  return Number.isInteger(days) && days >= 0 ? days : null;
}

export function paymentDueDate(blDate: string, terms: string): { dueDate: string; days: number; calculation: string } | { error: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(blDate)) return { error: "The bill of lading date is missing." };
  const days = paymentDays(terms);
  if (days == null) return { error: "The payment terms do not state a number of days, so the due date cannot be calculated." };
  const start = new Date(`${blDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return { error: "The bill of lading date is not a valid date." };
  start.setUTCDate(start.getUTCDate() + days);
  const dueDate = start.toISOString().slice(0, 10);
  return { dueDate, days, calculation: `${blDate} + ${days} days = ${dueDate}` };
}

export function dateGap(expected: string, actual: string) {
  if (!expected || !actual || expected === actual) return null;
  return `The bill of lading date ${actual} does not match the expected date ${expected}.`;
}

export function buyerSidePrice(deal: DeskDeal) {
  const sop = sopOf(deal);
  if (sop.priceEdit) return sop.priceEdit.edited;
  return deal.buyerPrice;
}

export function supplierSidePrice(deal: DeskDeal) {
  return selectedOffer(deal)?.unitPrice ?? null;
}

export function buyerCalculation(deal: DeskDeal) {
  const price = buyerSidePrice(deal);
  const quantity = deal.firmOffer?.order.quantity_mt ?? deal.quantityMt;
  if (price == null || quantity == null) return { error: "The final buyer price or the quantity is missing." };
  return calculateMoney({
    unitPrice: price,
    quantityMt: quantity,
    currency: deal.currency || "USD",
    depositPercent: depositPercentFromTerms(deal.execution?.paymentTerms || deal.firmOffer?.order.payment_terms || ""),
  });
}

export function supplierCalculation(deal: DeskDeal) {
  const price = supplierSidePrice(deal);
  const quantity = selectedOffer(deal)?.quantityMt ?? deal.quantityMt;
  if (price == null || quantity == null) return { error: "The supplier price or the quantity is missing." };
  return calculateMoney({
    unitPrice: price,
    quantityMt: quantity,
    currency: selectedOffer(deal)?.currency || deal.currency || "USD",
    depositPercent: depositPercentFromTerms(selectedOffer(deal) ? deal.execution?.paymentTerms || "" : ""),
  });
}

export function priceSource(deal: DeskDeal) {
  const agreed = deal.firmOffer?.sentAt || deal.quoteAcceptedAt || deal.updatedAt;
  return {
    record: displayRfqCode(deal.requestId),
    firmOffer: deal.firmOffer ? "Firm offer on this trade" : "No firm offer stored",
    agreedAt: agreed,
    buyerPrice: deal.buyerPrice,
    edited: sopOf(deal).priceEdit,
  };
}

export function buyerFundsLogged(sop: ExecutionSop) {
  return sop.payments.some((row) => row.kind === "buyer_funds" && row.amount > 0);
}

export function canMarkSupplierDeposit(sop: ExecutionSop) {
  return buyerFundsLogged(sop);
}

export function stepStatus(sop: ExecutionSop, step: number): SopStatus {
  return sop.steps[String(step)]?.status ?? "not_started";
}

export function kycBlocks(kyc: SopKyc) {
  const missing: string[] = [];
  if (!kyc.buyerComplete) missing.push(`Buyer KYC is ${kyc.buyerStatus || "not recorded"}.`);
  if (!kyc.supplierComplete) missing.push(kyc.supplierFieldMissing ? "The supplier record has no KYC field. Record the supplier KYC check on this trade before continuing." : `Supplier KYC is ${kyc.supplierStatus || "not recorded"}.`);
  return missing;
}

export function hardGateForStep(step: number, deal: DeskDeal, kyc: SopKyc): string | null {
  if (!firmOfferAccepted(deal)) return "Trade execution steps can be completed only after the buyer has accepted the firm offer.";
  if (kycBlocks(kyc).length) return kycBlocks(kyc).join(" ");
  const sop = sopOf(deal);
  if (step === 2) {
    const calc = buyerCalculation(deal);
    if ("error" in calc) return calc.error;
    if (!sop.confirmed.sales_contract || !sop.confirmed.proforma_invoice) return "View and confirm the Aquifert sales contract and proforma before this step can be completed.";
    if (!xeroConnected()) return XERO_BLOCKER;
  }
  if (step === 1) {
    const missing = ["supplier_sales_contract", "supplier_proforma"].filter((id) => !(deal.manualFiles ?? []).some((row) => row.docId === id));
    if (missing.length) return "Receive the supplier sales contract and the supplier proforma before this step can be completed.";
    const unchecked = ["supplier_sales_contract", "supplier_proforma"].filter((id) => sop.checks[id]?.result !== "match" && sop.checks[id]?.result !== "override");
    if (unchecked.length) return "Check the supplier sales contract and proforma against the firm offer before this step can be completed.";
    const mismatches = ["supplier_sales_contract", "supplier_proforma"].filter((id) => sop.checks[id]?.result === "mismatch");
    if (mismatches.length) return "A supplier document does not match the firm offer. Resolve the mismatch, or override it with a reason.";
  }
  if (step === 4) {
    if (!xeroConnected()) return XERO_BLOCKER;
    if (depositPercentFromTerms(deal.execution?.paymentTerms || "") && !buyerFundsLogged(sop)) {
      return "Buyer funds for the deposit must be logged before this step can be completed.";
    }
    if (sop.payments.some((row) => row.kind === "supplier_deposit") && !buyerFundsLogged(sop)) {
      return "A supplier deposit cannot be marked paid until buyer funds are logged.";
    }
  }
  if (step === 6 && sop.lc.applies && !sop.lc.versions.length) return "LC wording applies and has not been stored yet.";
  if (step === 11 && (!sop.approval || sop.approval.status !== "approved" || !sop.compliance?.passed)) {
    return "Buyer approval and a passed compliance check are required before the pack is released.";
  }
  if (step === 13) {
    const blocked = Object.values(sop.originals).some((check) => check.result === "mismatch");
    if (blocked) return "An original does not match its draft or the LC. Resolve it, or override it with a reason.";
  }
  if (step === 14 || step === 15) {
    const due = paymentDueDate(sop.clearance?.blDate || "", deal.execution?.paymentTerms || deal.firmOffer?.order.payment_terms || "");
    if ("error" in due) return due.error;
  }
  return null;
}

export function needsReason(current: SopStatus, next: SopStatus, step: number, sop: ExecutionSop) {
  if (next === "not_applicable" || next === "reopened") return true;
  if (current === "complete" && next !== "complete") return true;
  const earlierOpen = SOP_STEPS.some((item) => item.step < step && !["complete", "not_applicable"].includes(stepStatus(sop, item.step)));
  return next === "complete" && earlierOpen;
}

export function docStatus(deal: DeskDeal, doc: SopDocDef): SopDocStatus {
  const sop = sopOf(deal);
  if (stepStatus(sop, doc.step) === "not_applicable") return "not_applicable";
  if (sop.checks[doc.id]?.result === "match" || sop.originals[doc.id]?.result === "match") {
    const sent = (deal.docMail ?? []).some((row) => row.docId === doc.id && row.kind === "send");
    if (sent && doc.sentTo === "buyer") return sop.approval?.status === "approved" ? "approved" : "sent_to_buyer";
    return "checked";
  }
  if (doc.converts && (deal.aquifertCopies ?? []).some((row) => row.docId === doc.id)) return "converted";
  if (sop.studio[doc.id]) return "in_document_studio";
  if ((deal.manualFiles ?? []).some((row) => row.docId === doc.id)) return "received";
  if (doc.id === "coa" && deal.offers.some((offer) => offer.documents?.coa || offer.qualityAnswers?.coa)) return "received";
  if (doc.id === "tds" && deal.offers.some((offer) => offer.documents?.tds || offer.qualityAnswers?.tds)) return "received";
  if (doc.generated && (doc.id === "sales_contract" ? deal.salesContract : doc.id === "proforma_invoice" ? deal.pi : doc.id === "purchase_order" ? deal.supplierPackSentAt : sop.confirmed[doc.id])) {
    const sent = (deal.docMail ?? []).some((row) => row.docId === doc.id && row.kind === "send") || (doc.id === "proforma_invoice" && deal.pi?.status === "sent") || (doc.id === "sales_contract" && deal.salesContract?.status === "sent");
    return sent ? "sent_to_buyer" : "checked";
  }
  if ((deal.docMail ?? []).some((row) => row.docId === doc.id && row.kind === "request")) return "requested";
  return "not_requested";
}

export function matchesFilter(doc: SopDocDef, filter: SopFilter) {
  if (filter === "from_buyer") return doc.requestedFrom === "buyer";
  if (filter === "from_supplier") return doc.requestedFrom === "supplier";
  if (filter === "to_buyer") return doc.sentTo === "buyer";
  if (filter === "to_supplier") return doc.sentTo === "supplier";
  return true;
}

export function originalHref(deal: DeskDeal, docId: string) {
  const file = (deal.manualFiles ?? []).find((row) => row.docId === docId);
  if (file) return `/admin/desk/${deal.id}/manual-file/${docId}`;
  if (docId === "coa" || docId === "tds") {
    const offer = deal.offers.find((item) => item.documents?.[docId] || item.qualityAnswers?.[docId]);
    if (offer) return `/admin/desk/${deal.id}/supply-file/${offer.id}/${docId}`;
  }
  return null;
}

export function aquifertHref(deal: DeskDeal, docId: string) {
  if ((deal.aquifertCopies ?? []).some((row) => row.docId === docId)) return `/admin/desk/${deal.id}/aquifert-copy/${docId}`;
  if (docId === "sales_contract" && deal.salesContract) return `/admin/desk/${deal.id}/file/sales_contract`;
  if (docId === "proforma_invoice" && deal.pi) return `/admin/desk/${deal.id}/file/proforma`;
  if (docId === "coa" || docId === "tds") {
    const offer = deal.offers.find((item) => item.qualityAnswers?.[docId]);
    if (offer) return `/admin/desk/${deal.id}/supply-file/${offer.id}/${docId}?brand=aquifert`;
  }
  return null;
}

/** Buyer packets may attach only an Aquifert copy or an Aquifert-generated file. */
export function buyerAttachmentAllowed(deal: DeskDeal, docId: string) {
  const doc = SOP_DOCS.find((item) => item.id === docId);
  if (!doc || doc.sentTo !== "buyer") return false;
  if (doc.converts) return Boolean(aquifertHref(deal, docId));
  return Boolean(aquifertHref(deal, docId) || doc.generated);
}

export function textLeaksSupplier(text: string, supplierName: string) {
  const name = supplierName.trim();
  return Boolean(name && name.length > 2 && text.toLowerCase().includes(name.toLowerCase()));
}

export function textLeaksBuyerPrice(text: string, buyerPrice: number | null) {
  if (buyerPrice == null) return false;
  const plain = String(buyerPrice);
  const fixed = buyerPrice.toFixed(2);
  return text.includes(plain) || text.includes(fixed);
}
