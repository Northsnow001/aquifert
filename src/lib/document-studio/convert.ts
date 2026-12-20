import "server-only";

import { extractWithGemini, geminiKey } from "@/lib/aquibot-engine/gemini";
import { applyResolvedDates, resolveRelativeDates, studioKindLabel, templateKind, versionHasContent } from "@/lib/document-studio/rules";
import { bodyWithoutTables, tablesFromBody, tablesOf } from "@/lib/document-studio/tables";
import { studioTrainingBlock, type StudioExample } from "@/lib/document-studio/setup";
import type { StudioKind, StudioMessage, StudioVersion } from "@/lib/document-studio/types";
import { extractPdfText } from "@/lib/trade-execution/certificate-pdf";
import { COA_TEMPLATE_FIELDS, TDS_TEMPLATE_FIELDS, modelFromFields, parseSupplierDocument, renderCertificatePdf } from "@/lib/trade-execution/certificate-template";
import { buildRebrandedPdf, rebrandSupplierText } from "@/lib/trade-execution/document-convert";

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

export async function renderStudioPdf(kind: StudioKind, version: StudioVersion, reference: string, otherName?: string) {
  const sheet = templateKind(kind);
  if (sheet) {
    const fields = version.fields.length ? version.fields : [{ label: "Commodity", value: version.body || "Not set" }];
    return renderCertificatePdf(modelFromFields(sheet, fields));
  }
  const text = version.body || version.fields.map((field) => `${field.label}: ${field.value}`).join("\n");
  return buildRebrandedPdf({ title: studioKindLabel(kind, otherName), reference, text: text || "Not set", tables: version.tables });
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
