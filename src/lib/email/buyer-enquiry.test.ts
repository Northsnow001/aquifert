import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buyerEmailTurnText, emailOpensEnquiry, isRfqRecapConfirm, shapeBuyerEmail } from "@/lib/whatsapp/rfq-collect-logic";

describe("buyer email enquiry", () => {
  it("turns a short agent line into a letter", () => {
    const letter = shapeBuyerEmail("Daniel", "What quantity in MT, and which discharge port?");
    assert.match(letter, /^Dear Daniel,/);
    assert.match(letter, /Kind regards,\nAquifert$/);
    assert.match(letter, /What quantity in MT/);
  });

  it("leaves a letter that is already signed", () => {
    const letter = shapeBuyerEmail("Daniel", "Dear Daniel,\n\nThank you.\n\nKind regards,\nAquifert");
    assert.equal(letter, "Dear Daniel,\n\nThank you.\n\nKind regards,\nAquifert");
  });

  it("treats a product quote as a new enquiry", () => {
    assert.equal(
      emailOpensEnquiry("Please quote 5,000 MT of DAP, CFR Tianjin, shipment in March."),
      true,
    );
    assert.equal(emailOpensEnquiry("We received the firm offer. Thank you."), false);
    assert.equal(emailOpensEnquiry("We reject the proforma."), false);
  });

  it("reads a confirmation without the quoted recap", () => {
    const reply = buyerEmailTurnText(
      "Yes, this is correct.\n\nOn Thu, Dec 24, 2026 at 11:00 AM Aquifert <noreply@aquifert.com> wrote:\n\n> Product: NPK 8-12-20\n> Quantity: 6,000 MT",
    );
    assert.equal(reply, "Yes, this is correct.");
    assert.equal(isRfqRecapConfirm(reply), true);
    assert.equal(emailOpensEnquiry(reply), false);
  });
});
