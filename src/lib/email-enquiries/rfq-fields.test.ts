import assert from "node:assert/strict";
import test from "node:test";
import { emptyBook, upsertInbound } from "./logic";
import { enquiryRfqFields, enquiryRfqGap } from "./rfq-fields";

test("a corrected destination is kept and the discharge port is read from the letter", () => {
  const book = emptyBook();
  upsertInbound(book, {
    idempotencyKey: "m1",
    providerMessageId: "<m1@buyer>",
    inReplyTo: "",
    references: "",
    from: "buyer@example.com",
    fromName: "Ada Buyer",
    company: "",
    to: "info@aquifert.co",
    cc: "",
    subject: "Enquiry to buy UREA fertiliser",
    text: "Product: Granular Urea Fertilizer\nQuantity: 3,000 MT\nPacking: Big Bags\nIncoterm: CFR\nDestination Port: Tianjin, China\nShipping Window: January 2027",
    html: "",
    receivedAt: "2026-12-20T12:00:00.000Z",
  });
  const thread = book.threads[0];
  thread.fields.destination = { value: "United Kingdom", source: "corrected" };
  const fields = enquiryRfqFields(thread, book.messages[0].text);
  assert.equal(fields.product.toLowerCase(), "urea");
  assert.equal(fields.specification.toLowerCase(), "granular");
  assert.equal(fields.quantity, "3000");
  assert.equal(fields.dischargePort, "Tianjin, China");
  assert.equal(fields.destination, "United Kingdom");
  assert.equal(enquiryRfqGap(fields), "");
  assert.equal(enquiryRfqGap({ ...fields, product: "" }), "Add the product before sending the RFQ.");
});
