import assert from "node:assert/strict";
import test from "node:test";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { tradeFiles } from "@/components/admin/desk-shortlists/present";
import { documentCatalogue } from "@/lib/trade-execution/documents";

const deal = {
  id: "deal-1",
  requestId: "rfq#105",
  product: "DAP",
  offers: [],
  messages: [],
} as unknown as DeskDeal;

test("a saved Document Studio copy appears on the trade execution documents tab", () => {
  const rows = documentCatalogue(
    {
      ...deal,
      aquifertCopies: [{ docId: "documentary_instructions", fileId: "copy-1", filename: "aquifert-documentary_instructions.pdf", contentType: "application/pdf", convertedAt: "2026-12-20T00:00:00.000Z" }],
    },
    new Set(),
  );
  const row = rows.find((item) => item.id === "documentary_instructions");
  assert.equal(row?.madeBy, "Aquifert");
  assert.equal(row?.issued, true);
  assert.equal(row?.supplierCopy, "ready");
  assert.equal(row?.href, "/admin/desk/deal-1/aquifert-copy/documentary_instructions");
});

test("a saved purchase contract is added to the trade execution documents tab", () => {
  const rows = documentCatalogue(
    {
      ...deal,
      customDocuments: [{ id: "purchase_contract", title: "Purchase contract", party: "supplier", createdAt: "2026-12-20T00:00:00.000Z" }],
      aquifertCopies: [{ docId: "purchase_contract", fileId: "copy-2", filename: "aquifert-purchase_contract.pdf", contentType: "application/pdf", convertedAt: "2026-12-20T00:00:00.000Z" }],
    },
    new Set(),
  );
  const row = rows.find((item) => item.id === "purchase_contract");
  assert.equal(row?.name, "Purchase contract");
  assert.equal(row?.href, "/admin/desk/deal-1/aquifert-copy/purchase_contract");
});

test("a saved Document Studio copy appears on the trade negotiation documents tab", () => {
  const rows = tradeFiles({
    ...deal,
    buyerName: "Buyer",
    aquifertCopies: [{ docId: "documentary_instructions", fileId: "copy-1", filename: "aquifert-documentary_instructions.pdf", contentType: "application/pdf", convertedAt: "2026-12-20T00:00:00.000Z" }],
  });
  const row = rows.find((item) => item.id === "documentary_instructions");
  assert.equal(row?.status, "Aquifert copy saved");
  assert.equal(row?.href, "/admin/desk/deal-1/aquifert-copy/documentary_instructions");
});
