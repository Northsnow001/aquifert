import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import {
  applyResolvedDates,
  currentStudioVersion,
  defaultSaveSection,
  hiddenFromStudioList,
  mimeFromBytes,
  nextVersionNumber,
  restoreStudioVersion,
  sameSave,
  saveAllowed,
  saveDocId,
  shownStudioBackground,
  versionHasContent,
} from "./rules";
import { splitBodyTables, tablesOf } from "./tables";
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
  assert.equal(saveAllowed("tds", "negotiation"), true);
  assert.equal(saveAllowed("final_coa", "negotiation"), true);
  assert.equal(saveAllowed("documentary_instructions", "negotiation"), true);
  assert.equal(saveAllowed("final_coa", "execution"), true);
  assert.equal(saveAllowed("documentary_instructions", "execution"), true);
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

test("a pipe checklist is read as a structured table", () => {
  const blocks = splitBodyTables("Documentation Schedule\n| Document | Issued by |\n| --- | --- |\n| Sales contract | Seller |\n| Commercial invoice | Seller |");
  assert.equal(blocks[0]?.type, "text");
  assert.equal(blocks[1]?.type, "table");
  if (blocks[1]?.type !== "table") return;
  assert.deepEqual(blocks[1].table.headers, ["Document", "Issued by"]);
  assert.equal(blocks[1].table.rows.length, 2);
  assert.equal(blocks[1].table.rows[0]?.[0], "Sales contract");
});

test("Gemini table rows stay structured", () => {
  const tables = tablesOf([{ title: "Documentation Schedule", headers: ["No", "Document", "Issued by"], rows: [["1", "Sales contract", "Seller"]] }]);
  assert.equal(tables[0]?.headers[1], "Document");
  assert.equal(tables[0]?.rows[0]?.[2], "Seller");
  assert.equal(versionHasContent({ fields: [], body: "", tables }), true);
});

test("an attached iteration file is named in the Document Studio prompt", () => {
  const source = readFileSync(new URL("./convert.ts", import.meta.url), "utf8");
  assert.match(source, /A second file is attached to this request/);
  assert.match(source, /extraFiles/);
  assert.match(source, /Keep tables in tables as structured rows/);
});

test("Document Studio conversion follows the desk instruction and does not apply a certificate template", () => {
  const source = readFileSync(new URL("./convert.ts", import.meta.url), "utf8");
  assert.match(source, /Follow the desk instruction exactly/);
  assert.match(source, /The desk instruction overrides any previous Aquifert version/);
  assert.match(source, /Do not copy the previous Aquifert version/);
  assert.match(source, /Do not apply a certificate template/);
  assert.doesNotMatch(source, /Independent Certificate of Analysis/);
  assert.doesNotMatch(source, /COA_TEMPLATE_FIELDS/);
  assert.match(source, /Standing conversion rules/);
  assert.doesNotMatch(source, /studioTrainingBlock/);
});

test("internal prompt files stay off the Document Studio list", () => {
  assert.equal(hiddenFromStudioList("Aquifert cursor prompt final TDS and final COA.pdf"), true);
  assert.equal(hiddenFromStudioList("Risso UAN COA (3).pdf"), false);
});

test("a blue background request is the page colour on that version and the ones after it", () => {
  const book = session(
    [version(1, "Magnesium"), version(2, "Magnesium"), version(3, "Magnesium")],
    3,
  );
  book.messages = [
    { role: "user", text: "Convert this COA to the Aquifert version.", at: "2026-12-24T00:00:00.000Z" },
    { role: "studio", text: "Converted.", at: "2026-12-24T00:00:01.000Z" },
    { role: "user", text: "Give it a nice blue color background", at: "2026-12-24T00:00:02.000Z" },
    { role: "studio", text: "Updated.", at: "2026-12-24T00:00:03.000Z" },
    { role: "user", text: "Apply blue background styling in the document presentation layer as requested.", at: "2026-12-24T00:00:04.000Z" },
    { role: "studio", text: "Updated.", at: "2026-12-24T00:00:05.000Z" },
  ];
  assert.equal(shownStudioBackground(book, book.versions[0]!), "#FFFFFF");
  assert.equal(shownStudioBackground(book, book.versions[1]!), "#D6E8FF");
  assert.equal(shownStudioBackground(book, book.versions[2]!), "#D6E8FF");
});

test("the version shown in Document Studio is the one sent back as the buyer copy", () => {
  const sessionSource = readFileSync(new URL("./session.ts", import.meta.url), "utf8");
  const workspace = readFileSync(new URL("../../components/admin/document-studio/workspace.tsx", import.meta.url), "utf8");
  const quote = readFileSync(new URL("../../components/trade-design/features/close-trade/QuoteDetails.tsx", import.meta.url), "utf8");
  const certificate = readFileSync(new URL("../desk-hitl/supplier-intake-store.ts", import.meta.url), "utf8");
  assert.match(sessionSource, /session\.versions\.find\(\(item\) => item\.n === wanted\)/);
  assert.match(sessionSource, /readStudioPdf\(session, current\.n\)/);
  assert.match(sessionSource, /as the buyer copy/);
  assert.match(workspace, /Send v\{versionN\} to Trade Negotiation/);
  assert.match(workspace, /version: versionN/);
  assert.match(quote, /BuyerCopyActions/);
  assert.match(certificate, /if \(saved\)/);
  assert.match(certificate, /readSupplierOriginal/);
  assert.match(certificate, /readStudioBuyerCopy/);
  const deskActions = readFileSync(new URL("../../app/admin/(console)/desk/actions.ts", import.meta.url), "utf8");
  assert.match(deskActions, /readStudioBuyerCopy\(deal, kind\)/);
  assert.match(deskActions, /readStudioBuyerCopy\(withFiles, file\.kind\)/);
  assert.match(readFileSync(new URL("../../components/admin/desk-shortlists/phase-one.tsx", import.meta.url), "utf8"), /deal\.aquifertCopies\?\.some\(\(item\) => item\.docId === kind\)/);
  assert.doesNotMatch(sessionSource, /putLibraryFile\(intakeFileId\(offer\.id, slot\), filename, pdf/);
  assert.equal(sameSave({ section: "negotiation", dealId: "deal-1", docId: "coa", version: 3, at: "", actor: "", href: "" }, { section: "negotiation", dealId: "deal-1", docId: "coa", version: 4 }), false);
});

test("today is written as a calendar date", () => {
  const resolved = applyResolvedDates({ fields: [{ label: "Issue date", value: "Today" }], body: "" }, new Date("2026-12-19T12:00:00.000Z"));
  assert.equal(resolved.fields[0]?.value.includes("Today"), false);
  assert.match(resolved.fields[0]?.value ?? "", /2026/);
});
