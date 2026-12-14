import assert from "node:assert/strict";
import test from "node:test";
import { changeProductLine, lineupFromSpeech, supplierCoversProduct } from "./product-line";

test("only a supplier who lists the product is notified", () => {
  assert.equal(supplierCoversProduct("Urea, MOP", "DAP"), false);
  assert.equal(supplierCoversProduct("Urea granular, DAP 18-46-0", "DAP"), true);
  assert.equal(supplierCoversProduct("diammonium phosphate", "DAP"), true);
  assert.equal(supplierCoversProduct("", "Urea"), false);
  assert.equal(supplierCoversProduct("CAN", "ammonium nitrate"), false);
});

test("the agent can add a product and remove one", () => {
  assert.equal(changeProductLine("Urea, DAP", ["MOP"], ["urea"]), "DAP, MOP");
  assert.equal(changeProductLine("diammonium phosphate", ["DAP"], []), "diammonium phosphate");
});

test("a lineup sentence names the products to add or remove", () => {
  assert.deepEqual(lineupFromSpeech("We can supply urea and DAP"), { add: ["urea", "DAP"], remove: [] });
  assert.deepEqual(lineupFromSpeech("We no longer supply MOP"), { add: [], remove: ["MOP"] });
});
