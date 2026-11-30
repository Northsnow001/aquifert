import assert from "node:assert/strict";
import test from "node:test";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { buyerSafeDeal, leaksSupplierData, normaliseRules, sendGuards, visibilityLock } from "@/lib/trade-execution/rules";
import { effectiveStep, planTrackerMove, trackerCell } from "@/lib/trade-execution/tracker";

const deal = {
  id: "deal-1",
  requestId: "rfq#105",
  product: "DAP",
  quantityMt: 780,
  destination: "Apapa",
  incoterm: "CFR",
  buyerPrice: 420,
  currency: "USD",
  marginPct: 4,
  offers: [{ id: "o1", supplierName: "Whorl Fert", unitPrice: 400, currency: "USD", incoterm: "FOB", quantityMt: 780, loadPort: "Yantai", destination: "Apapa", receivedAt: "", notes: "" }],
  selectedOfferId: "o1",
  messages: [],
  status: "firm_interest",
} as unknown as DeskDeal;

test("the tracker moves one step and treats a repeat as a no-op", () => {
  assert.deepEqual(planTrackerMove(null, 1), { write: [1] });
  assert.deepEqual(planTrackerMove(null, 2), { error: "The tracker starts at step 1, when the quote is accepted." });
  assert.deepEqual(planTrackerMove(1, 3), { error: "Move one step at a time." });
  assert.deepEqual(planTrackerMove(4, 4), { write: [] });
  assert.deepEqual(planTrackerMove(4, 5), { write: [5] });
  assert.equal(effectiveStep([], true), 1);
  assert.equal(effectiveStep([], false), null);
  assert.equal(trackerCell(3, 4), "done");
  assert.equal(trackerCell(4, 4), "now");
  assert.equal(trackerCell(5, 4), "pending");
});

test("locked redaction fields stay kept", () => {
  const rules = normaliseRules([{ field: "test_results_methods", label: "Test results and methods", action: "remove", locked: false }]);
  assert.equal(rules.find((rule) => rule.field === "test_results_methods")?.action, "keep");
  assert.equal(rules.find((rule) => rule.field === "supplier_name")?.action, "remove");
});

test("visibility stays locked for supplier-only, unapproved certificates and unissued files", () => {
  assert.equal(visibilityLock({ buyerCopy: "not_for_party", certificateApproved: null, issued: true }), "supplier_only");
  assert.equal(visibilityLock({ buyerCopy: "ready", certificateApproved: false, issued: true }), "certificate_not_approved");
  assert.equal(visibilityLock({ buyerCopy: "after_loading", certificateApproved: null, issued: false }), "not_issued_yet");
  assert.equal(visibilityLock({ buyerCopy: "ready", certificateApproved: null, issued: true }), null);
});

test("a buyer packet cannot carry the supplier, and a supplier packet cannot carry the buyer price", () => {
  const buyer = sendGuards({ recipient: "buyer", texts: ["DAP from Whorl Fert at 400.00"], supplierName: "Whorl Fert", supplierCost: 400, buyerPrice: 420, certificatesAreCopies: true });
  assert.equal(buyer.find((row) => row.key === "no_supplier_data_to_buyer")?.passed, false);
  const supplier = sendGuards({ recipient: "supplier", texts: ["rfq#105 order at 420.00"], supplierName: "Whorl Fert", supplierCost: 400, buyerPrice: 420, certificatesAreCopies: true });
  assert.equal(supplier.find((row) => row.key === "no_buyer_data_to_supplier")?.passed, false);
  const clean = sendGuards({ recipient: "supplier", texts: ["rfq#105 order at 400.00"], supplierName: "Whorl Fert", supplierCost: 400, buyerPrice: 420, certificatesAreCopies: true });
  assert.equal(clean.every((row) => row.passed), true);
});

test("the buyer view omits the supplier name, cost and margin", () => {
  const view = buyerSafeDeal(deal);
  assert.equal("supplierName" in view, false);
  assert.equal(leaksSupplierData(view, deal), false);
  assert.equal(leaksSupplierData({ supplierName: "Whorl Fert", unitPrice: 400, margin: 4 }, deal), true);
});
