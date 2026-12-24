import "server-only";

import { extractWithGemini, geminiKey } from "@/lib/aquibot-engine/gemini";
import { applyResolvedDates, backgroundFromInstruction, backgroundFromValue, resolveRelativeDates, studioKindLabel, styleWithBackground, versionHasContent } from "@/lib/document-studio/rules";
import { bodyWithoutTables, tablesFromBody, tablesOf } from "@/lib/document-studio/tables";
import { studioPromptExtras } from "@/lib/document-studio/setup-store";
import type { StudioKind, StudioMessage, StudioVersion } from "@/lib/document-studio/types";
import { readFile } from "fs/promises";
import path from "path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { extractPdfText } from "@/lib/trade-execution/certificate-pdf";
import { rebrandSupplierText } from "@/lib/trade-execution/document-convert";
import { splitBodyTables, type StudioTable } from "@/lib/document-studio/tables";

const now = () => new Date().toISOString();

async function studioRulesFor(kind: StudioKind, mode: "live" | "test" = "live") {
  const extras = await studioPromptExtras(kind, mode).catch(() => null);
  return extras?.rules?.trim() || "";
}

function parseJson(text: string) {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Gemini did not return a document.");
  return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
}

function fieldsOf(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      return { label: String(row.label ?? "").trim().slice(0, 80), value: String(row.value ?? "").trim().slice(0, 4000) };
    })
    .filter((field) => field.label);
}

function linesOf(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => String(item ?? "").trim()).filter(Boolean).slice(0, 12);
}

function versionFrom(raw: Record<string, unknown>, n: number, note: string, instruction: string, previous?: StudioVersion | null): StudioVersion {
  const body = String(raw.body ?? "").trim().slice(0, 12000);
  const tables = tablesOf(raw.tables);
  const fromBody = tablesFromBody(body);
  const asked = backgroundFromInstruction(instruction);
  const painted = asked || backgroundFromValue(raw.style) || previous?.style?.background || "";
  return applyResolvedDates({
    n,
    at: now(),
    note,
    fields: fieldsOf(raw.fields),
    body: fromBody.length ? bodyWithoutTables(body) : body,
    tables: tables.length ? tables : fromBody,
    issues: linesOf(raw.issues),
    suggestions: linesOf(raw.suggestions),
    instruction,
    style: styleWithBackground(painted, previous?.style),
  });
}

