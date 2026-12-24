import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";

describe("canPreviewAqZero", () => {
  it("opens AQ Zero only to the two admin addresses", () => {
    assert.equal(canPreviewAqZero("kaytoba49@gmail.com"), true);
    assert.equal(canPreviewAqZero(" Kaytoba49@gmail.com "), true);
    assert.equal(canPreviewAqZero("deji.ogunmola09@gmail.com"), true);
    assert.equal(canPreviewAqZero({ email: "deji.ogunmola09@gmail.com", admin: true }), true);
    assert.equal(canPreviewAqZero("mol@aquifert.com"), false);
    assert.equal(canPreviewAqZero("campbell@aquifert.com"), false);
    assert.equal(canPreviewAqZero("ayodeji.ogunmola09@gmail.com"), false);
    assert.equal(canPreviewAqZero({ email: "desk@example.com", admin: true }), false);
    assert.equal(canPreviewAqZero({ email: "buyer@example.com", admin: false }), false);
    assert.equal(canPreviewAqZero("demo@aquifert.local"), false);
    assert.equal(canPreviewAqZero(null), false);
  });
});
