import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planQualityPreload, preloadAttachmentId } from "@/lib/desk-hitl/fo-preload";
import type { DeskFoPack } from "@/lib/desk-hitl/types";

const empty: DeskFoPack = { attachments: [], supplierConfirmedAt: null, supplierConfirmedBy: null };

const coa = { kind: "coa" as const, filename: "coa.pdf", contentType: "application/pdf", at: "2026-12-01T10:00:00.000Z" };
const tds = { kind: "tds" as const, filename: "tds.docx", contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", at: "2026-12-01T10:05:00.000Z" };

describe("planQualityPreload", () => {
  it("attaches the selected supplier COA and TDS when the pack is empty", () => {
    const plan = planQualityPreload(empty, "offer-1", [coa, tds]);
    assert.deepEqual(plan.dropIds, []);
    assert.deepEqual(
      plan.actions.map((action) => action.id),
      [preloadAttachmentId("offer-1", "coa"), preloadAttachmentId("offer-1", "tds")],
    );
    assert.equal(plan.actions[0]?.mode, "add");
  });

  it("leaves a file that is already the current supplier copy", () => {
    const pack: DeskFoPack = {
      ...empty,
      attachments: [{ id: preloadAttachmentId("offer-1", "coa"), kind: "coa", filename: coa.filename, contentType: coa.contentType, uploadedAt: coa.at }],
    };
    const plan = planQualityPreload(pack, "offer-1", [coa]);
    assert.equal(plan.actions.length, 0);
    assert.equal(plan.dropIds.length, 0);
  });

  it("does not put a removed file back until the supplier sends a newer one", () => {
    const removed: DeskFoPack = { ...empty, seenQuality: { coa: coa.at } };
    assert.equal(planQualityPreload(removed, "offer-1", [coa]).actions.length, 0);
    const newer = { ...coa, at: "2026-12-02T10:00:00.000Z" };
    assert.equal(planQualityPreload(removed, "offer-1", [newer]).actions[0]?.mode, "add");
  });

  it("keeps a file the desk uploaded itself", () => {
    const pack: DeskFoPack = {
      ...empty,
      attachments: [{ id: "foa-manual", kind: "coa", filename: "desk-coa.pdf", contentType: "application/pdf", uploadedAt: "2026-11-01T00:00:00.000Z" }],
    };
    const plan = planQualityPreload(pack, "offer-1", [coa, tds]);
    assert.deepEqual(plan.actions.map((action) => action.source.kind), ["tds"]);
  });

  it("drops a preloaded file from a supplier who is no longer selected", () => {
    const pack: DeskFoPack = {
      ...empty,
      attachments: [{ id: preloadAttachmentId("offer-old", "coa"), kind: "coa", filename: "old.pdf", contentType: "application/pdf", uploadedAt: "2026-11-01T00:00:00.000Z" }],
    };
    const plan = planQualityPreload(pack, "offer-1", [coa]);
    assert.deepEqual(plan.dropIds, [preloadAttachmentId("offer-old", "coa")]);
    assert.equal(plan.actions[0]?.mode, "add");
  });
});
