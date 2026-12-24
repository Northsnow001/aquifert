import assert from "node:assert/strict";
import test from "node:test";
import { indicationDraftText, withSpecificationLine } from "./gates";
import type { DeskDeal } from "./types";

const deal = {
  requestId: "rfq#135",
  product: "NPK",
  specification: "8-12-20",
  quantityMt: 6000,
  packing: "67kg bags",
  buyerName: "Buyer",
  buyerCompany: "",
  destination: "Nigeria",
  incoterm: "FOB",
  shipmentWindow: "4 weeks",
  offers: [],
} as unknown as DeskDeal;

test("an indication draft names the specification under the product", () => {
  const text = indicationDraftText(deal, "", "USD 900.00 / MT");
  assert.match(text, /Product: NPK\nSpecification: NPK 8-12-20\nQuantity: 6000 MT/);
});

test("a reviewed indication without a specification line gets one", () => {
  const text = withSpecificationLine("Product: NPK\nQuantity: 6000 MT", "NPK 8-12-20");
  assert.equal(text, "Product: NPK\nSpecification: NPK 8-12-20\nQuantity: 6000 MT");
});
