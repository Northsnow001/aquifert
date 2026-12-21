import assert from "node:assert/strict";
import test from "node:test";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import {
  amountInWords,
  buyerAttachmentAllowed,
  buyerCalculation,
  calculateMoney,
  canMarkSupplierDeposit,
  dateGap,
  emptySop,
  firmOfferAccepted,
  hardGateForStep,
  verbatimLc,
  kycBlocks,
  needsReason,
  paymentDueDate,
  roundMoney,
  supplierCalculation,
  textLeaksBuyerPrice,
  textLeaksSupplier,
} from "./sop";

const deal = {
  id: "deal-1",
  requestId: "rfq#130",
  product: "Urea",
  quantityMt: 1000,
  currency: "USD",
  buyerPrice: 540,
  quoteAcceptedAt: "2026-12-21T10:00:00.000Z",
  updatedAt: "2026-12-21T10:00:00.000Z",
  offers: [{ id: "offer-1", supplierName: "Harbour Mill", unitPrice: 500, currency: "USD", quantityMt: 1000 }],
  selectedOfferId: "offer-1",
  messages: [],
  execution: { paymentTerms: "30% deposit, balance 30 days", packing: "", origin: "", destinationPort: "", incoterm: "CFR", shipmentWindow: "", inspection: "", documentation: "", specification: "", urgency: "", notes: "", confirmedAt: "2026-12-21T10:00:00.000Z" },
} as unknown as DeskDeal;

const kycOk = { buyerStatus: "approved", buyerComplete: true, supplierStatus: "complete", supplierComplete: true, supplierFieldMissing: false };

test("a trade enters the guide only after the buyer accepted the firm offer", () => {
  assert.equal(firmOfferAccepted(deal), true);
  assert.equal(firmOfferAccepted({ ...deal, quoteAcceptedAt: null }), false);
});

test("incomplete KYC blocks step 0 completion and every later step", () => {
  const missing = kycBlocks({ buyerStatus: "pending", buyerComplete: false, supplierStatus: "pending", supplierComplete: false, supplierFieldMissing: true });
  assert.match(missing.join(" "), /Buyer KYC/);
  assert.match(missing.join(" "), /no KYC field/);
  assert.equal(hardGateForStep(1, deal, { ...kycOk, buyerComplete: false, buyerStatus: "pending" })?.includes("Buyer KYC"), true);
  assert.equal(hardGateForStep(0, deal, { ...kycOk, buyerComplete: false })?.includes("Buyer KYC"), true);
  assert.equal(hardGateForStep(0, deal, kycOk), null);
});

test("a trade without firm-offer acceptance cannot complete an execution step", () => {
  assert.match(hardGateForStep(0, { ...deal, quoteAcceptedAt: null }, kycOk) || "", /accepted the firm offer/);
});

test("step 2 stays blocked while Xero is not connected", () => {
  const ready = {
    ...deal,
    executionSop: { ...emptySop(), confirmed: { sales_contract: { at: "2026-12-21T10:00:00.000Z", by: "Desk" }, proforma_invoice: { at: "2026-12-21T10:00:00.000Z", by: "Desk" } } },
  };
  assert.match(hardGateForStep(2, ready, kycOk) || "", /Xero is not connected/);
});

test("LC wording is kept exactly as entered", () => {
  const text = "  46A Documents required:\n+ signed commercial invoice  ";
  assert.equal(verbatimLc(text), text);
});

test("USD per metric ton times metric tons reconciles, including deposit and words", () => {
  const calc = calculateMoney({ unitPrice: 540, quantityMt: 1000, currency: "USD", depositPercent: 30 });
  assert.equal("error" in calc, false);
  if ("error" in calc) return;
  assert.equal(calc.lineTotal, 540000);
  assert.equal(calc.grandTotal, 540000);
  assert.equal(calc.deposit, 162000);
  assert.equal(calc.balance, 378000);
  assert.equal(roundMoney((calc.deposit ?? 0) + (calc.balance ?? 0)), calc.grandTotal);
  assert.equal(calc.words, amountInWords(540000, "USD"));
  assert.match(calc.words, /five hundred and forty thousand US dollars/);
});

