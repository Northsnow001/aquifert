import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bothFinalUploaded, downloadFilename, finalDocumentStatus } from "@/lib/trade-execution/final-documents";
import type { DeskOffer, SupplierAnswer } from "@/lib/desk-hitl/types";

const answer = (name: string): SupplierAnswer => ({
  at: "2026-12-18T00:00:00.000Z",
  round: 1,
  destination: "trade_execution",
  filename: name,
  contentType: "application/pdf",
  fields: [],
  note: "",
});

describe("final document status", () => {
  it("stays separate from a missing request", () => {
    assert.equal(finalDocumentStatus({ request: null, coa: null, tds: null, converted: false, sent: false }), "Not requested");
  });

  it("records a partial upload without treating the other file as received", () => {
    assert.equal(
      finalDocumentStatus({
        request: { token: "abc", sentAt: "2026-12-18T00:00:00.000Z", sentTo: "mill@example.test", round: 1, resentAt: null },
        coa: answer("final-coa.pdf"),
        tds: null,
        converted: false,
        sent: false,
      }),
      "Partially uploaded",
    );
  });

  it("does not mark a document sent until both copies are converted and sent", () => {
    const request = { token: "abc", sentAt: "2026-12-18T00:00:00.000Z", sentTo: "mill@example.test", round: 1 as const, resentAt: null };
    assert.equal(finalDocumentStatus({ request, coa: answer("a.pdf"), tds: answer("b.pdf"), converted: true, sent: false }), "Converted");
    assert.equal(finalDocumentStatus({ request, coa: answer("a.pdf"), tds: answer("b.pdf"), converted: true, sent: true }), "Sent to buyer");
  });
});

describe("final uploads stay off the typical answers", () => {
  it("does not treat typical COA or TDS as a final upload", () => {
    const offer = {
      qualityAnswers: { coa: answer("typical-coa.pdf"), tds: answer("typical-tds.pdf") },
      finalQualityAnswers: { final_coa: answer("final-coa.pdf") },
    } as DeskOffer;
    assert.equal(bothFinalUploaded(offer), false);
    assert.equal(offer.qualityAnswers?.coa?.filename, "typical-coa.pdf");
  });
});

describe("downloadFilename", () => {
  it("uses the trade reference and document label, with no spaces or path characters", () => {
    assert.equal(downloadFilename("RFQ#074", "Final TDS"), "RFQ#074_Final_TDS.pdf");
    assert.equal(downloadFilename("RFQ#074", "Typical COA"), "RFQ#074_Typical_COA.pdf");
    assert.doesNotMatch(downloadFilename("RFQ#074", "Final COA / mill"), /[\\/]/);
  });
});
