import assert from "node:assert/strict";
import test from "node:test";
import { compareVersion } from "./compare";
import { acceptReady, audienceFor, buyerSafeText, canMove, defaultVisible, rawCrossSend, supplierSafeText } from "./rules";
import { buyerSummaryFacts } from "./templates";
import { hashUploadToken, tokenMatches } from "./tokens";
import type { BookTrade, BookVersion } from "./types";

const trade: BookTrade = {
  id: "tb-0142",
  ref: "AQ-TR-2026-0142",
  dealId: "",
  product: "Calcium Nitrate Granular",
  specification: "Calcium Nitrate Granular",
  quantityMt: 5000,
  tolerance: "±5%",
  loadPort: "Qingdao, China",
  dischargePort: "Apapa, Lagos",
  shipmentWindow: "January to February 2027",
  buyer: { company: "Sample Agro Ltd", contact: "Ada Okafor", role: "Procurement", place: "Lagos", email: "ada@sampleagro.example.com" },
  supplier: { company: "Sample Fertiliser Co.", contact: "Li Wei", role: "Export Sales", place: "Qingdao", email: "liwei@samplefert.example.com" },
  offer: {
    issuedOn: "2026-12-19T11:00:00.000Z",
    validUntil: "2026-12-24T17:00:00.000Z",
    sellPrice: 410,
    sellIncoterm: "CIF Apapa",
    buyPrice: 380,
    buyIncoterm: "CFR Apapa",
    currency: "USD",
    paymentBuy: "Irrevocable LC at sight",
    paymentSell: "30% prepayment, 70% against copy of B/L",
    packing: "50 kg PP bags with PE liner",
    inspection: "SGS",
    shipment: "January to February 2027",
    buyerConfirmedAt: "2026-12-17T16:05:00.000Z",
    supplierConfirmedAt: "2026-12-16T09:30:00.000Z",
    acceptedAt: "",
    acceptedBy: "",
  },
  stage: "negotiation",
  contextLockedAt: "",
  history: [],
  withdrawnAt: "",
  createdAt: "2026-12-19T11:00:00.000Z",
  vesselName: "MV Sample Voyager",
  vesselImo: "",
  loadingWindowStart: "8 January 2027",
  loadingWindowEnd: "10 January 2027",
  arrivedAt: "",
  berthedAt: "",
  dischargedAt: "",
  outturnMt: 0,
};

test("a draft can be requested, and a signed document cannot move on", () => {
  assert.equal(canMove("draft", "requested"), true);
  assert.equal(canMove("signed", "requested"), false);
  assert.equal(canMove("received", "verified"), true);
});

test("the firm offer can be accepted only when both sides confirmed and it is still valid", () => {
  assert.equal(acceptReady(trade, new Date("2026-12-24T12:00:00.000Z")), true);
  assert.equal(acceptReady(trade, new Date("2026-12-24T18:00:00.000Z")), false);
});

test("purchase contract v2 differs on payment", () => {
  const version = { fields: { commodity: "Calcium Nitrate Granular", quantity: "5,000 MT ±5%", price: "USD 380.00 / MT", incoterm_port: "CFR Apapa, Lagos", shipment: "January to February 2027", payment: "LC 30 days after B/L date", packing: "50 kg PP bags with PE liner" } } as BookVersion;
  const rows = compareVersion(trade, "supplier", version);
  assert.equal(rows.find((row) => row.term === "payment")?.match, false);
  assert.equal(rows.find((row) => row.term === "price")?.match, true);
});

test("COA is shown to the buyer, and documentary instructions stay hidden by default", () => {
  assert.equal(audienceFor("coa", "supplier"), "buyer");
  assert.equal(defaultVisible("documentary_instructions"), false);
  assert.equal(defaultVisible("sales_contract"), true);
});

test("a raw supplier file to the buyer needs the branding warning", () => {
  assert.equal(rawCrossSend({ kind: "supplier_raw" } as BookVersion, "buyer"), true);
  assert.equal(rawCrossSend({ kind: "aquifert_converted" } as BookVersion, "buyer"), false);
});

test("buyer and supplier serializers keep the other side out", () => {
  const facts = buyerSummaryFacts(trade, "USD 615,000.00");
  const text = JSON.stringify(facts);
  assert.equal(text.includes("Sample Fertiliser"), false);
  assert.equal(text.includes("380"), false);
  assert.equal(buyerSafeText(trade, "Sample Fertiliser Co. offered the cargo"), true);
  assert.equal(supplierSafeText(trade, "Sample Agro Ltd will pay USD 410"), true);
  assert.equal(buyerSafeText(trade, "USD 410.00 / MT CIF Apapa"), false);
});

test("upload tokens are stored hashed and match only the original token", () => {
  const token = "demo-token-value";
  const hash = hashUploadToken(token);
  assert.notEqual(hash, token);
  assert.equal(tokenMatches(token, hash), true);
  assert.equal(tokenMatches("other-token", hash), false);
});