test("rounding keeps the line total equal to unit price times quantity", () => {
  const calc = calculateMoney({ unitPrice: 540.125, quantityMt: 3, currency: "USD" });
  assert.equal("error" in calc, false);
  if ("error" in calc) return;
  assert.equal(calc.lineTotal, 1620.38);
  assert.equal(calc.grandTotal, calc.subtotal);
});

test("a missing price or quantity blocks the calculation", () => {
  assert.equal("error" in calculateMoney({ unitPrice: 0, quantityMt: 10, currency: "USD" }), true);
  assert.equal("error" in calculateMoney({ unitPrice: 10, quantityMt: 0, currency: "USD" }), true);
});

test("buyer figures use the buyer price and supplier figures use the supplier price", () => {
  const buyer = buyerCalculation(deal);
  const supplier = supplierCalculation(deal);
  assert.equal("error" in buyer, false);
  assert.equal("error" in supplier, false);
  if ("error" in buyer || "error" in supplier) return;
  assert.equal(buyer.unitPrice, 540);
  assert.equal(supplier.unitPrice, 500);
  assert.equal(buyer.grandTotal, 540000);
  assert.equal(supplier.grandTotal, 500000);
  assert.notEqual(buyer.grandTotal, supplier.grandTotal);
});

test("a supplier deposit cannot be marked paid before buyer funds are logged", () => {
  const sop = emptySop();
  assert.equal(canMarkSupplierDeposit(sop), false);
  sop.payments.push({ id: "pay-1", at: "2026-12-21T10:00:00.000Z", actor: "Desk", kind: "buyer_funds", amount: 162000, currency: "USD", payer: "Buyer", payee: "Aquifert", paidOn: "2026-12-21", reference: "TT-1", evidenceName: "" });
  assert.equal(canMarkSupplierDeposit(sop), true);
});

test("payment due date is the BL date plus the agreed days", () => {
  const due = paymentDueDate("2026-12-01", "balance 30 days");
  assert.equal("error" in due, false);
  if ("error" in due) return;
  assert.equal(due.dueDate, "2026-12-31");
  assert.equal(due.calculation, "2026-12-01 + 30 days = 2026-12-31");
});

test("a BL date that misses the expected date is flagged", () => {
  assert.equal(dateGap("2026-12-20", "2026-12-22"), "The bill of lading date 2026-12-22 does not match the expected date 2026-12-20.");
  assert.equal(dateGap("2026-12-20", "2026-12-20"), null);
});

test("not applicable, reopen, and out-of-order completion need a reason", () => {
  const sop = emptySop();
  assert.equal(needsReason("not_started", "not_applicable", 4, sop), true);
  assert.equal(needsReason("complete", "reopened", 2, sop), true);
  assert.equal(needsReason("not_started", "complete", 3, sop), true);
  assert.equal(needsReason("in_progress", "complete", 0, sop), false);
});

test("a buyer attachment is refused when only the supplier original exists", () => {
  const withOriginal = {
    ...deal,
    manualFiles: [{ docId: "coa", fileId: "manual-1", filename: "supplier-coa.pdf", contentType: "application/pdf", uploadedAt: "2026-12-21T10:00:00.000Z" }],
  };
  assert.equal(buyerAttachmentAllowed(withOriginal, "coa"), false);
  assert.equal(buyerAttachmentAllowed({ ...withOriginal, aquifertCopies: [{ docId: "coa", fileId: "copy-1", filename: "aquifert-coa.pdf", contentType: "application/pdf", convertedAt: "2026-12-21T11:00:00.000Z" }] }, "coa"), true);
});

test("supplier identity and the buyer price are detected in outbound text", () => {
  assert.equal(textLeaksSupplier("Please find the Harbour Mill certificate", "Harbour Mill"), true);
  assert.equal(textLeaksSupplier("Please find the Aquifert certificate", "Harbour Mill"), false);
  assert.equal(textLeaksBuyerPrice("Buyer price USD 540.00 / MT", 540), true);
  assert.equal(textLeaksBuyerPrice("Supplier cost stays on the desk", 540), false);
});
