import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatSupplierReply, supplierReplyDelivery } from "./supplier-email";

const flattened = `Re: RFQ#129 | Please reply with your firm offer Dear Aquifert Trade Desk, Thank you for your enquiry. We are pleased to submit our firm offer for RFQ#129 under the following commercial terms: •FIRM OFFER DETAILS • •RFQ Reference:* RFQ#129 • •Product:* NPK Fertiliser (15-15-15) • •Quantity:* 3900 Metric Tonnes (MT) • •Unit Price:* USD 365 per MT • •Total Value:* USD 1,423,500 • •Currency:* USD • •Incoterm:* FOB • •Port of Loading:* Qingdao Port, China • •Packing:* 50 kg polypropylene bags • •Shipment Window:* 15-30 January 2027 • •Payment Terms:* 30% advance payment, 70% against shipping documents • •Offer Validity:* Until 24 December 2026 We look forward to your confirmation and further instructions regarding the next stage of the transaction. Best regards, Northsnow, > On 19 Dec 2026 at 23:05, Aquifert wrote: > Reply to this email with your firm offer for RFQ#129 > aquifert.com · kaytoba49@gmail.com`;

describe("supplier firm offer reply", () => {
  it("sends supplier replies to the Aquifert desk inbox", () => {
    assert.deepEqual(supplierReplyDelivery({ fromName: "Aquifert", replyTo: "kaytoba49@gmail.com" }), {
      fromName: "Aquifert",
      replyTo: "noreply@aquifert.com",
    });
  });

  it("turns the flattened RFQ#129 reply into a supplier letter", () => {
    const letter = formatSupplierReply(flattened, "Re: RFQ#129 | Please reply with your firm offer");
    assert.match(letter.body, /^Dear Aquifert Trade Desk,\n/);
    assert.match(letter.body, /Thank you for your enquiry/);
    assert.match(letter.body, /Firm offer details/);
    assert.match(letter.body, /RFQ Reference: RFQ#129/);
    assert.match(letter.body, /Product: NPK Fertiliser \(15-15-15\)/);
    assert.match(letter.body, /Unit Price: USD 365 per MT/);
    assert.match(letter.body, /Port of Loading: Qingdao Port, China/);
    assert.match(letter.body, /Offer Validity: Until 24 December 2026\n/);
    assert.match(letter.body, /We look forward to your confirmation/);
    assert.match(letter.body, /Best regards,\nNorthsnow$/);
    assert.doesNotMatch(letter.body, /RFQ Reference: RFQ#129\n\nProduct:/);
    assert.doesNotMatch(letter.body, /kaytoba49@gmail.com/);
    assert.doesNotMatch(letter.body, /Aquifert wrote/);
    assert.doesNotMatch(letter.body, /RFQ Reference:\*/);
  });

  it("keeps a reply that already has line breaks", () => {
    const letter = formatSupplierReply(
      "Dear Aquifert Trade Desk,\n\nPlease find our firm offer below.\n\nProduct: Urea\nPrice: USD 400 / MT\n\nBest regards,\nHarbour Mill\n\nOn Sun, Aquifert wrote:\n> Please reply",
      "Re: RFQ#111 | Please reply with your firm offer",
    );
    assert.equal(
      letter.body,
      "Dear Aquifert Trade Desk,\n\nPlease find our firm offer below.\n\nProduct: Urea\nPrice: USD 400 / MT\n\nBest regards,\nHarbour Mill",
    );
  });
});
