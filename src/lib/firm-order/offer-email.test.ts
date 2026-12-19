import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ensureOfferLines, fillBlankOfferLines, fillBlankOrderFromLetter, firmOfferEmailDocument, firmOfferEmailFromMarkdown, firmOfferLetterMarkdown, firmOfferMissing } from "@/lib/firm-order/offer-email";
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
      load_port: "Qingdao",
      inspection: "SGS",
      shipping: "Within 2 weeks",
      payment_terms: "SBLC",
      buyer: { name: "Harbour Buyer", email: "buyer@example.com", phone: "+234" },
    });
    assert.ok(order);
    const mail = firmOfferEmailDocument({ order, note: "" });
    assert.match(mail.html, /Hi Harbour,/);
    assert.match(mail.html, /Great to receive the confirmation/);
    assert.match(mail.html, /We can confirm as closed as per our outline below/);
    assert.match(mail.html, /font-family:'Segoe UI','Segoe UI Variable Text',sans-serif/);
    assert.match(mail.html, /font-size:11pt/);
    assert.match(mail.html, /font-weight:400/);
    assert.match(mail.html, /<table role="presentation"/);
    assert.match(mail.html, /Product:<\/td><td[^>]*>DAP</);
    assert.doesNotMatch(mail.html, /width:170px/);
    assert.doesNotMatch(mail.html, /logo-v2\.png/);
    assert.match(mail.html, /34kg bags/);
    assert.match(mail.html, /Any origin/);
    assert.match(mail.html, /high grade/);
    assert.match(mail.html, /USD 840 \/MT FOB Nigeria duty unpaid, taxes unpaid and customs uncleared/);
    assert.match(mail.html, /FOB Nigeria duty unpaid, customs uncleared and taxes unpaid/);
    assert.match(mail.html, /As per FOB Incoterm/);
    assert.match(mail.html, /MOL/);
    assert.match(mail.html, /mol@aquifert\.com \| www\.aquifert\.com/);
    assert.doesNotMatch(mail.html, /Company No\. 14506592/);
    assert.doesNotMatch(mail.html, /Law of England and Wales/);
    assert.doesNotMatch(mail.html, /As per load port Certificate/);
    assert.doesNotMatch(mail.text, /Harbour Buyer/);
    assert.match(mail.html, /pressing the supplier to ensure this remains an urgent order/);
    assert.match(mail.text, /Product:          DAP/);
    assert.match(mail.text, /Load port:        Qingdao/);
    assert.match(mail.text, /Inspection:       SGS/);
    assert.match(mail.text, /Shipment Period:  Within 2 weeks/);
    assert.match(mail.text, /780MTS \+\/- 5% at seller option/);
    assert.doesNotMatch(mail.text, /Reply YES/);
    assert.doesNotMatch(mail.text, /Matt O'Leary/);
    assert.doesNotMatch(mail.html, /PREPAYMENT ALLOCATION/);
    assert.doesNotMatch(mail.html, /RFQ/);
    const letter = firmOfferLetterMarkdown({ order, note: "I have just received an updated price." });
    assert.match(letter, /Hi Harbour,/);
    assert.match(letter, /I have just received an updated price/);
    assert.match(letter, /Shipment Period:  Within 2 weeks/);
    assert.doesNotMatch(letter, /Delivery window/);
    assert.match(letter, /SBLC/);
    assert.match(letter, /Best,\nMOL/);
    const edited = firmOfferEmailFromMarkdown(letter.replace("I have just received an updated price.", "This is the revised offer."));
    assert.match(edited.html, /revised offer/);
    assert.match(edited.text, /This is the revised offer/);
    assert.match(edited.text, /Product:          DAP/);
    assert.match(edited.html, /<td[^>]*>DAP</);
    const emphasised = firmOfferEmailFromMarkdown(letter.replace("Great to receive the confirmation.", "**Please see the suggested container loading below**"));
    assert.match(emphasised.html, /<strong style="[^"]*font-weight:700[^"]*">Please see the suggested container loading below<\/strong>/);
    assert.doesNotMatch(edited.html, /logo-v2\.png/);
    assert.match(edited.text, /USD 840 \/MT/);
    const filled = { ...order, free_days: "14", law: "English law", validity: "7 days" };
    const merged = fillBlankOfferLines(letter, filled);
    assert.match(merged, /Free Days:\s+14/);
    assert.match(merged, /Law:\s+English law/);
    assert.match(merged, /Validity:\s+7 days/);
    const partial = letter.replace(/Origin:\s+Any origin/, "Origin:          C").replace(/Law:\s*$/m, "Law:              B");
    const completed = fillBlankOfferLines(partial, { ...filled, origin: "China", law: "British" });
    assert.match(completed, /Origin:\s+China/);
    assert.doesNotMatch(completed, /Origin:\s+C\b/);
    assert.match(completed, /Law:\s+British/);
    assert.doesNotMatch(completed, /Law:\s+B\b/);
    const missing = firmOfferMissing(filled, letter);
    assert.equal(missing.includes("Free Days"), false);
    assert.equal(missing.includes("Law"), false);
    assert.equal(missing.includes("Validity"), false);
    assert.equal(firmOfferMissing({ ...filled, validity: "" }, letter).includes("Validity"), true);
    const shown = letter.replace(/Inspection:\s+SGS/, "Inspection:       SGS");
    const blank = { ...filled, inspection: "", load_port: "" };
    const recovered = fillBlankOrderFromLetter(blank, shown);
    assert.equal(recovered.inspection, "SGS");
    const older = shown.replace(/Load port:.*\n\n?/, "");
    const restored = ensureOfferLines(older, { ...recovered, load_port: "Qingdao" });
    assert.match(restored, /Load port:\s+Qingdao/);
    assert.equal(firmOfferMissing(recovered, fillBlankOfferLines(restored, recovered)).includes("Inspection"), false);
  });
});
