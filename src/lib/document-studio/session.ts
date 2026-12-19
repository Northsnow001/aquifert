import "server-only";

import { randomUUID } from "crypto";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { putLibraryFile, readLibraryFile } from "@/lib/data/files";
import { answerFor } from "@/lib/desk-hitl/supplier-intake";
import { intakeFileId, reviseCertificate } from "@/lib/desk-hitl/supplier-intake-store";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { docxText } from "@/lib/aquibot-engine/office";
import { convertStudioFile, renderStudioPdf, reviseStudioVersion, SAMPLE_TEXT } from "@/lib/document-studio/convert";
import { getStudioSession, saveStudioSession } from "@/lib/document-studio/store";
import { STUDIO_KIND_LABEL, STUDIO_KINDS, type StudioKind, type StudioSession } from "@/lib/document-studio/types";
import { EXTRACTION_MODEL, generateText, geminiKey } from "@/lib/aquibot-engine/gemini";

const now = () => new Date().toISOString();

export function studioKindOf(value: string): StudioKind | null {
  return STUDIO_KINDS.includes(value as StudioKind) ? (value as StudioKind) : null;
}

function mimeOf(filename: string, fallback: string) {
  const name = filename.toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  return fallback || "application/pdf";
}

async function samplePdf(kind: StudioKind) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const lines = SAMPLE_TEXT[kind].split("\n");
  lines.forEach((line, index) => page.drawText(line.slice(0, 90), { x: 48, y: 780 - index * 18, size: 12, font }));
  return Buffer.from(await doc.save());
}

async function storePdf(session: StudioSession, versionN: number) {
  const version = session.versions.find((item) => item.n === versionN) ?? session.versions.at(-1);
  if (!version) return;
  const bytes = await renderStudioPdf(session.kind, version, session.id.slice(0, 8).toUpperCase());
  await putLibraryFile(`studio-${session.id}-v${version.n}`, `aquifert-${session.kind}-v${version.n}.pdf`, bytes, "application/pdf");
}

export async function readStudioSource(session: StudioSession) {
  return readLibraryFile({ id: session.sourceFileId, storedName: session.filename });
}

export async function readStudioPdf(session: StudioSession, versionN: number) {
  const version = session.versions.find((item) => item.n === versionN) ?? session.versions.at(-1);
  if (!version) return null;
  const stored = await readLibraryFile({ id: `studio-${session.id}-v${version.n}`, storedName: `aquifert-${session.kind}-v${version.n}.pdf` });
  if (stored) return stored;
  const bytes = await renderStudioPdf(session.kind, version, session.id.slice(0, 8).toUpperCase());
  await putLibraryFile(`studio-${session.id}-v${version.n}`, `aquifert-${session.kind}-v${version.n}.pdf`, bytes, "application/pdf");
  return Buffer.from(bytes);
}

async function readableFile(session: StudioSession, bytes: Buffer) {
  if (!session.filename.toLowerCase().endsWith(".docx") && !session.contentType.includes("wordprocessingml")) {
    return { bytes, mimeType: mimeOf(session.filename, session.contentType), filename: session.filename };
  }
  const text = docxText(bytes).trim();
  if (text.length < 20) throw new Error("Could not read that Word document.");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  let page = doc.addPage([595, 842]);
  let y = 790;
  for (const line of text.split(/\n/)) {
    if (y < 48) {
      page = doc.addPage([595, 842]);
      y = 790;
    }
    page.drawText(line.replace(/[^\x20-\x7E]/g, " ").slice(0, 95), { x: 40, y, size: 10, font });
    y -= 14;
  }
  return { bytes: Buffer.from(await doc.save()), mimeType: "application/pdf", filename: session.filename.replace(/\.docx$/i, ".pdf") };
}

async function finishConversion(session: StudioSession, bytes: Buffer, instruction: string) {
  const readable = await readableFile(session, bytes);
  const converted = await convertStudioFile({
    kind: session.kind,
    bytes: readable.bytes,
    mimeType: readable.mimeType,
    filename: readable.filename,
    instruction,
  });
  const issues = converted.version.issues;
  const summary = [converted.summary, issues.length ? issues.join(" ") : ""].filter(Boolean).join(" ");
  const next: StudioSession = {
    ...session,
    versions: [converted.version],
    messages: [
      ...session.messages,
      { role: "studio", text: summary || `Rebuilt this ${STUDIO_KIND_LABEL[session.kind]} on the Aquifert template.`, at: now() },
    ],
    updatedAt: now(),
  };
  await storePdf(next, 1);
  return saveStudioSession(next);
}

