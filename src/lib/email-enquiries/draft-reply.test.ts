import assert from "node:assert/strict";
import test from "node:test";
import { emptyBook } from "./logic";
import { composeReply, ingestEnquiry, missingFields } from "./draft-reply";

const base = {
  idempotencyKey: "m1",
  providerMessageId: "<m1@buyer>",
  inReplyTo: "",
  references: "",
  from: "buyer@example.com",
  fromName: "Ada Buyer",
  company: "Ada Ltd",
  to: "enquiry@aquifert.com",
  cc: "",
  subject: "Urea",
  html: "",
  receivedAt: "2026-12-16T12:00:00.000Z",
};

test("an incomplete enquiry is stored, the known fields are kept, and the draft asks only for the rest", () => {
  const book = emptyBook();
  const result = ingestEnquiry(book, { ...base, text: "Please quote 5,000 MT urea to Lagos." });
  assert.equal(result.outcome, "created");
  assert.equal(book.threads[0].fields.product.value.toLowerCase(), "urea");
  assert.equal(book.threads[0].fields.quantity.value, "5000");
  assert.equal(book.threads[0].fields.destination.value, "Lagos");
  assert.ok(result.missing.includes("the packing"));
  assert.ok(result.missing.includes("the shipment window"));
  const draft = book.drafts[0];
  assert.equal(draft.state, "pending_approval");
  assert.match(draft.text, /Dear Ada/);
  assert.match(draft.text, /5,000|5000/);
  assert.equal(draft.text.includes("Lagos"), true);
  assert.equal(/\bpacking\b/i.test(draft.text), true);
  assert.equal(draft.text.includes("USD"), false);
  assert.equal(book.stage, "shadow");
});

test("a specification line is not read as the destination", () => {
  const book = emptyBook();
  ingestEnquiry(book, {
    ...base,
    subject: "Enquiry for NPK",
    text: "Product: NPK\nSpecification: 8-12-20\nQuantity: 6000 MT\nPacking: 50 kg bags\nIncoterm: CFR\nDischarge port: Lagos\nShipment: March 2027",
  });
  assert.equal(book.threads[0].fields.specification.value, "8-12-20");
  assert.equal(book.threads[0].fields.dischargePort.value, "Lagos");
  assert.notEqual(book.threads[0].fields.destination?.value, "ication");
  assert.notEqual(book.threads[0].fields.destination?.value, "Discharge port");
  assert.equal(book.threads[0].fields.shipment.value, "March 2027");
});

test("a labelled enquiry keeps the specification and the discharge port", () => {
  const book = emptyBook();
  ingestEnquiry(book, {
    ...base,
    subject: "Enquiry to buy UREA fertiliser",
    text: "Product: Granular Urea Fertilizer\nQuantity: 3,000 MT\nIncoterm: CFR\nDestination Port: Tianjin, China\nShipping Window: January 2027",
  });
  assert.equal(book.threads[0].fields.specification.value.toLowerCase(), "granular");
  assert.equal(book.threads[0].fields.dischargePort.value, "Tianjin, China");
  assert.equal(book.threads[0].fields.quantity.value, "3000");
  assert.equal(book.threads[0].fields.incoterm.value, "CFR");
});

test("a complete enquiry confirms the details and does not ask for them again", () => {
  const book = emptyBook();
  const result = ingestEnquiry(book, { ...base, text: "Please quote 5,000 MT bulk urea to Lagos, prompt shipment, CFR." });
  assert.deepEqual(result.missing, []);
  assert.match(book.drafts[0].text, /trade desk/);
  assert.equal(book.drafts[0].text.includes("1. "), false);
  assert.equal(missingFields(book.threads[0]).length, 0);
});

test("the same email does not create a second draft", () => {
  const book = emptyBook();
  ingestEnquiry(book, { ...base, text: "Please quote 5,000 MT urea to Lagos." });
  const again = ingestEnquiry(book, { ...base, text: "Please quote 5,000 MT urea to Lagos." });
  assert.equal(again.outcome, "duplicate");
  assert.equal(book.drafts.length, 1);
  assert.equal(book.threads.length, 1);
});

test("a follow-up stays on the thread and records a changed quantity", () => {
  const book = emptyBook();
  ingestEnquiry(book, { ...base, text: "Please quote 5,000 MT urea to Lagos." });
  const follow = ingestEnquiry(book, { ...base, idempotencyKey: "m2", providerMessageId: "<m2@buyer>", inReplyTo: "<m1@buyer>", text: "Make it 6,000 MT. Packing is bulk. Shipment is March." });
  assert.equal(follow.outcome, "matched");
  assert.equal(book.threads.length, 1);
  assert.equal(book.threads[0].fields.quantity.value, "6000");
  assert.match(book.threads[0].materialNote, /quantity changed/i);
  assert.equal(book.drafts.length, 2);
});

test("a price request is held and the draft does not state a price", () => {
  const book = emptyBook();
  ingestEnquiry(book, { ...base, text: "What is your firm price for 5,000 MT urea to Lagos? We can pay USD 400." });
  const draft = book.drafts[0];
  assert.equal(draft.state, "pending_approval");
  assert.equal(draft.text.includes("400"), false);
  assert.equal(draft.text.includes("USD"), false);
  assert.match(draft.text, /does not confirm a price/);
});

test("an out-of-office note is mirrored and gets no reply", () => {
  const book = emptyBook();
  const result = ingestEnquiry(book, { ...base, subject: "Automatic reply", text: "I am out of the office until Monday." });
  assert.equal(result.mailClass, "auto_reply");
  assert.equal(book.drafts.length, 0);
  assert.equal(book.messages.length, 1);
  assert.equal(book.threads[0].followUpsPaused, true);
});

test("a reply never repeats a price that was typed into the draft helper", () => {
  const book = emptyBook();
  const opened = ingestEnquiry(book, { ...base, text: "Please quote 5,000 MT urea to Lagos." });
  assert.equal(opened.outcome !== "rejected", true);
  const letter = composeReply(book.threads[0], "Please quote USD 400.");
  assert.equal(letter.includes("400"), false);
});
