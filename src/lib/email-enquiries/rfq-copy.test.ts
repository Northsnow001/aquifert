import assert from "node:assert/strict";
import test from "node:test";
import { buyerRfqSummaryLetter, indicationEmailLetter } from "./rfq-copy";
import { parseSupplierRfqReply } from "@/lib/trade/supplier-reply";

const fields = {
  product: "Urea",
  specification: "Granular",
  quantity: "3000",
  packing: "Big Bags",
  dischargePort: "Tianjin, China",
  destination: "China",
  incoterm: "CFR",
  shipment: "January 2027",
};

test("the buyer summary names the RFQ and leaves out suppliers and prices", () => {
  const letter = buyerRfqSummaryLetter({ name: "Ada Buyer", code: "rfq#126", fields });
  assert.match(letter, /Dear Ada/);
  assert.match(letter, /RFQ#126/);
  assert.match(letter, /Product: Urea/);
  assert.match(letter, /3,000 MT/);
  assert.doesNotMatch(letter, /supplier/i);
  assert.doesNotMatch(letter, /USD/);
});

test("the indication letter shows the buyer price and not the supplier", () => {
  const letter = indicationEmailLetter({
    name: "Ada Buyer",
    code: "rfq#126",
    body: "Indication: USD 540 / MT.",
  });
  assert.match(letter, /USD 540/);
  assert.match(letter, /RFQ#126/);
  assert.doesNotMatch(letter, /Northsnow|supplier/i);
});

test("a supplier reply keeps the RFQ, the price, and a no-offer", () => {
  const quote = parseSupplierRfqReply("RFQ#126 Urea USD 500/MT CFR Tianjin");
  assert.equal(quote.rfqCode, "rfq#126");
  assert.equal(quote.unitPrice, "500");
  assert.equal(quote.incoterm, "CFR");
  assert.equal(quote.priced, true);
  const declined = parseSupplierRfqReply("RFQ#126 NO OFFER");
  assert.equal(declined.noOffer, true);
  assert.equal(declined.priced, false);
});