export function studioPrompt(input: {
  kind: StudioKind;
  otherName?: string;
  instruction: string;
  sourceText: string;
  current?: StudioVersion | null;
  history?: StudioMessage[];
  extraName?: string;
  extraText?: string;
  rules?: string;
}) {
  const history = (input.history ?? [])
    .slice(-16)
    .map((message) => `${message.role === "user" ? "Desk" : "Studio"}: ${message.text}`)
    .join("\n");
  const rebuild = /do not use any other template|exactly as (?:it'?s|it is) represented|convert this/i.test(input.instruction);
  return [
    "You convert a supplier trade document into an Aquifert version.",
    "The supplier file is attached to this request. Read the attached file. Also read the extracted text below when it is present.",
    "Follow the desk instruction exactly. That instruction decides the layout, headings, wording, page colour, and what to keep or change.",
    "If the desk asks for a background or page colour, put that colour in style.background as a hex value such as #D6E8FF. Keep the previous style when the instruction does not change it.",
    "The summary must describe only a change that is present in fields, body, tables, or style. Do not say a colour or layout change was applied unless style or the document text shows it.",
    "The desk instruction overrides any previous Aquifert version and any earlier reply in this conversation.",
    "Do not apply a certificate template, a data-sheet template, or any other standing layout.",
    input.rules?.trim() ? `Standing conversion rules:\n${input.rules.trim()}` : "",
    "The desk instruction overrides the standing conversion rules when they conflict. Do not restore a certificate template from the standing rules.",
    "Keep the supplier document's own structure unless the desk instruction asks for a different structure.",
    "Do not say the document is empty when the attached file or the extracted text contains product, test, or commercial data.",
    "Do not invent a result, a quantity, a date, or a party that is not on the document or in the desk instruction.",
    "Resolve relative dates such as today to a calendar date. Never leave the word Today in a field.",
    `Document type: ${studioKindLabel(input.kind, input.otherName)}.`,
    "Put the converted document in body. Keep tables in tables as structured rows, using the headings from the document or from the desk instruction.",
    "Use fields only for headings the desk instruction or the document itself uses. Do not add template fields that are not on the document.",
    "Each table needs headers and rows. Example: {\"title\":\"Documentation Schedule\",\"headers\":[\"No\",\"Document\",\"Issued by\"],\"rows\":[[\"1\",\"Sales contract\",\"Seller\"]]}.",
    input.sourceText.trim() ? `Extracted supplier text:\n${input.sourceText.trim().slice(0, 20000)}` : "No extracted text was available. Read the attached file visually.",
    input.extraName ? `A second file is attached to this request: ${input.extraName}. Use it with the desk instruction. Read that attached file as well as the supplier file.` : "",
    input.extraText?.trim() ? `Extracted text from the attached file:\n${input.extraText.trim().slice(0, 20000)}` : "",
    input.current && !rebuild ? `Current Aquifert version:\n${JSON.stringify({ fields: input.current.fields, body: input.current.body, tables: input.current.tables ?? [], style: input.current.style ?? {} })}` : "",
    rebuild ? "Rebuild from the supplier file and the desk instruction. Do not copy the previous Aquifert version." : "",
    history ? `Conversation so far:\n${history}` : "",
    input.instruction ? `Desk instruction: ${resolveRelativeDates(input.instruction)}` : "Convert this file now.",
    'Reply with JSON only: {"summary":"","issues":[],"suggestions":[],"fields":[{"label":"","value":""}],"body":"","tables":[{"title":"","headers":[""],"rows":[[""]]}],"style":{"background":""}}',
  ]
    .filter(Boolean)
    .join("\n");
}

export async function sourceTextOf(bytes: Buffer, mimeType: string) {
  if (mimeType === "application/pdf" || (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
    return extractPdfText(bytes, 24000);
  }
  return "";
}

function fallbackVersion(_kind: StudioKind, sourceText: string, n: number): StudioVersion | null {
  const body = rebrandSupplierText(sourceText, {}).trim();
  if (body.length < 20) return null;
  const tables = tablesFromBody(body);
  return applyResolvedDates({
    n,
    at: now(),
    note: "Read the supplier file and rebuilt the Aquifert version.",
    fields: [],
    body: (tables.length ? bodyWithoutTables(body) : body).slice(0, 12000),
    tables,
    issues: [],
    suggestions: [],
  });
}

function withDeskStyle(version: StudioVersion, instruction: string, previous?: StudioVersion | null): StudioVersion {
  const asked = backgroundFromInstruction(instruction);
  const painted = asked || version.style?.background || previous?.style?.background || "";
  return { ...version, instruction, style: styleWithBackground(painted, previous?.style) };
}

async function readStudioDocument(input: {
  kind: StudioKind;
  otherName?: string;
  bytes: Buffer;
  mimeType: string;
  filename: string;
  instruction: string;
  sourceText: string;
  current?: StudioVersion | null;
  history?: StudioMessage[];
  extra?: { bytes: Buffer; mimeType: string; filename: string };
  extraName?: string;
  extraText?: string;
  next: number;
  rulesMode?: "live" | "test";
  rules?: string;
}) {
  if (!geminiKey()) throw new Error("Set GEMINI_API_KEY on the server to convert documents.");
  if (input.bytes.byteLength <= 0) throw new Error("Could not open the supplier file for conversion. The original is still on this conversation.");
  let raw: Record<string, unknown> | null = null;
  let geminiError = "";
  try {
    const text = await extractWithGemini({
      data: Buffer.from(Uint8Array.from(input.bytes)),
      mimeType: input.mimeType || "application/pdf",
      displayName: input.filename,
      extraFiles: input.extra
        ? [{ data: Buffer.from(Uint8Array.from(input.extra.bytes)), mimeType: input.extra.mimeType || "application/pdf", displayName: input.extra.filename }]
        : undefined,
      prompt: studioPrompt({ ...input, rules: input.rules || (await studioRulesFor(input.kind, input.rulesMode)) }),
      fast: false,
      json: true,
    });
    raw = parseJson(text);
  } catch (error) {
    geminiError = error instanceof Error ? error.message : "Gemini could not read that document.";
  }
  const fromGemini = raw ? versionFrom(raw, input.next, String(raw.summary ?? (input.current ? "Updated." : "Converted to the Aquifert version.")), input.instruction, input.current) : null;
  if (fromGemini && versionHasContent(fromGemini)) {
    return { version: fromGemini, summary: String(raw?.summary ?? fromGemini.note) };
  }
  const fallback = fallbackVersion(input.kind, input.sourceText, input.next);
  if (fallback) {
    return {
      version: withDeskStyle(fallback, input.instruction, input.current),
      summary: fromGemini?.note && !/empty|no text|no content|no source/i.test(fromGemini.note) ? fromGemini.note : fallback.note,
    };
  }
  if (geminiError) throw new Error(geminiError);
  throw new Error("Could not read the supplier document. The file is still attached. Tell Document Studio what to change, or try the conversion again.");
}

export async function convertStudioFile(input: {
  kind: StudioKind;
  otherName?: string;
  bytes: Buffer;
  mimeType: string;
  filename: string;
  instruction?: string;
  history?: StudioMessage[];
  extra?: { bytes: Buffer; mimeType: string; filename: string };
  rulesMode?: "live" | "test";
}) {
  const bytes = Buffer.from(Uint8Array.from(input.bytes));
  const sourceText = await sourceTextOf(bytes, input.mimeType);
  const extraText = input.extra ? await sourceTextOf(input.extra.bytes, input.extra.mimeType) : "";
  return readStudioDocument({
    ...input,
    bytes,
    instruction: input.instruction || "",
    sourceText,
    extraName: input.extra?.filename,
    extraText,
    next: 1,
  });
}

export async function reviseStudioVersion(input: {
  kind: StudioKind;
  otherName?: string;
  current: StudioVersion;
  instruction: string;
  next: number;
  bytes: Buffer;
  mimeType: string;
  filename: string;
  history?: StudioMessage[];
  extra?: { bytes: Buffer; mimeType: string; filename: string };
}) {
  const bytes = Buffer.from(Uint8Array.from(input.bytes));
  const sourceText = await sourceTextOf(bytes, input.mimeType);
  const extraText = input.extra ? await sourceTextOf(input.extra.bytes, input.extra.mimeType) : "";
  return readStudioDocument({ ...input, bytes, sourceText, extraName: input.extra?.filename, extraText });
}

const pdfSafe = (value: string) =>
  value
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/[^\n\r\t\x20-\x7E]/g, " ")
    .replace(/[ \t]{2,}/g, " ");

/** Builds the downloadable copy from the same Aquifert version shown on screen. */
export async function renderStudioPdf(kind: StudioKind, version: StudioVersion, reference: string, otherName?: string) {
  const doc = await PDFDocument.create();
  doc.setTitle(studioKindLabel(kind, otherName));
  doc.setAuthor("Aquifert Limited");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let logo: Awaited<ReturnType<typeof doc.embedPng>> | null = null;
  try {
    logo = await doc.embedPng(await readFile(path.join(process.cwd(), "public", "brand", "logo-v2.png")));
  } catch {
    logo = null;
  }
  const navy = rgb(11 / 255, 31 / 255, 51 / 255);
  const green = rgb(31 / 255, 122 / 255, 77 / 255);
  const mid = rgb(0.35, 0.4, 0.46);
  const paperHex = (version.style?.background || "#FFFFFF").replace("#", "");
  const paperValue = Number.parseInt(paperHex.length === 6 ? paperHex : "FFFFFF", 16);
  const paper = rgb(((paperValue >> 16) & 255) / 255, ((paperValue >> 8) & 255) / 255, (paperValue & 255) / 255);
  const pageW = 595.28;
  const pageH = 841.89;
  let page = doc.addPage([pageW, pageH]);
  let y = pageH - 36;
  const title = studioKindLabel(kind, otherName);
  const paintHead = () => {
    page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: paper });
    page.drawRectangle({ x: 0, y: pageH - 8, width: pageW, height: 8, color: green });
    if (logo) page.drawImage(logo, { x: 40, y: pageH - 42, width: 86, height: 22 });
    page.drawRectangle({ x: 40, y: pageH - 78, width: pageW - 80, height: 22, color: navy });
    page.drawText(pdfSafe(title).slice(0, 70), { x: 48, y: pageH - 72, size: 11, font: bold, color: rgb(1, 1, 1) });
    y = pageH - 100;
  };
  const ensure = (need: number) => {
    if (y - need >= 48) return;
    page = doc.addPage([pageW, pageH]);
    paintHead();
  };
  paintHead();
  for (const field of version.fields) {
    ensure(16);
    page.drawText(pdfSafe(field.label).slice(0, 28), { x: 40, y, size: 9, font, color: mid });
    page.drawText(pdfSafe(field.value).slice(0, 62), { x: 200, y, size: 9, font: bold, color: navy });
    y -= 16;
  }
  const drawTable = (table: StudioTable) => {
    if (!table.headers.length) return;
    const width = pageW - 80;
    const col = width / table.headers.length;
    const drawRow = (cells: string[], header: boolean) => {
      ensure(18);
      page.drawRectangle({ x: 40, y: y - 6, width, height: 16, color: header ? navy : rgb(0.97, 0.98, 0.97) });
      cells.forEach((cell, index) => {
        page.drawText(pdfSafe(cell).slice(0, 28), { x: 44 + index * col, y, size: 8, font: header ? bold : font, color: header ? rgb(1, 1, 1) : navy });
      });
      y -= 16;
    };
    if (table.title) {
      ensure(16);
      page.drawText(pdfSafe(table.title).slice(0, 80), { x: 40, y, size: 10, font: bold, color: navy });
      y -= 16;
    }
    drawRow(table.headers, true);
    for (const row of table.rows) drawRow(table.headers.map((_, index) => row[index] || ""), false);
    y -= 8;
  };
  for (const block of splitBodyTables(version.body)) {
    if (block.type === "table") drawTable(block.table);
    else {
      for (const line of block.text.split("\n")) {
        ensure(14);
        if (line.trim()) page.drawText(pdfSafe(line).slice(0, 100), { x: 40, y, size: 9, font, color: navy });
        y -= 13;
      }
    }
  }
  for (const table of version.tables ?? []) drawTable(table);
  if (!version.fields.length && !version.body.trim() && !(version.tables ?? []).length) {
    page.drawText(pdfSafe(reference), { x: 40, y, size: 9, font, color: mid });
  }
  page.drawText("www.aquifert.com  |  71-75 Shelton Street, London WC2H 9JQ, United Kingdom", { x: 40, y: 28, size: 8, font, color: mid });
  return new Uint8Array(await doc.save());
}

