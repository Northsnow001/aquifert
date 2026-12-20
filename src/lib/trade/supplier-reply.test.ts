import assert from "node:assert/strict";
import test from "node:test";
import { looksLikeSupplierRfqReply, parseSupplierRfqReply } from "./supplier-reply";

test("a price-only reply uses the last RFQ that was asked", () => {
  assert.equal(looksLikeSupplierRfqReply("USD 480/MT FOB", "rfq#126"), true);
  const parsed = parseSupplierRfqReply("USD 480/MT FOB Qingdao", "rfq#126");
  assert.equal(parsed.rfqCode, "rfq#126");
  assert.equal(parsed.unitPrice, "480");
  assert.equal(parsed.loadPort.toLowerCase().includes("qingdao") || parsed.incoterm === "FOB", true);
});

test("a greeting is not treated as a quote", () => {
  assert.equal(looksLikeSupplierRfqReply("Hello, how are you?", "rfq#126"), false);
});
