import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import {
  applyResolvedDates,
  currentStudioVersion,
  defaultSaveSection,
  mimeFromBytes,
  nextVersionNumber,
  restoreStudioVersion,
  sameSave,
  saveAllowed,
  saveDocId,
  versionHasContent,
} from "./rules";
import type { StudioSession } from "./types";

const session = (versions: StudioSession["versions"], currentVersion?: number): StudioSession => ({
  id: "studio-1",
  kind: "coa",
  filename: "SCoa.pdf",
  contentType: "application/pdf",
  sourceFileId: "studio-studio-1-source",
  messages: [],
  versions,
  currentVersion,
  savedAt: null,
  createdAt: "2026-12-19T00:00:00.000Z",
  updatedAt: "2026-12-19T00:00:00.000Z",
});

const version = (n: number, value: string) => ({
  n,
  at: "2026-12-19T00:00:00.000Z",
  note: "Converted",
  fields: [{ label: "Commodity", value }],
  body: "",
  issues: [],
  suggestions: [],
});

test("an empty Gemini reply is not a finished Aquifert version", () => {
  assert.equal(versionHasContent({ fields: [{ label: "Commodity", value: "" }], body: "" }), false);
  assert.equal(versionHasContent({ fields: [{ label: "Commodity", value: "Calcium Nitrate Granular" }], body: "" }), true);
});

test("each iteration creates the next version number", () => {
  const book = session([version(1, "Calcium Nitrate"), version(2, "Calcium Nitrate Granular")]);
  assert.equal(nextVersionNumber(book), 3);
});

test("returning to an earlier version keeps later versions", () => {
  const book = session([version(1, "First"), version(2, "Second"), version(3, "Third")], 3);
  const restored = restoreStudioVersion(book, 1);
  assert.equal(restored.currentVersion, 1);
  assert.equal(restored.versions.length, 3);
  assert.equal(currentStudioVersion(restored)?.fields[0]?.value, "First");
});

test("Typical COA defaults to Trade Negotiation and Final COA defaults to Trade Execution", () => {
  assert.equal(defaultSaveSection("coa"), "negotiation");
  assert.equal(defaultSaveSection("tds"), "negotiation");
  assert.equal(defaultSaveSection("final_coa"), "execution");
  assert.equal(defaultSaveSection("packing_list"), "execution");
  assert.equal(saveAllowed("coa", "negotiation"), true);
  assert.equal(saveAllowed("final_coa", "execution"), true);
  assert.equal(saveDocId("final_coa"), "final_coa");
});

test("saving the same conversation version twice is the same destination", () => {
  const saved = { section: "negotiation" as const, dealId: "deal-1", docId: "coa", version: 2, at: "2026-12-19T00:00:00.000Z", actor: "Admin", href: "/admin/desk/deal-1" };
  assert.equal(sameSave(saved, { section: "negotiation", dealId: "deal-1", docId: "coa", version: 2 }), true);
  assert.equal(sameSave(saved, { section: "negotiation", dealId: "deal-1", docId: "coa", version: 3 }), false);
});

test("PDF bytes are read as a PDF even when the browser sends an empty type", () => {
  const pdf = Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d]);
  assert.equal(mimeFromBytes(pdf, "SCoa.pdf", ""), "application/pdf");
});

test("PDF text extraction keeps the supplier file bytes for conversion", async () => {
  const source = readFileSync(new URL("../trade-execution/certificate-pdf.ts", import.meta.url), "utf8");
  assert.match(source, /extractTextItems\(Uint8Array\.from\(bytes\)\)/);
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText("Urea ammonium nitrate solution Total Nitrogen 32.4", { x: 48, y: 780, size: 12, font });
  const bytes = Buffer.from(await doc.save());
  const before = bytes.byteLength;
  const { extractTextItems } = await import("unpdf");
  await extractTextItems(Uint8Array.from(bytes));
  assert.equal(bytes.byteLength, before);
  assert.equal(bytes[0], 0x25);
});

test("today is written as a calendar date", () => {
  const resolved = applyResolvedDates({ fields: [{ label: "Issue date", value: "Today" }], body: "" }, new Date("2026-12-19T12:00:00.000Z"));
  assert.equal(resolved.fields[0]?.value.includes("Today"), false);
  assert.match(resolved.fields[0]?.value ?? "", /2026/);
});
