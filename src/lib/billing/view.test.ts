import assert from "node:assert/strict";
import test from "node:test";
import { formatMoney, intervalLabel, invoiceStatusLabel, londonWhen, offerName, reasonLabel } from "./view";
import { hasActiveSubscription } from "@/lib/aq-analytics-access";

test("subscription money uses major units and keeps zero-decimal currencies whole", () => {
  assert.equal(formatMoney(4900, "gbp"), "£49.00");
  const yen = formatMoney(4900, "jpy");
  assert.equal(yen.includes("4,900"), true);
  assert.equal(yen.includes("."), false);
});

test("plan names stay the member-facing AQ names", () => {
  assert.equal(offerName("analytics"), "AQ Analytics");
  assert.equal(offerName("harvest"), "AQ Zero Harvest");
  assert.equal(offerName(null, "Subscription"), "Subscription");
  assert.equal(intervalLabel("month"), "per month");
  assert.equal(intervalLabel("year"), "per year");
});

test("billing dates use the real timestamp in London, not a fixed day", () => {
  const shown = londonWhen("2026-11-29T12:00:00.000Z");
  assert.equal(shown.includes("29"), true);
  assert.equal(shown.includes("2026"), true);
  assert.equal(shown.includes("27"), false);
});

test("a cancelled plan loses the product and the other product can stay", () => {
  assert.equal(hasActiveSubscription({ plan: "core" }, "aq_analytics"), false);
  assert.equal(hasActiveSubscription({ plan: "core" }, "aq_zero"), false);
  assert.equal(hasActiveSubscription({ plan: "growth" }, "aq_analytics"), true);
  assert.equal(hasActiveSubscription({ plan: "growth" }, "aq_zero"), false);
  assert.equal(hasActiveSubscription({ plan: "enterprise" }, "aq_analytics"), true);
  assert.equal(hasActiveSubscription({ plan: "enterprise" }, "aq_zero"), true);
  assert.equal(hasActiveSubscription(null, "aq_analytics"), false);
});

test("invoice status and reason read as billing history", () => {
  assert.equal(invoiceStatusLabel("paid"), "Paid");
  assert.equal(invoiceStatusLabel("open"), "Due");
  assert.equal(reasonLabel("subscription_cycle"), "Renewal");
  assert.equal(reasonLabel("manual"), "Invoice");
});
