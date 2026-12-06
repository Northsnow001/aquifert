import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { firmOfferEmailDocument, firmOfferEmailFromMarkdown, firmOfferLetterMarkdown } from "@/lib/firm-order/offer-email";
import { parseFirmOrder } from "@/lib/firm-order/types";

describe("firmOfferEmailDocument", () => {
  it("uses the firm offer document, not the old plain letter", () => {
    const order = parseFirmOrder({
      document: "firm_offer",
      reference: "rfq#105",
      order_ref: "FO-0105",
      product: "DAP",
      form_grade: "high grade",
      packing: "34kg bags",
      origin: "Any origin",
      quantity_mt: 780,
      buyerPrice: 840,
      incoterm: "FOB",
      discharge_port: "Nigeria",
      shipping: "Within 2 weeks",
      payment_terms: "SBLC",
      buyer: { name: "Harbour Buyer", email: "buyer@example.com", phone: "+234" },
    });
    assert.ok(order);
    const mail = firmOfferEmailDocument({ order, note: "" });
    assert.match(mail.html, /Dear Harbour Buyer/);
    assert.match(mail.html, /firm offer on behalf of Aquifert for the DAP/);
    assert.match(mail.html, /34kg bags/);
    assert.match(mail.html, /Any origin/);
    assert.match(mail.html, /high grade/);
    assert.match(mail.html, /USD 840\.00 per MT FOB Nigeria/);
    assert.match(mail.html, /duty unpaid, customs uncleared and taxes unpaid/);
    assert.match(mail.html, /As per load port Certificate of Analysis/);
    assert.match(mail.html, /As per applicable FOB rules/);
    assert.match(mail.html, /Law of England and Wales/);
    assert.match(mail.html, /Matt O&#39;Leary/);
    assert.match(mail.html, /Company Registration No: 14506592/);
    assert.match(mail.html, /subject to confirmation within the validity period/);
    assert.match(mail.text, /780 MT \+\/- 5% at Seller's option/);
    assert.match(mail.text, /Within 2 weeks from loading port at Seller's option/);
    assert.doesNotMatch(mail.text, /Reply YES/);
    assert.doesNotMatch(mail.html, /PREPAYMENT ALLOCATION/);
    const letter = firmOfferLetterMarkdown({ order, note: "I have just received an updated price." });
    assert.match(letter, /Dear Harbour Buyer/);
    assert.match(letter, /I have just received an updated price/);
    assert.match(letter, /\*\*Product:\*\*/);
    assert.match(letter, /\*\*Shipping window:\*\*/);
    assert.doesNotMatch(letter, /Delivery window/);
    assert.doesNotMatch(letter, /Shipment Period/);
    assert.match(letter, /SBLC/);
    assert.doesNotMatch(letter, /Reply YES/);
    const edited = firmOfferEmailFromMarkdown(letter.replace("I have just received an updated price.", "This is the revised offer."));
    assert.match(edited.html, /revised offer/);
    assert.match(edited.html, /DAP/);
    assert.match(edited.html, /logo-v2.png/);
    assert.match(edited.text, /USD 840.00 per MT/);
  });
});
