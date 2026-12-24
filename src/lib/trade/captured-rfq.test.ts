import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveCapturedRfq } from "@/lib/trade/captured-rfq";

describe("resolveCapturedRfq", () => {
  it("reads CFR, the specification, and the destination country from the buyer summary", () => {
    const captured = resolveCapturedRfq({
      specification: "",
      incoterm: "",
      destinationPort: "China",
      destinationCountry: "",
      rawMessage: "Buyer: Deji Ogunmola, company Northsnow Ltd, product DAP, quantity 1000MT at 800 USD, bags on CFR terms to China for January 2027, with no specific specs.",
      extras: {},
      thread: [],
    });
    assert.equal(captured.incoterm, "CFR");
    assert.equal(captured.destinationCountry, "China");
    assert.equal(captured.specification, "");
  });

  it("reads the grade already written beside the product in the buyer summary", () => {
    const captured = resolveCapturedRfq({
      specification: "",
      incoterm: "",
      destinationPort: "",
      destinationCountry: "Nigeria",
      product: "NPK",
      rawMessage: "Buyer is looking for 6000MT of NPK 8-12-20 in 67kg bags, FOB.",
      extras: {},
      thread: [],
    });
    assert.equal(captured.specification, "8-12-20");
  });

  it("keeps a specification the agent stored in the extract", () => {
    const captured = resolveCapturedRfq({
      specification: "",
      incoterm: "",
      destinationPort: "",
      destinationCountry: "",
      rawMessage: "",
      extras: { rfq_extract: { form_grade: "Granular 21%", incoterm_pref: "CFR", destination: "Spain", discharge_port: "Tenerife" } },
      thread: ["Specification: Granular 21%", "Destination country: Spain", "CFR"],
    });
    assert.equal(captured.specification, "Granular 21%");
    assert.equal(captured.incoterm, "CFR");
    assert.equal(captured.destinationCountry, "Spain");
    assert.equal(captured.destinationPort, "Tenerife");
  });
});
