import assert from "node:assert/strict";
import test from "node:test";
import { correctField, decideDraft, emptyBook, markDelivery, plainEmail, queueOutbound, retryQueued, setHandling, submitDraft, upsertInbound } from "./logic";

const mail = {
  idempotencyKey: "m1",
  providerMessageId: "<m1@buyer>",
  inReplyTo: "",
  references: "",
  from: "buyer@example.com",
  fromName: "Ada Buyer",
  company: "Ada Ltd",
  to: "noreply@aquifert.com",
  cc: "",
  subject: "Urea enquiry",
  text: "Please quote 5,000 MT urea to Lagos.",
  html: "<p>Please quote 5,000 MT urea to Lagos.</p><img src=\"https://tracker.example/x\">",
  receivedAt: "2026-12-16T00:00:00.000Z",
  fields: { product: { value: "Urea", confidence: 0.9, evidence: "urea" }, quantity: { value: "5000", confidence: 0.8, evidence: "5,000 MT" } },
};

test("a new email opens one thread and strips remote images", () => {
  const book = emptyBook();
  const result = upsertInbound(book, mail);
  assert.equal(result.outcome, "created");
  assert.equal(book.threads.length, 1);
  assert.equal(book.threads[0].fields.product.value, "Urea");
  assert.equal(book.messages[0].text.includes("tracker.example"), false);
  assert.equal(plainEmail(mail.html, "").includes("<img"), false);
});

test("the same message delivered twice is one thread", () => {
  const book = emptyBook();
  upsertInbound(book, mail);
  const again = upsertInbound(book, mail);
  assert.equal(again.outcome, "duplicate");
  assert.equal(book.threads.length, 1);
  assert.equal(book.messages.length, 1);
});

test("a newer email moves its thread to the top", () => {
  const book = emptyBook();
  upsertInbound(book, mail);
  upsertInbound(book, { ...mail, idempotencyKey: "later", providerMessageId: "<later@buyer>", from: "other@example.com", subject: "DAP enquiry", text: "Please quote DAP." });
  assert.equal(book.threads[0].subject, "DAP enquiry");
  upsertInbound(book, { ...mail, idempotencyKey: "reply", providerMessageId: "<reply@buyer>", inReplyTo: "<m1@buyer>", text: "Make it 6,000 MT.", receivedAt: "2026-12-16T01:00:00.000Z" });
  assert.equal(book.threads[0].subject, "Urea enquiry");
  assert.equal(book.threads.length, 2);
});

test("a reply with threading headers stays on the same thread", () => {
  const book = emptyBook();
  const first = upsertInbound(book, mail);
  const follow = upsertInbound(book, { ...mail, idempotencyKey: "m2", providerMessageId: "<m2@buyer>", inReplyTo: "<m1@buyer>", text: "Make it 6,000 MT.", fields: { quantity: { value: "6000", evidence: "6,000" } } });
  assert.equal(follow.outcome, "matched");
  assert.equal(follow.outcome === "matched" && follow.threadId, first.outcome !== "rejected" && first.threadId);
  assert.equal(book.threads.length, 1);
  assert.equal(book.threads[0].fields.quantity.value, "6000");
});

test("an ambiguous match is needs review and does not open a second enquiry silently", () => {
  const book = emptyBook();
  upsertInbound(book, mail);
  const ambiguous = upsertInbound(book, { ...mail, idempotencyKey: "m3", providerMessageId: "<m3@buyer>", subject: "Another note", ambiguous: true, text: "Following up." });
  assert.equal(ambiguous.outcome, "needs_review");
  assert.equal(book.threads.length, 2);
  assert.equal(book.threads[0].status, "needs_review");
});

test("a human correction survives a later extraction of the same field", () => {
  const book = emptyBook();
  const opened = upsertInbound(book, mail);
  assert.equal(opened.outcome !== "rejected", true);
  const threadId = opened.outcome === "rejected" ? "" : opened.threadId;
  correctField(book, threadId, "product", "Granular urea", "Ada Admin", "2026-12-16T00:01:00.000Z");
  upsertInbound(book, { ...mail, idempotencyKey: "m4", providerMessageId: "<m4@buyer>", inReplyTo: "<m1@buyer>", fields: { product: { value: "DAP", evidence: "dap" } } });
  assert.equal(book.threads[0].fields.product.value, "Granular urea");
  assert.equal(book.threads[0].fields.product.source, "corrected");
  assert.ok(book.audits.some((row) => row.action === "field.corrected"));
});

