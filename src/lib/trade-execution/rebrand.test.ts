import assert from "node:assert/strict";
import test from "node:test";
import { applyRebrand, rebrandSwaps } from "./rebrand";

test("pairs the supplier details that are actually in the report", () => {
  const report = "Whorl Fert\nT 0551-65616300\nmill@example.com\nSouth Tower, Canton City\nAppearance White crystal\nTotal Nutrients 49.0";
  const swaps = rebrandSwaps(report, { name: "Whorl Fert", email: "mill@example.com" });
  assert.equal(swaps[0]?.kind, "logo");
  assert.equal(swaps.find((swap) => swap.kind === "name")?.replacement, "Aquifert Limited");
  assert.equal(swaps.find((swap) => swap.kind === "email")?.removed, "mill@example.com");
  assert.equal(swaps.find((swap) => swap.kind === "phone")?.removed, "0551-65616300");
  assert.match(swaps.find((swap) => swap.kind === "address")?.removed ?? "", /South Tower/);
  const cleaned = applyRebrand(report, swaps);
  assert.doesNotMatch(cleaned, /mill@example.com/);
  assert.match(cleaned, /White crystal/);
  assert.match(cleaned, /49\.0/);
});

test("a nutrient grade is not treated as a phone number", () => {
  const swaps = rebrandSwaps("MAP 12-61-00\nTotal Nutrients 49.0", { name: "Other Mill" });
  assert.equal(swaps.length, 0);
});

test("a batch number is not replaced with the Aquifert phone", () => {
  const swaps = rebrandSwaps("BATCH NUMBER: 20250526\nTotal Nitrogen 32.4", { name: "Risso" });
  assert.equal(swaps.find((swap) => swap.kind === "phone"), undefined);
});
