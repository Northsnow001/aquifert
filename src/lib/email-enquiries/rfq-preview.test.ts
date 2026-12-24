import assert from "node:assert/strict";
import test from "node:test";
import { supplierRfqPreview } from "./rfq-preview";

const fields = {
  product: "NPK",
  specification: "8-12-20",
  quantity: "6000",
  packing: "50 kg bags",
  dischargePort: "Lagos",
  destination: "Lagos",
  incoterm: "CFR",
  shipment: "March 2027",
};

test("the supplier RFQ preview shows the captured facts and leaves the buyer out", () => {
  const letter = supplierRfqPreview(fields);
  assert.match(letter, /RFQ number assigned on approval/);
  assert.match(letter, /Product: NPK/);
  assert.match(letter, /Specification: NPK 8-12-20/);
  assert.match(letter, /Quantity: 6000MT/);
  assert.match(letter, /Packing: 50 kg bags/);
  assert.match(letter, /Incoterm: CFR/);
  assert.match(letter, /Destination: Lagos/);
  assert.match(letter, /Timing: March 2027/);
  assert.doesNotMatch(letter, /@/);
  assert.doesNotMatch(letter, /USD \d/);
});

test("a blank specification still shows on the supplier RFQ", () => {
  const letter = supplierRfqPreview({ ...fields, specification: "" });
  assert.match(letter, /Specification: /);
});
