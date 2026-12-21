import "server-only";

import { extractWithGemini, geminiKey } from "@/lib/aquibot-engine/gemini";
import { applyResolvedDates, resolveRelativeDates, studioKindLabel, templateKind, versionHasContent } from "@/lib/document-studio/rules";
import { bodyWithoutTables, tablesFromBody, tablesOf } from "@/lib/document-studio/tables";
import { studioTrainingBlock, type StudioExample } from "@/lib/document-studio/setup";
import type { StudioKind, StudioMessage, StudioVersion } from "@/lib/document-studio/types";
import { readFile } from "fs/promises";
import path from "path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { extractPdfText } from "@/lib/trade-execution/certificate-pdf";
import { COA_TEMPLATE_FIELDS, TDS_TEMPLATE_FIELDS, parseSupplierDocument } from "@/lib/trade-execution/certificate-template";
import { rebrandSupplierText } from "@/lib/trade-execution/document-convert";
import { splitBodyTables, type StudioTable } from "@/lib/document-studio/tables";

const now = () => new Date().toISOString();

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

function versionFrom(raw: Record<string, unknown>, n: number, note: string): StudioVersion {
  const body = String(raw.body ?? "").trim().slice(0, 12000);
  const tables = tablesOf(raw.tables);
  const fromBody = tablesFromBody(body);
  return applyResolvedDates({
    n,
    at: now(),
    note,
    fields: fieldsOf(raw.fields),
    body: fromBody.length ? bodyWithoutTables(body) : body,
    tables: tables.length ? tables : fromBody,
    issues: linesOf(raw.issues),
    suggestions: linesOf(raw.suggestions),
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
  examples?: StudioExample[];
}) {
  const sheet = templateKind(input.kind);
  const labels = sheet === "coa" ? COA_TEMPLATE_FIELDS.join(", ") : sheet === "tds" ? TDS_TEMPLATE_FIELDS.join(", ") : "the headings on the document";
  const history = (input.history ?? [])
    .slice(-16)
    .map((message) => `${message.role === "user" ? "Desk" : "Studio"}: ${message.text}`)
    .join("\n");
  return [
    "You convert supplier trade documents into an Aquifert version.",
    "The supplier file is attached to this request. Read the attached file. Also read the extracted text below when it is present.",
    "Do not say the document is empty when the attached file or the extracted text contains product, test, or commercial data.",
    "Read only what is on the document. Do not invent a result, a quantity, a date, or a party.",
    "Remove the supplier name, logo, address, email, phone, and website. The issuer is Aquifert Limited.",
    "If a value is blank, looks like a postcode, or does not match the other lines, say so in issues. Do not silently correct a measured result.",
    "If the uploaded file is a different document type from the selected type, say so in the summary and issues. Do not invent the missing fields for the selected type.",
    "Apply every desk-supplied value exactly. Resolve relative dates such as today to a calendar date. Never leave the word Today in a field.",
    studioTrainingBlock({ rules: input.rules || "", examples: input.examples ?? [], kind: input.kind }),
    `Document type: ${studioKindLabel(input.kind, input.otherName)}.`,
    sheet
      ? `Return fields using these labels: ${labels}. For COA Results, one line per test: item | unit | specification | result | method | mdl. For TDS Specification and Physical, one line per row: item | unit | specification.`
      : "Put the Aquifert wording in body, keeping the figures from the supplier file. List blank commercial fields such as vessel or B/L number in issues.",
    "When the desk asks for a table, or the document already has a table or checklist, return it in tables as structured rows. Do not flatten a requested table into a plain list or pipe text.",
    "Each table needs headers and rows. Example: {\"title\":\"Documentation Schedule\",\"headers\":[\"No\",\"Document\",\"Issued by\"],\"rows\":[[\"1\",\"Sales contract\",\"Seller\"]]}.",
    input.sourceText.trim() ? `Extracted supplier text:\n${input.sourceText.trim().slice(0, 20000)}` : "No extracted text was available. Read the attached file visually.",
    input.extraName ? `A second file is attached to this request: ${input.extraName}. Use it with the desk instruction. Read that attached file as well as the supplier file.` : "",
    input.extraText?.trim() ? `Extracted text from the attached file:\n${input.extraText.trim().slice(0, 20000)}` : "",
    input.current ? `Current Aquifert version:\n${JSON.stringify({ fields: input.current.fields, body: input.current.body, tables: input.current.tables ?? [] })}` : "",
    history ? `Conversation so far:\n${history}` : "",
    input.instruction ? `Desk instruction: ${resolveRelativeDates(input.instruction)}` : "Convert this file now.",
    'Reply with JSON only: {"summary":"","issues":[],"suggestions":[],"fields":[{"label":"","value":""}],"body":"","tables":[{"title":"","headers":[""],"rows":[[""]]}]}',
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

function fallbackVersion(kind: StudioKind, sourceText: string, n: number): StudioVersion | null {
  const sheet = templateKind(kind);
  if (sheet && sourceText.trim().length >= 20) {
    const parsed = parseSupplierDocument(sheet, sourceText);
    const version = applyResolvedDates({
      n,
      at: now(),
      note: "Read the supplier file and rebuilt the Aquifert version.",
      fields: parsed.fields,
      body: "",
      issues: parsed.removed.length ? ["Supplier identifying lines were removed from the Aquifert version."] : [],
      suggestions: [],
    });
    return versionHasContent(version) ? version : null;
  }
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
      prompt: studioPrompt({ ...input, ...(await import("@/lib/document-studio/setup-store").then(({ studioPromptExtras }) => studioPromptExtras(input.kind, input.rulesMode || "live"))) }),
      fast: false,
      json: true,
    });
    raw = parseJson(text);
  } catch (error) {
    geminiError = error instanceof Error ? error.message : "Gemini could not read that document.";
  }
  const fromGemini = raw ? versionFrom(raw, input.next, String(raw.summary ?? (input.current ? "Updated." : "Converted to the Aquifert version."))) : null;
  if (fromGemini && versionHasContent(fromGemini)) {
    return { version: fromGemini, summary: String(raw?.summary ?? fromGemini.note) };
  }
  const fallback = fallbackVersion(input.kind, input.sourceText, input.next);
  if (fallback) {
    return {
      version: fallback,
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

function resultRows(value: string) {
  return value
    .split("\n")
    .map((line) => line.split("|").map((part) => part.trim()))
    .filter((parts) => parts[0]);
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
  const sheet = templateKind(kind);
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
  const pageW = 595.28;
  const pageH = 841.89;
  let page = doc.addPage([pageW, pageH]);
  let y = pageH - 36;
  const title = sheet === "coa" ? "Independent Certificate of Analysis" : sheet === "tds" ? "Technical Data Sheet" : studioKindLabel(kind, otherName);
  const paintHead = () => {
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
  const skip = new Set(["Results", "Specification", "Physical"]);
  for (const field of version.fields.filter((item) => !skip.has(item.label))) {
    ensure(16);
    page.drawText(pdfSafe(field.label).slice(0, 28), { x: 40, y, size: 9, font, color: mid });
    page.drawText(pdfSafe(field.value || "Not set").slice(0, 62), { x: 200, y, size: 9, font: bold, color: navy });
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
  const results = version.fields.find((field) => field.label === "Results" || field.label === "Specification")?.value ?? "";
  const rows = resultRows(results);
  if (rows.length) {
    drawTable({
      headers: sheet === "coa" ? ["No", "Test item", "Unit", "Specification", "Result"] : ["No", "Test item", "Unit", "Specification"],
      rows: rows.map((parts, index) => (sheet === "coa" ? [String(index + 1), parts[0], parts[1] || "", parts[2] || "", parts[3] || ""] : [String(index + 1), parts[0], parts[1] || "", parts[2] || ""])),
    });
  }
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