export const SAMPLE_TEXT: Record<StudioKind, string> = {
  coa: "Supplier certificate\nCommodity: Calcium Nitrate Granular\nReport number:\nIssue date:\nTotal Nitrogen 15.93%\nLine 10 Singapore 449526",
  tds: "Supplier technical data sheet\nCommodity: Calcium Nitrate Granular\nTotal Nitrogen >= 15.5%\nPacking: 25 kg bags",
  final_coa: "Supplier final certificate\nCommodity: Calcium Nitrate Granular\nBatch number: CN-1187\nTotal Nitrogen 15.93%",
  final_tds: "Supplier final technical data sheet\nCommodity: Calcium Nitrate Granular\nTotal Nitrogen >= 15.5%\nPacking: 25 kg bags",
  purchase_order: "Purchase order\nProduct: Calcium Nitrate Granular\nQuantity: 100 MT\nPrice: supplier cost",
  purchase_contract: "Purchase contract\nProduct: Calcium Nitrate Granular\nQuantity: 100 MT",
  documentary_instructions: "Documentary instructions\nConsignee: Aquifert Ltd\nNotify: Aquifert Ltd",
  packing_list: "Packing list INV-2026-1187\n4,000 bags\nGross weight total reads 210,800 kg. The two lots add up to 200,800 kg.\nVessel and B/L number are blank.",
  other: "Supplier document\nProduct: Calcium Nitrate Granular\nQuantity: 100 MT",
};
