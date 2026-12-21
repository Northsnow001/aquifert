import assert from "node:assert/strict";
import test from "node:test";
import { enquiryRfqFields, enquiryRfqGap } from "./rfq-fields";
import type { EmailThread } from "./logic";

const letter = `Dear Aquifert Team,

I am writing to request a price quotation for purchasing granular Urea fertilizer.

Please find the details of our requirement below:

- Product: Granular Urea
- Specification: Prilled
- Quantity: 3,000 MT
- Incoterms: CFR
- Packing: Big Bags
- Discharge Port: Tianjin, China
- Destination Port: United Kingdom
- Shipping Window: January 2027
`;

function thread(fields: EmailThread["fields"] = {}): EmailThread {
  return {
    id: "eth-4",
    reference: "AQ-ENQ-0004",
    subject: "Enquiry to buy Prilled UREA fertiliser",
    buyerEmail: "buyer@example.com",
    buyerName: "Ada Buyer",
    company: "",
    handlingMode: "ai",
    approvalMode: null,
    status: "awaiting_customer",
    assignedTo: "",
    unread: false,
    lastAt: "",
    enquiryRef: "",
    rfqNote: "",
    fields,
    createdAt: "",
    mailClass: "new_enquiry",
    materialNote: "",
    followUpsPaused: false,
  };
}

test("a urea email enquiry has the product and quantity needed to file the RFQ", () => {
  const fields = enquiryRfqFields(thread(), letter);
  assert.match(fields.product, /urea/i);
  assert.match(fields.quantity, /3000|3,000/);
  assert.equal(enquiryRfqGap(fields), "");
});

test("a saved product correction is the product filed on the RFQ", () => {
  const fields = enquiryRfqFields(
    thread({ product: { value: "UREA", source: "corrected" }, quantity: { value: "3,000 MT", source: "corrected" } }),
    letter,
  );
  assert.equal(fields.product, "UREA");
  assert.equal(fields.quantity, "3,000 MT");
  assert.equal(enquiryRfqGap(fields), "");
});
