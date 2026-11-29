import assert from "node:assert/strict";
import test from "node:test";
import { formatMoney, intervalLabel, invoiceStatusLabel, offerName, reasonLabel } from "./view";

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

test("invoice status and reason read as billing history", () => {
  assert.equal(invoiceStatusLabel("paid"), "Paid");
  assert.equal(invoiceStatusLabel("open"), "Due");
  assert.equal(reasonLabel("subscription_cycle"), "Renewal");
  assert.equal(reasonLabel("manual"), "Invoice");
});
