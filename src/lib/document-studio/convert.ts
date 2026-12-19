import "server-only";

import { EXTRACTION_MODEL, extractWithGemini, generateText, geminiKey } from "@/lib/aquibot-engine/gemini";
import { STUDIO_KIND_LABEL, type StudioKind, type StudioVersion } from "@/lib/document-studio/types";
import { COA_TEMPLATE_FIELDS, TDS_TEMPLATE_FIELDS, modelFromFields, renderCertificatePdf } from "@/lib/trade-execution/certificate-template";
import { buildRebrandedPdf } from "@/lib/trade-execution/document-convert";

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
  return {
    n,
    at: now(),
    note,
    fields: fieldsOf(raw.fields),
    body: String(raw.body ?? "").trim().slice(0, 12000),
    issues: linesOf(raw.issues),
    suggestions: linesOf(raw.suggestions),
  };
}

function promptFor(kind: StudioKind, instruction: string, current?: StudioVersion) {
  const labels = kind === "coa" ? COA_TEMPLATE_FIELDS.join(", ") : kind === "tds" ? TDS_TEMPLATE_FIELDS.join(", ") : "the headings on the document";
  return [
    "You convert supplier trade documents into an Aquifert version.",
    "Read only what is on the document. Do not invent a result, a quantity, a date, or a party.",
    "Remove the supplier name, logo, address, email, phone, and website. The issuer is Aquifert Limited.",
    "If a value is blank, looks like a postcode, or does not match the other lines, say so in issues. Do not silently correct a measured result.",
    `Document type: ${STUDIO_KIND_LABEL[kind]}.`,
    kind === "coa" || kind === "tds"
      ? `Return fields using these labels: ${labels}. For COA Results, one line per test: item | unit | specification | result | method. For TDS Specification and Physical, one line per row: item | unit | specification.`
      : "Put the Aquifert wording in body, keeping the figures from the supplier file. List blank commercial fields such as vessel or B/L number in issues.",
    current ? `Current Aquifert version:\n${JSON.stringify({ fields: current.fields, body: current.body })}` : "",
    instruction ? `Desk instruction: ${instruction}` : "Convert this file now.",
    'Reply with JSON only: {"summary":"","issues":[],"suggestions":[],"fields":[{"label":"","value":""}],"body":""}',
  ]
    .filter(Boolean)
    .join("\n");
}

export async function convertStudioFile(input: { kind: StudioKind; bytes: Buffer; mimeType: string; filename: string; instruction?: string }) {
  if (!geminiKey()) throw new Error("Set GEMINI_API_KEY on the server to convert documents.");
  const text = await extractWithGemini({
    data: input.bytes,
    mimeType: input.mimeType || "application/pdf",
    displayName: input.filename,
    prompt: promptFor(input.kind, input.instruction || ""),
  });
  const raw = parseJson(text);
  return { version: versionFrom(raw, 1, String(raw.summary ?? "Converted to the Aquifert version.")), summary: String(raw.summary ?? "Converted to the Aquifert version.") };
}

export async function reviseStudioVersion(input: { kind: StudioKind; current: StudioVersion; instruction: string; next: number }) {
  if (!geminiKey()) throw new Error("Set GEMINI_API_KEY on the server to change this document.");
  const result = await generateText({
    model: EXTRACTION_MODEL,
    system: "You edit an Aquifert trade document. Follow the desk instruction. Do not invent measured results. Reply with JSON only.",
    turns: [{ role: "user", text: promptFor(input.kind, input.instruction, input.current) }],
    json: true,
    maxOutputTokens: 8192,
    timeoutMs: 90_000,
  });
  const raw = parseJson(result.text);
  return { version: versionFrom(raw, input.next, String(raw.summary ?? "Updated.")), summary: String(raw.summary ?? "Updated.") };
}

export async function renderStudioPdf(kind: StudioKind, version: StudioVersion, reference: string) {
  if (kind === "coa" || kind === "tds") {
    const fields = version.fields.length ? version.fields : [{ label: "Commodity", value: version.body || "Not set" }];
    return renderCertificatePdf(modelFromFields(kind, fields));
  }
  const text = version.body || version.fields.map((field) => `${field.label}: ${field.value}`).join("\n");
  return buildRebrandedPdf({ title: STUDIO_KIND_LABEL[kind], reference, text: text || "Not set" });
}

export const SAMPLE_TEXT: Record<StudioKind, string> = {
  coa: "Supplier certificate\nCommodity: Calcium Nitrate Granular\nReport number:\nIssue date:\nTotal Nitrogen 15.93%\nLine 10 Singapore 449526",
  tds: "Supplier technical data sheet\nCommodity: Calcium Nitrate Granular\nTotal Nitrogen >= 15.5%\nPacking: 25 kg bags",
  purchase_order: "Purchase order\nProduct: Calcium Nitrate Granular\nQuantity: 100 MT\nPrice: supplier cost",
  purchase_contract: "Purchase contract\nProduct: Calcium Nitrate Granular\nQuantity: 100 MT",
  documentary_instructions: "Documentary instructions\nConsignee: Aquifert Ltd\nNotify: Aquifert Ltd",
  packing_list: "Packing list INV-2026-1187\n4,000 bags\nGross weight total reads 210,800 kg. The two lots add up to 200,800 kg.\nVessel and B/L number are blank.",
};
