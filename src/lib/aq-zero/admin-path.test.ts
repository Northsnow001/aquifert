import assert from "node:assert/strict";
import test from "node:test";
import { nextAdminStep, replyChecks, replyWindow } from "./admin-path";
import { welcomeLists } from "./welcome";

const peer = { id: "b", productLabel: "Urea", unitPrice: 400, location: "Lagos", unmatched: false, currency: "USD" };

test("a reply is checked for supplier, price, spread and location", () => {
  assert.deepEqual(replyChecks({ id: "a", productLabel: "Urea", unitPrice: null, location: "", unmatched: true, currency: "USD" }, [peer], 15), ["unmatched", "no_price", "location_missing"]);
  assert.deepEqual(replyChecks({ id: "a", productLabel: "Urea", unitPrice: 200, location: "Durban", unmatched: false, currency: "USD" }, [peer], 15), ["far_below", "location_differs"]);
  assert.deepEqual(replyChecks({ id: "a", productLabel: "Urea", unitPrice: 500, location: "Lagos", unmatched: false, currency: "USD" }, [peer], 15), ["far_above"]);
  assert.deepEqual(replyChecks({ id: "a", productLabel: "Urea", unitPrice: 410, location: "Lagos", unmatched: false, currency: "USD" }, [peer], 15), []);
});

test("the firm-offer reply window counts down from the setting", () => {
  const start = "2026-12-01T09:00:00.000Z";
  assert.equal(replyWindow(start, 48, new Date("2026-12-02T09:00:00.000Z")), "24h 0m left to reply");
  assert.equal(replyWindow(start, 48, new Date("2026-12-04T09:00:00.000Z")), "The reply window has passed.");
  assert.equal(replyWindow(null, 48), "No request time is stored.");
});

test("the overview points at the next step on the price path", () => {
  assert.equal(nextAdminStep({ weekOpen: false, received: 0, accepted: 0, live: 0 }).label, "Open a price week");
  assert.equal(nextAdminStep({ weekOpen: true, received: 2, accepted: 0, live: 0 }).href, "/admin/aq-zero/supplier-prices");
  assert.equal(nextAdminStep({ weekOpen: true, received: 0, accepted: 1, live: 0 }).href, "/admin/aq-zero/publish");
  assert.equal(nextAdminStep({ weekOpen: true, received: 0, accepted: 1, live: 3 }).href, "/admin/aq-zero/prices");
});

test("a saved welcome list replaces that group and a blank group stays as built", () => {
  const lists = welcomeLists({ biz: ["Importer", "Trader"] });
  assert.deepEqual(lists.biz, ["Importer", "Trader"]);
  assert.equal(lists.ctry.includes("Nigeria"), true);
});