export async function startStudioSession(input: {
  kind: StudioKind;
  filename: string;
  contentType: string;
  bytes: Buffer;
  instruction?: string;
  dealId?: string;
  offerId?: string;
  slot?: "coa" | "tds";
}) {
  if (input.bytes.byteLength <= 0) throw new Error("That file is empty.");
  if (input.bytes.byteLength > 4 * 1024 * 1024) throw new Error("Each file must be 4 MB or smaller.");
  const id = randomUUID();
  const filename = input.filename.replace(/[^\w.\- ()&]+/g, "_") || `supplier-${input.kind}.pdf`;
  await putLibraryFile(`studio-${id}-source`, filename, input.bytes, input.contentType || mimeOf(filename, "application/pdf"));
  const session: StudioSession = {
    id,
    kind: input.kind,
    filename,
    contentType: input.contentType || mimeOf(filename, "application/pdf"),
    sourceFileId: `studio-${id}-source`,
    dealId: input.dealId,
    offerId: input.offerId,
    slot: input.slot,
    messages: [{ role: "user", text: input.instruction?.trim() || `Convert this ${STUDIO_KIND_LABEL[input.kind]} to the Aquifert version.`, at: now() }],
    versions: [],
    savedAt: null,
    createdAt: now(),
    updatedAt: now(),
  };
  await saveStudioSession(session);
  return finishConversion(session, input.bytes, input.instruction || "");
}

export async function startStudioSample(kind: StudioKind) {
  const bytes = await samplePdf(kind);
  return startStudioSession({
    kind,
    filename: `Supplier_${STUDIO_KIND_LABEL[kind].replace(/\s+/g, "_")}.pdf`,
    contentType: "application/pdf",
    bytes,
    instruction: `Convert this sample ${STUDIO_KIND_LABEL[kind]} to the Aquifert version.`,
  });
}

export async function startStudioFromDeal(input: { dealId: string; offerId: string; slot: "coa" | "tds" }) {
  const deal = await getDeskDeal(input.dealId);
  const offer = deal?.offers.find((item) => item.id === input.offerId);
  const answer = offer ? answerFor(offer, input.slot) : null;
  if (!deal || !offer || !answer) throw new Error("That supplier file is not on this trade yet.");
  const bytes = await readLibraryFile({ id: intakeFileId(offer.id, input.slot), storedName: answer.filename });
  if (!bytes) throw new Error("The supplier file is missing from storage.");
  return startStudioSession({
    kind: input.slot,
    filename: answer.filename,
    contentType: answer.contentType,
    bytes,
    dealId: deal.id,
    offerId: offer.id,
    slot: input.slot,
  });
}

export async function askStudio(sessionId: string, instruction: string) {
  const session = await getStudioSession(sessionId);
  if (!session) throw new Error("That conversion was not found.");
  const text = instruction.trim().slice(0, 2000);
  if (!text) throw new Error("Tell Document Studio what to change.");
  const current = session.versions.at(-1);
  if (!current) throw new Error("Convert the supplier file first.");
  const revised = await reviseStudioVersion({ kind: session.kind, current, instruction: text, next: current.n + 1 });
  const next: StudioSession = {
    ...session,
    savedAt: null,
    versions: [...session.versions, revised.version],
    messages: [
      ...session.messages,
      { role: "user", text, at: now() },
      { role: "studio", text: [revised.summary, ...revised.version.issues].filter(Boolean).join(" "), at: now() },
    ],
    updatedAt: now(),
  };
  await storePdf(next, revised.version.n);
  return saveStudioSession(next);
}

export async function replyWithoutFile(question: string) {
  if (!geminiKey()) throw new Error("Set GEMINI_API_KEY on the server to use Document Studio.");
  const result = await generateText({
    model: EXTRACTION_MODEL,
    system: "You are Document Studio for Aquifert. Ask the desk to attach a COA, TDS, purchase order, purchase contract, documentary instructions, or packing list. Do not invent document figures.",
    turns: [{ role: "user", text: question.trim().slice(0, 2000) }],
    maxOutputTokens: 400,
    timeoutMs: 30_000,
  });
  return result.text || "Attach a supplier document and I will rebuild it as an Aquifert version.";
}

export async function saveStudioIntoSystem(sessionId: string, actor: string) {
  const session = await getStudioSession(sessionId);
  if (!session) throw new Error("That conversion was not found.");
  const current = session.versions.at(-1);
  if (!current) throw new Error("There is no Aquifert version to save.");
  if (session.dealId && session.slot && (session.kind === "coa" || session.kind === "tds")) {
    const saved = await reviseCertificate({ id: session.dealId, slot: session.slot, fields: current.fields, actor });
    if ("error" in saved) throw new Error(saved.error);
  }
  const pdf = await readStudioPdf(session, current.n);
  if (pdf) await putLibraryFile(`studio-${session.id}-saved`, `aquifert-${session.kind}.pdf`, pdf, "application/pdf");
  return saveStudioSession({ ...session, savedAt: now(), updatedAt: now() });
}
