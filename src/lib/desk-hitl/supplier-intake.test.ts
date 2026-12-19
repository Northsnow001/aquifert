import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DOCX_MIME, firmOfferReplyAsk, resolveUploadType, supplierFormWechatText, supplierOpenIdForEmail, uploadAllowed } from "@/lib/desk-hitl/supplier-intake";

describe("supplierFormWechatText", () => {
  it("sends the same form link, with no buyer price", () => {
    const text = supplierFormWechatText({
      kind: "quality",
      again: false,
      reference: "RFQ#111",
      product: "AgricGlow",
      url: "https://aquifert.com/supply/abc123",
    });
    assert.match(text, /Aquifert — RFQ#111/);
    assert.match(text, /COA - Typical, TDS - Typical and the product photos/);
    assert.match(text, /https:\/\/aquifert.com\/supply\/abc123/);
    assert.doesNotMatch(text, /buyer/i);
  });

  it("asks for Final COA and Final TDS on their own link, with no buyer price", () => {
    const text = supplierFormWechatText({
      kind: "final_quality",
      again: false,
      reference: "RFQ#111",
      product: "AgricGlow",
      url: "https://aquifert.com/supply/final123",
    });
    assert.match(text, /Final COA and Final TDS/);
    assert.doesNotMatch(text, /Typical/);
    assert.doesNotMatch(text, /buyer/i);
    assert.match(text, /https:\/\/aquifert.com\/supply\/final123/);
  });

  it("asks the supplier to reply on the email, with no upload link", () => {
    const text = supplierFormWechatText({
      kind: "firm_offer",
      again: true,
      reference: "RFQ#111",
      product: "AgricGlow",
      url: "https://aquifert.com/supply/def456",
    });
    assert.match(text, /reply to our email with your firm offer/);
    assert.match(text, /same request as before/);
    assert.doesNotMatch(text, /https:\/\/aquifert.com\/supply\/def456/);
    assert.doesNotMatch(text, /upload/i);
  });
});

describe("firmOfferReplyAsk", () => {
  it("asks for the firm offer on the email thread", () => {
    const text = firmOfferReplyAsk({ supplierName: "Harbour Mill", reference: "RFQ#111", product: "AgricGlow", quantity: "1000 MT" });
    assert.match(text, /reply to this email with your firm offer/);
    assert.match(text, /RFQ#111/);
    assert.doesNotMatch(text, /upload/i);
    assert.doesNotMatch(text, /supply\//);
  });
});

describe("supplierOpenIdForEmail", () => {
  const rows = [
    { email: "mill@harbour.test", companyName: "Harbour Mill", wechatOpenid: "oHarbour" },
    { email: "other@mill.test", companyName: "Harbour Mill", wechatOpenid: "oOther" },
    { email: "blank@mill.test", companyName: "Blank Mill", wechatOpenid: "" },
  ];

  it("uses the suppliers-table openid for the email the form is sent to", () => {
    assert.equal(supplierOpenIdForEmail(rows, "Mill@Harbour.test"), "oHarbour");
  });

  it("does not use another mill that only shares the company name", () => {
    assert.equal(supplierOpenIdForEmail(rows, "other@mill.test"), "oOther");
    assert.equal(supplierOpenIdForEmail(rows, "blank@mill.test"), "");
    assert.equal(supplierOpenIdForEmail(rows, "missing@mill.test"), "");
  });
});

describe("supplier document files", () => {
  it("treats a Word file as docx when the browser leaves the type blank", () => {
    assert.equal(resolveUploadType("COA batch 12.docx", ""), DOCX_MIME);
    assert.equal(resolveUploadType("spec.PDF", "application/octet-stream"), "application/pdf");
  });

  it("lets COA and TDS take a PDF or a Word document, and keeps photos as pictures", () => {
    assert.equal(uploadAllowed("coa", DOCX_MIME), true);
    assert.equal(uploadAllowed("tds", "application/pdf"), true);
    assert.equal(uploadAllowed("photos", DOCX_MIME), false);
    assert.equal(uploadAllowed("photos", "image/jpeg"), true);
  });
});
