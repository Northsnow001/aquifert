import assert from "node:assert/strict";
import test from "node:test";
import { costTotal } from "@/lib/aq-zero/rules";
import { offerValidity, showWelcome, visibleCatalogue } from "@/lib/aq-zero/welcome";

test("a published price is the sum of its cost lines", () => {
  assert.equal(costTotal([{ amountMinor: 40000 }, { amountMinor: 2500 }]), 42500);
});

test("offer validity counts down from the stored end and then expires", () => {
  const end = "2026-12-02T08:00:00.000Z";
  const issued = "2026-11-30T08:00:00.000Z";
  const midway = offerValidity(end, issued, Date.parse("2026-12-01T08:00:00.000Z"));
  assert.equal(midway.expired, false);
  assert.equal(midway.pct, 50);
  const done = offerValidity(end, issued, Date.parse("2026-12-03T08:00:00.000Z"));
  assert.equal(done.expired, true);
  assert.equal(done.left, "This offer has expired");
});

test("the catalogue shows only visible products that match the filter", () => {
  const products = [
    { id: "1", name: "Urea granular", grade: "46% N", category: "Nitrogen", origin: "Egypt" },
    { id: "2", name: "DAP", grade: "18-46-0", category: "Phosphate", origin: "Morocco" },
  ];
  const mine = visibleCatalogue(products, { query: "urea", category: "All", mineOnly: true, mine: ["Urea granular"] });
  assert.deepEqual(mine.map((product) => product.id), ["1"]);
  const other = visibleCatalogue(products, { query: "", category: "Phosphate", mineOnly: false, mine: [] });
  assert.deepEqual(other.map((product) => product.id), ["2"]);
});

test("the welcome tour shows once, until it is completed or replayed", () => {
  assert.equal(showWelcome(null, false), true);
  assert.equal(showWelcome("2026-11-01T00:00:00.000Z", false), false);
  assert.equal(showWelcome("2026-11-01T00:00:00.000Z", true), true);
});
