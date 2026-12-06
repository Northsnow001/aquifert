import assert from "node:assert/strict";
import test from "node:test";
import { canPreviewAqAnalytics } from "./aq-analytics-access";

test("only the two preview addresses can open AQ Analytics", () => {
  assert.equal(canPreviewAqAnalytics("kaytoba49@gmail.com"), true);
  assert.equal(canPreviewAqAnalytics(" Ayodeji.Ogunmola09@gmail.com "), true);
  assert.equal(canPreviewAqAnalytics("deji.ogunmola09@gmail.com"), false);
  assert.equal(canPreviewAqAnalytics("mol@aquifert.com"), false);
  assert.equal(canPreviewAqAnalytics("demo@aquifert.local"), false);
  assert.equal(canPreviewAqAnalytics(null), false);
});
