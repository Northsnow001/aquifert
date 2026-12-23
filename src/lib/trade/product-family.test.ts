import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { catalogueLabel, familyCatalogue, familyIdFor, groupCatalogue, mapCapabilitiesToFamily, splitCatalogueName } from "./product-family";
import { matchSuppliers, resolveProduct } from "./supplier-wechat";

const rows = [
  { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
  { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
  { id: "map", name: "MAP", category: "", synonyms: [] },
  { id: "map-g", name: "MAP 11-52", category: "", synonyms: [] },
  { id: "mcp", name: "MCP 21%", category: "", synonyms: [] },
  { id: "urea", name: "Urea", category: "", synonyms: [] },
  { id: "urea-g", name: "Urea Granular", category: "", synonyms: [] },
  { id: "mapdap", name: "MAP/DAP Granular", category: "", synonyms: [] },
];

describe("product family catalogue", () => {
  test("NPK, MAP and MCP grades are specifications of the product name", () => {
    assert.deepEqual(splitCatalogueName("NPK 15-15-15"), { product: "NPK", specification: "15-15-15" });
    assert.deepEqual(splitCatalogueName("MAP 11-52"), { product: "MAP", specification: "11-52" });
    assert.deepEqual(splitCatalogueName("MAP (12-61-0)"), { product: "MAP", specification: "12-61-0" });
    assert.deepEqual(splitCatalogueName("MCP 21%"), { product: "MCP", specification: "21%" });
    assert.deepEqual(splitCatalogueName("Urea Granular"), { product: "Urea", specification: "Granular" });
    assert.deepEqual(splitCatalogueName("Methylene Urea"), { product: "Methylene Urea", specification: "" });
    assert.deepEqual(splitCatalogueName("MAP/DAP Granular"), { product: "MAP/DAP", specification: "Granular" });
    assert.deepEqual(splitCatalogueName("Urea Phosphate (17-44-0)"), { product: "Urea Phosphate", specification: "17-44-0" });
    assert.deepEqual(splitCatalogueName("14-46-0+1S"), { product: "14-46-0+1S", specification: "" });
  });

  test("onboarding catalogue lists each product once", () => {
    const families = familyCatalogue(rows);
    assert.deepEqual(families.map((item) => item.name), ["MAP", "MAP/DAP", "MCP", "NPK", "Urea"]);
    assert.equal(resolveProduct(families, "NPK").kind, "one");
    assert.equal(resolveProduct(families, "NPK 15-15-15").kind, "one");
    assert.equal(familyIdFor(rows, "", "NPK"), familyIdFor(rows, "npk-b", "NPK 20-20-20"));
    assert.equal(catalogueLabel("NPK", "15-15-15"), "NPK 15-15-15");
  });

  test("a supplier who confirmed NPK matches an NPK grade RFQ", () => {
    const familyId = familyIdFor(rows, "", "NPK");
    const capabilities = mapCapabilitiesToFamily(rows, [{
      supplierId: "s1",
      productId: "npk-a",
      productName: "NPK 15-15-15",
      category: "",
      status: "active" as const,
      capacity: null,
      unit: "MT",
      period: "month",
      minOrder: null,
      regions: [],
      source: "onboarding" as const,
      validFrom: null,
      validTo: null,
    }]);
    const matched = matchSuppliers({
      rfqId: "rfq-npk",
      productId: familyIdFor(rows, "", "NPK 15-15-15"),
      quantity: 100,
      region: "",
      now: "2026-12-23T00:00:00.000Z",
      suppliers: [{ id: "s1", status: "active" }],
      capabilities,
      already: [],
    });
    assert.equal(familyId, familyIdFor(rows, "", "NPK 20-20-20"));
    assert.deepEqual(matched.matches.map((item) => item.supplierId), ["s1"]);
  });

  test("admin grouping keeps the product name above its specifications", () => {
    const groups = groupCatalogue([
      { id: "1", code: "P-080", name: "NPK 15-15-15", grade: "", notes: "" },
      { id: "2", code: "P-087", name: "NPK 20-20-20", grade: "", notes: "" },
      { id: "3", code: "P-052", name: "MAP", grade: "", notes: "" },
      { id: "4", code: "P-056", name: "MAP 11-52", grade: "", notes: "" },
    ]);
    const npk = groups.find((item) => item.product === "NPK");
    const map = groups.find((item) => item.product === "MAP");
    assert.equal(npk?.specifications.length, 2);
    assert.equal(map?.headerId, "3");
    assert.deepEqual(map?.specifications.map((item) => item.specification), ["11-52"]);
  });
});
