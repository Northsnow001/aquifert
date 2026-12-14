import assert from "node:assert/strict";
import test from "node:test";
import { documentMailStatus, documentReplyOutcome, documentThread, matchDocumentId, replyOnDocument } from "./doc-thread";
import type { DeskDeal } from "./types";

function deal(patch: Partial<DeskDeal> = {}): DeskDeal {
  return { messages: [], offers: [], ...patch } as DeskDeal;
}

test("a sent firm offer keeps its time, and a later receipt sits on the same thread", () => {
  const sent = "2026-12-14T09:20:00.000Z";
  const reply = "2026-12-14T10:40:00.000Z";
  const thread = documentThread(deal({
    firmOffer: { status: "sent", updatedAt: sent, sentAt: sent, sentTo: "buyer@example.com", order: {} as never },
    buyerEmail: "buyer@example.com",
    messages: [{ id: "m1", at: reply, from: "buyer", channel: "email", text: "Received the firm offer, thank you." }],
  }), "firm_offer");
  assert.equal(thread[0]?.kind, "send");
  assert.equal(thread[0]?.at, sent);
  assert.equal(thread[1]?.kind, "reply");
  assert.equal(thread[1]?.outcome, "received");
  const status = documentMailStatus(thread, "Sent");
  assert.equal(status.status, "Receipt confirmed by buyer");
  assert.equal(status.sentAt, sent);
  assert.equal(status.at, reply);
});

test("a second send stays on the thread after a rejection", () => {
  const thread = documentThread(deal({
    docMail: [
      { id: "b", docId: "proforma", at: "2026-12-14T12:00:00.000Z", kind: "send", party: "buyer", to: "buyer@example.com", subject: "Proforma invoice", body: "Updated copy." },
      { id: "a", docId: "proforma", at: "2026-12-14T11:00:00.000Z", kind: "reply", party: "buyer", to: "buyer@example.com", body: "Please amend the discharge port.", outcome: "changes" },
      { id: "s", docId: "proforma", at: "2026-12-14T10:00:00.000Z", kind: "send", party: "buyer", to: "buyer@example.com", subject: "Proforma invoice" },
    ],
  }), "proforma");
  assert.deepEqual(thread.map((line) => line.kind), ["send", "reply", "send"]);
  assert.equal(documentReplyOutcome("We reject this document."), "rejected");
  assert.equal(documentMailStatus(thread, "On desk").status, "Sent to buyer");
});

test("packing list and bag design are recognised in a reply", () => {
  assert.equal(matchDocumentId("Please find the packing lists attached."), "packing_list");
  assert.equal(matchDocumentId("Bag design is attached for the 50kg bags."), "bag_design");
});

test("a reply that names a document the desk added is filed on that row", () => {
  const row = replyOnDocument(deal({
    customDocuments: [{ id: "custom-phytosanitary", title: "Phytosanitary certificate", party: "supplier", createdAt: "2026-12-14T08:00:00.000Z" }],
  }), {
    at: "2026-12-14T12:00:00.000Z",
    party: "supplier",
    from: "mill@example.com",
    subject: "Phytosanitary certificate",
    text: "Please find the phytosanitary certificate.",
  });
  assert.equal(row?.docId, "custom-phytosanitary");
});
