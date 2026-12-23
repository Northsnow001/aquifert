import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";

describe("canPreviewAqZero", () => {
  it("opens AQ Zero to every admin", () => {
    assert.equal(canPreviewAqZero("kaytoba49@gmail.com"), true);
    assert.equal(canPreviewAqZero("deji.ogunmola09@gmail.com"), true);
    assert.equal(canPreviewAqZero("mol@aquifert.com"), true);
    assert.equal(canPreviewAqZero({ email: "desk@example.com", admin: true }), true);
    assert.equal(canPreviewAqZero({ email: "buyer@example.com", admin: false }), false);
    assert.equal(canPreviewAqZero("demo@aquifert.local"), false);
    assert.equal(canPreviewAqZero(null), false);
  });
});