test("approval mode holds an AI draft until a person approves it", () => {
  const book = emptyBook();
  const opened = upsertInbound(book, mail);
  const threadId = opened.outcome === "rejected" ? "" : opened.threadId;
  const draft = submitDraft(book, { threadId, subject: "Re: Urea enquiry", text: "Please confirm the packing.", at: "2026-12-16T00:02:00.000Z" });
  assert.equal(draft.ok && draft.state, "pending_approval");
  const approved = decideDraft(book, { draftId: draft.ok ? draft.draftId : "", decision: "approve", actor: "Ada Admin", at: "2026-12-16T00:03:00.000Z" });
  assert.equal(approved.ok, true);
  const queued = queueOutbound(book, { threadId, actor: "Ada Admin", authorship: "ai", subject: "Re: Urea enquiry", text: "Please confirm the packing.", draftId: draft.ok ? draft.draftId : "", idempotencyKey: "send-1", at: "2026-12-16T00:03:00.000Z" });
  assert.equal(queued.ok && queued.duplicate, false);
  const sent = markDelivery(book, { messageId: queued.ok ? queued.messageId : "", status: "sent", providerMessageId: "<out@aquifert>", at: "2026-12-16T00:04:00.000Z" });
  assert.equal(sent.ok, true);
  assert.equal(book.messages.find((row) => row.direction === "out")?.authorship, "ai");
  assert.equal(markDelivery(book, { messageId: queued.ok ? queued.messageId : "", status: "sent", at: "2026-12-16T00:05:00.000Z" }).ok, true);
});

test("rejecting a draft sends nothing", () => {
  const book = emptyBook();
  const opened = upsertInbound(book, mail);
  const threadId = opened.outcome === "rejected" ? "" : opened.threadId;
  const draft = submitDraft(book, { threadId, subject: "Re: Urea", text: "Our price is USD 400.", at: "2026-12-16T00:02:00.000Z" });
  decideDraft(book, { draftId: draft.ok ? draft.draftId : "", decision: "reject", actor: "Ada Admin", reason: "No price yet.", at: "2026-12-16T00:03:00.000Z" });
  assert.equal(book.messages.some((row) => row.direction === "out"), false);
});

test("automatic mode still holds a price and records a plain reply as AI", () => {
  const book = emptyBook();
  book.approvalMode = "auto";
  const opened = upsertInbound(book, mail);
  const threadId = opened.outcome === "rejected" ? "" : opened.threadId;
  const priced = submitDraft(book, { threadId, subject: "Re: Urea", text: "The price is USD 400.", at: "2026-12-16T00:02:00.000Z" });
  assert.equal(priced.ok && priced.state, "pending_approval");
  const plain = submitDraft(book, { threadId, subject: "Re: Urea", text: "Please tell us the packing.", at: "2026-12-16T00:02:30.000Z" });
  assert.equal(plain.ok && plain.state, "approved");
});

test("human takeover holds the next AI draft", () => {
  const book = emptyBook();
  const opened = upsertInbound(book, mail);
  const threadId = opened.outcome === "rejected" ? "" : opened.threadId;
  setHandling(book, threadId, "human", "Ada Admin", "2026-12-16T00:02:00.000Z");
  const held = submitDraft(book, { threadId, subject: "Re: Urea", text: "Thanks.", at: "2026-12-16T00:03:00.000Z" });
  assert.equal(held.ok, false);
  if (!held.ok) assert.equal(held.reason, "handling_mode");
  setHandling(book, threadId, "ai", "Ada Admin", "2026-12-16T00:04:00.000Z");
  const again = submitDraft(book, { threadId, subject: "Re: Urea", text: "Thanks.", at: "2026-12-16T00:05:00.000Z" });
  assert.equal(again.ok, true);
});

test("a human reply queues once and a failed send retries the same message", () => {
  const book = emptyBook();
  const opened = upsertInbound(book, mail);
  const threadId = opened.outcome === "rejected" ? "" : opened.threadId;
  const first = queueOutbound(book, { threadId, actor: "Ada Admin", authorship: "human", subject: "Re: Urea enquiry", text: "We have this.", idempotencyKey: "human-1", at: "2026-12-16T00:02:00.000Z" });
  const second = queueOutbound(book, { threadId, actor: "Ada Admin", authorship: "human", subject: "Re: Urea enquiry", text: "We have this.", idempotencyKey: "human-1", at: "2026-12-16T00:02:01.000Z" });
  assert.equal(book.messages.filter((row) => row.direction === "out").length, 1);
  assert.equal(second.ok && second.duplicate, true);
  const id = first.ok ? first.messageId : "";
  markDelivery(book, { messageId: id, status: "failed", reason: "Mailbox login rejected.", at: "2026-12-16T00:03:00.000Z" });
  const retried = retryQueued(book, id);
  assert.equal(retried.ok && retried.duplicate, false);
  assert.equal(book.messages.filter((row) => row.direction === "out").length, 1);
});
