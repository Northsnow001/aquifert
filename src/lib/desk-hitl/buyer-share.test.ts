import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buyerShareBlock, buyerShown } from "@/lib/desk-hitl/buyer-share";
import type { DeskDeal } from "@/lib/desk-hitl/types";

function deal(patch: Partial<DeskDeal>): DeskDeal {
  return { id: "deal-1", offers: [], messages: [], ...patch } as DeskDeal;
}

describe("buyer document visibility", () => {
  it("keeps a sent firm offer on the buyer's documents until the desk hides it", () => {
    const sent = deal({ firmOffer: { status: "sent" } as DeskDeal["firmOffer"] });
    assert.equal(buyerShown(sent, "firm_offer"), true);
    assert.equal(buyerShown({ ...sent, buyerVisible: { firm_offer: false } }, "firm_offer"), false);
  });

  it("shows a ticked certificate only as an Aquifert copy", () => {
    const raw = deal({
      selectedOfferId: "offer-1",
      offers: [{ id: "offer-1", documents: { coa: { filename: "mill.pdf" } } }] as DeskDeal["offers"],
    });
    assert.equal(buyerShareBlock(raw, "coa"), "");
    assert.equal(buyerShown(raw, "coa"), false);
    assert.equal(buyerShown({ ...raw, buyerVisible: { coa: true } }, "coa"), true);
    const packing = deal({ manualFiles: [{ docId: "packing_list", fileId: "f", filename: "pack.pdf", contentType: "application/pdf", uploadedAt: "" }] });
    assert.match(buyerShareBlock(packing, "packing_list"), /Aquifert copy/);
    assert.equal(buyerShown({ ...packing, aquifertCopies: [{ docId: "packing_list", fileId: "c", filename: "aq.pdf", contentType: "application/pdf", convertedAt: "" }], buyerVisible: { packing_list: true } }, "packing_list"), true);
  });

  it("never shows a supplier cost document", () => {
    const row = deal({ buyerVisible: { purchase_order: true }, supplierPackSentAt: "2026-12-14T00:00:00.000Z" });
    assert.match(buyerShareBlock(row, "purchase_order"), /supplier cost/);
    assert.equal(buyerShown(row, "purchase_order"), false);
  });

  it("never shows a supplier original that still needs an Aquifert copy", () => {
    const row = deal({
      buyerVisible: { supplier_sales_contract: true },
      manualFiles: [{ docId: "supplier_sales_contract", fileId: "f", filename: "mill-contract.pdf", contentType: "application/pdf", uploadedAt: "" }],
    });
    assert.match(buyerShareBlock(row, "supplier_sales_contract"), /Aquifert copy|supplier cost/);
    assert.equal(buyerShown(row, "supplier_sales_contract"), false);
  });
});
