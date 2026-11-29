import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";

describe("canPreviewAqZero", () => {
  it("allows only the two preview addresses", () => {
    assert.equal(canPreviewAqZero("ayodeji.ogunmola09@gmail.com"), true);
    assert.equal(canPreviewAqZero(" Kaytoba49@gmail.com "), true);
    assert.equal(canPreviewAqZero("deji.ogunmola09@gmail.com"), false);
    assert.equal(canPreviewAqZero("demo@aquifert.local"), false);
    assert.equal(canPreviewAqZero(null), false);
  });
});
