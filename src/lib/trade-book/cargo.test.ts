import assert from "node:assert/strict";
import test from "node:test";
import { buyerDraftBlocked, buyerFactsFromReply, buyerUpdateCopy, clock, defaultMilestones, dueToSend, supplierRequestCopy } from "./cargo";
import type { BookCargoMessage, BookTrade } from "./types";

const trade = {
  ref: "AQ-TR-2026-0142",
  product: "Calcium Nitrate Granular",
  quantityMt: 5000,
  shipmentWindow: "January to February 2027",
  loadingWindowStart: "8 January 2027",
  loadingWindowEnd: "10 January 2027",
  buyer: { company: "Sample Agro Ltd", contact: "Buyer Contact", role: "", place: "", email: "buyer@example.com" },
  supplier: { company: "Sample Fertiliser Co.", contact: "Supplier Contact", role: "", place: "", email: "supplier@example.com" },
  offer: { buyPrice: 380, sellPrice: 410 },
} as BookTrade;

test("the default cadence has eleven milestones", () => {
  assert.equal(defaultMilestones().length, 11);
});

test("a supplier request does not name the buyer or the sell price", () => {
  const letter = supplierRequestCopy(trade, { key: "bagging", name: "Bagging and labelling" });
  assert.match(letter.body, /100,000/);
  assert.equal(letter.body.includes("Sample Agro"), false);
  assert.equal(letter.body.includes("410"), false);
});

test("a buyer update drafted from a reply drops the supplier name and blocks a raw file", () => {
  const facts = buyerFactsFromReply(trade, "Supplier Contact wrote: bagging is 62% complete.\nOur price remains USD 380 / MT.\nProduction finishes on 6 January.");
  const draft = buyerUpdateCopy(trade, { name: "Bagging and labelling" }, facts);
  assert.equal(draft.body.includes("Supplier Contact"), false);
  assert.equal(draft.body.includes("Sample Fertiliser"), false);
  assert.equal(draft.body.includes("380"), false);
  assert.equal(draft.body.includes("price"), false);
  assert.match(draft.body, /bagging is 62% complete/);
  assert.match(draft.body, /Production finishes on 6 January/);
  assert.equal(buyerDraftBlocked(trade, draft.body, []), "");
  assert.match(buyerDraftBlocked(trade, draft.body, [{ kind: "supplier_raw" }]), /raw supplier file/);
});

test("London clock text stays the same on the server and in the browser", () => {
  assert.equal(clock("2026-12-26T17:55:39.000Z"), "26/12/2026, 17:55:39");
});

test("a scheduled cargo message is not due before its time", () => {
  const message = { status: "scheduled", scheduledFor: "2027-01-04T09:00:00.000Z" } as BookCargoMessage;
  assert.equal(dueToSend(message, new Date("2027-01-04T08:30:00.000Z"), "Europe/London"), false);
  assert.equal(dueToSend(message, new Date("2027-01-04T09:05:00.000Z"), "Europe/London"), true);
});
