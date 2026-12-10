import assert from "node:assert/strict";
import test from "node:test";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { buyerDocuments, supplierDocuments } from "./document-history";

const deal = {
  id: "deal-1",
  requestId: "rfq#115",
  product: "DAP7",
  buyerEmail: "buyer@example.com",
  buyerPhone: "",
  selectedOfferId: "offer-1",
  offers: [{
    id: "offer-1",
    supplierName: "Whorl Fert",
    supplierEmail: "mill@example.com",
    documents: { coa: { filename: "coa.pdf", href: "/coa", receivedAt: "2026-12-09T08:00:00.000Z", fileId: "file-1" } },
    qualityAnswers: { coa: { at: "2026-12-09T08:00:00.000Z" } },
  }],
  sends: [{ id: "send-1", at: "2026-12-09T12:00:00.000Z", actor: "Desk", channel: "email", to: "buyer@example.com", subject: "COA", body: "COA attached" }],
  firmOffer: { status: "sent" },
  foPack: {
    attachments: [{ id: "pack-1", kind: "coa", filename: "aquifert-COA.pdf", contentType: "application/pdf", uploadedAt: "2026-12-09T11:00:00.000Z" }],
    supplierConfirmedAt: null,
    supplierConfirmedBy: null,
  },
} as unknown as DeskDeal;

test("a supplier history lists files they returned", () => {
  const named = { ...deal, documentNames: { "file-1": "Mill COA" } } as unknown as DeskDeal;
  const rows = supplierDocuments([named], { companyName: "Whorl Fert", email: "mill@example.com" }, []);
  assert.equal(rows[0]?.name, "Mill COA");
  assert.equal(rows[0]?.fileId, "file-1");
  assert.equal(rows[0]?.trade, "RFQ#115");
  assert.equal(rows[0]?.resend, undefined);
});

test("a buyer history lists files already sent, and can send them again", () => {
  const rows = buyerDocuments([deal], { email: "buyer@example.com", phone: "" });
  assert.ok(rows.some((row) => row.name === "aquifert-COA.pdf" && row.resend));
  assert.ok(rows.some((row) => row.href.includes("/fo-file/pack-1")));
});
