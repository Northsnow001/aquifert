import "server-only";

import { randomUUID } from "crypto";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { ownedLibraryBytes, putLibraryFile, readLibraryFile, removeLibraryFiles } from "@/lib/data/files";
import { putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { answerFor } from "@/lib/desk-hitl/supplier-intake";
import { intakeFileId } from "@/lib/desk-hitl/supplier-intake-store";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { getDeskDeal, listDeskDeals } from "@/lib/desk-hitl/store";
import type { DeskAquifertCopy, DeskDeal } from "@/lib/desk-hitl/types";
import { docxText } from "@/lib/aquibot-engine/office";
import { convertStudioFile, renderStudioPdf, reviseStudioVersion, SAMPLE_TEXT } from "@/lib/document-studio/convert";
import {
  currentStudioVersion,
  latestStudioVersion,
  defaultSaveSection,
  hiddenFromStudioList,
  mimeFromBytes,
  nextVersionNumber,
  restoreStudioVersion,
  sameSave,
  shownStudioBackground,
  saveAllowed,
  saveDocId,
  studioBusy,
  studioKindLabel,
  studioKindOf,
  templateKind,
  versionHasContent,
} from "@/lib/document-studio/rules";
import { getStudioSession, listStudioSessions, removeStudioSession, saveStudioSession } from "@/lib/document-studio/store";
import { STUDIO_KIND_LABEL, type StudioKind, type StudioSection, type StudioSession } from "@/lib/document-studio/types";
import { generateText, geminiKey, EXTRACTION_MODEL } from "@/lib/aquibot-engine/gemini";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { executionIds, inExecution, saveCertificate } from "@/lib/trade-execution/service";
import { dealInExecution, normaliseRules } from "@/lib/trade-execution/rules";

const now = () => new Date().toISOString();

export { studioKindOf };

function logStudio(event: string, session: Pick<StudioSession, "id" | "kind">, extra: Record<string, string | number | null | undefined> = {}) {
  console.info("[document-studio]", { event, id: session.id, kind: session.kind, ...extra });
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
  const painted = { ...version, style: { ...version.style, background: shownStudioBackground(session, version) } };
  const bytes = await renderStudioPdf(session.kind, painted, session.id.slice(0, 8).toUpperCase(), session.otherName);
  await putLibraryFile(`studio-${session.id}-v${version.n}`, `aquifert-${session.kind}-v${version.n}.pdf`, bytes, "application/pdf");
}

export async function readStudioSource(session: StudioSession) {
  const bytes = await readLibraryFile({ id: session.sourceFileId, storedName: session.filename });
  return bytes?.byteLength ? ownedLibraryBytes(bytes) : null;
}

async function studioSourceBytes(session: StudioSession, fallback?: Buffer | null) {
  const stored = await readStudioSource(session);
  if (stored?.byteLength) return stored;
  if (fallback?.byteLength) return ownedLibraryBytes(fallback);
  return null;
}

export async function readStudioPdf(session: StudioSession, versionN: number) {
  const version = session.versions.find((item) => item.n === versionN) ?? currentStudioVersion(session);
  if (!version) return null;
  const painted = { ...version, style: { ...version.style, background: shownStudioBackground(session, version) } };
  const bytes = await renderStudioPdf(session.kind, painted, session.id.slice(0, 8).toUpperCase(), session.otherName);
  await putLibraryFile(`studio-${session.id}-v${version.n}`, `aquifert-${session.kind}-v${version.n}.pdf`, bytes, "application/pdf");
  return Buffer.from(bytes);
}

async function readableBytes(filename: string, contentType: string, bytes: Buffer) {
  if (!filename.toLowerCase().endsWith(".docx") && !contentType.includes("wordprocessingml")) {
    return { bytes, mimeType: mimeFromBytes(bytes, filename, contentType), filename };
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
  return { bytes: Buffer.from(await doc.save()), mimeType: "application/pdf", filename: filename.replace(/\.docx$/i, ".pdf") };
}

async function readableFile(session: StudioSession, bytes: Buffer) {
  return readableBytes(session.filename, session.contentType, bytes);
}

async function markBusy(session: StudioSession) {
  if (studioBusy(session)) throw new Error("Document Studio is still working on the last prompt.");
  return saveStudioSession({ ...session, busyAt: now(), updatedAt: now() });
}

async function finishConversion(session: StudioSession, bytes: Buffer, instruction: string) {
  const source = await studioSourceBytes(session, bytes);
  if (!source) {
    return saveStudioSession({
      ...session,
      busyAt: null,
      messages: [...session.messages, { role: "studio", text: "Could not open the supplier file for conversion. The original is still on this conversation.", at: now() }],
      updatedAt: now(),
    });
  }
  const readable = await readableFile(session, source);
  logStudio("convert-start", session, { filename: session.filename });
  try {
    const converted = await convertStudioFile({
      kind: session.kind,
      otherName: session.otherName,
      bytes: readable.bytes,
      mimeType: readable.mimeType,
      filename: readable.filename,
      instruction,
      history: session.messages,
    });
    const issues = converted.version.issues;
    const summary = [converted.summary, issues.length ? issues.join(" ") : ""].filter(Boolean).join(" ");
    const next: StudioSession = {
      ...session,
      busyAt: null,
      currentVersion: 1,
      versions: [converted.version],
      messages: [
        ...session.messages,
        { role: "studio", text: summary || `Rebuilt this ${studioKindLabel(session.kind, session.otherName)} from the desk instruction.`, at: now() },
      ],
      updatedAt: now(),
    };
    await storePdf(next, 1);
    logStudio("convert-ok", next, { version: 1 });
    await import("@/lib/document-studio/setup-store")
      .then(({ logStudioOutcome }) =>
        logStudioOutcome({
          sessionId: next.id,
          kind: next.kind,
          filename: next.filename,
          outcome: issues.length ? "issues" : "converted",
          detail: summary || converted.version.note,
        }),
      )
      .catch(() => undefined);
    return saveStudioSession(next);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not convert that document.";
    logStudio("convert-fail", session, { error: message.slice(0, 180) });
    await import("@/lib/document-studio/setup-store")
      .then(({ logStudioOutcome }) => logStudioOutcome({ sessionId: session.id, kind: session.kind, filename: session.filename, outcome: "failed", detail: message }))
      .catch(() => undefined);
    return saveStudioSession({
      ...session,
      busyAt: null,
      messages: [...session.messages, { role: "studio", text: message, at: now() }],
      updatedAt: now(),
    });
  }
}

export async function startStudioSession(input: {
  kind: StudioKind;
  otherName?: string;
  filename: string;
  contentType: string;
  bytes: Buffer;
  instruction?: string;
  dealId?: string;
  offerId?: string;
  slot?: "coa" | "tds";
  docId?: string;
}) {
  const uploaded = ownedLibraryBytes(input.bytes);
  if (uploaded.byteLength <= 0) throw new Error("That file is empty.");
  if (uploaded.byteLength > 4 * 1024 * 1024) throw new Error("Each file must be 4 MB or smaller.");
  const id = randomUUID();
  const filename = input.filename.replace(/[^\w.\- ()&]+/g, "_") || `supplier-${input.kind}.pdf`;
  const contentType = mimeFromBytes(uploaded, filename, input.contentType || "application/pdf");
  await putLibraryFile(`studio-${id}-source`, filename, ownedLibraryBytes(uploaded), contentType);
  const session: StudioSession = {
    id,
    kind: input.kind,
    otherName: input.kind === "other" ? input.otherName?.trim().slice(0, 80) : undefined,
    filename,
    contentType,
    sourceFileId: `studio-${id}-source`,
    dealId: input.dealId,
    offerId: input.offerId,
    slot: input.slot,
    docId: input.docId,
    messages: [{ role: "user", text: input.instruction?.trim() || `Convert this ${studioKindLabel(input.kind, input.otherName)} to the Aquifert version.`, at: now() }],
    versions: [],
    savedAt: null,
    saved: null,
    busyAt: now(),
    createdAt: now(),
    updatedAt: now(),
  };
  await saveStudioSession(session);
  return finishConversion(session, uploaded, input.instruction || "");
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
  if (!bytes?.byteLength) throw new Error("The supplier file is missing from storage.");
  return startStudioSession({
    kind: input.slot,
    filename: answer.filename,
    contentType: answer.contentType,
    bytes,
    dealId: deal.id,
    offerId: offer.id,
    slot: input.slot,
    docId: input.slot,
  });
}

export async function startStudioFromChecklist(input: { dealId: string; docId: string }) {
  const deal = await getDeskDeal(input.dealId);
  if (!deal) throw new Error("That trade was not found.");
  const offer = selectedOffer(deal);
  if ((input.docId === "coa" || input.docId === "tds") && offer && answerFor(offer, input.docId)) {
    return startStudioFromDeal({ dealId: deal.id, offerId: offer.id, slot: input.docId });
  }
  const manual = deal.manualFiles?.find((item) => item.docId === input.docId);
  if (!manual) throw new Error("Upload the supplier original on this row first.");
  const bytes = await readLibraryFile({ id: manual.fileId, storedName: manual.filename });
  if (!bytes?.byteLength) throw new Error("The supplier file is missing from storage.");
  const mapped = input.docId === "packing_list" ? { kind: "packing_list" as const } : input.docId === "coa" || input.docId === "draft_coa" || input.docId === "original_coa" ? { kind: "coa" as const } : input.docId === "tds" ? { kind: "tds" as const } : { kind: "other" as const, otherName: input.docId.replaceAll("_", " ") };
  return startStudioSession({
    kind: mapped.kind,
    otherName: "otherName" in mapped ? mapped.otherName : undefined,
    filename: manual.filename,
    contentType: manual.contentType,
    bytes: Buffer.from(bytes),
    dealId: deal.id,
    offerId: offer?.id,
    docId: input.docId,
  });
}

export async function askStudio(
  sessionId: string,
  instruction: string,
  attachment?: { filename: string; contentType: string; bytes: Buffer },
) {
  const session = await getStudioSession(sessionId);
  if (!session) throw new Error("That conversion was not found.");
  const text = instruction.trim().slice(0, 2000);
  if (!text) throw new Error("Tell Document Studio what to change.");
  const attached = attachment?.bytes.byteLength ? ownedLibraryBytes(attachment.bytes) : null;
  if (attached && attached.byteLength > 4 * 1024 * 1024) throw new Error("Each file must be 4 MB or smaller.");
  const userText = attached ? `${text}\nAttached: ${attachment?.filename || "document"}` : text;
  const bytes = await studioSourceBytes(session);
  if (!bytes) {
    return saveStudioSession({
      ...session,
      messages: [
        ...session.messages,
        { role: "user", text: userText, at: now() },
        { role: "studio", text: "Could not open the supplier file for conversion. The original is still on this conversation.", at: now() },
      ],
      updatedAt: now(),
    });
  }
  const busy = await markBusy(session);
  const readable = await readableFile(busy, bytes);
  const extra = attached
    ? await readableBytes(attachment?.filename || "attached-document", attachment?.contentType || "application/pdf", attached)
    : undefined;
  if (attached) {
    await putLibraryFile(`studio-${busy.id}-prompt`, attachment?.filename || "attached-document", ownedLibraryBytes(attached), attachment?.contentType || "application/pdf");
  }
  const current = currentStudioVersion(busy);
  const emptyCurrent = !current || !versionHasContent(current);
  logStudio(emptyCurrent ? "convert-retry" : "iterate-start", busy, { version: current?.n ?? 0 });
  try {
    if (emptyCurrent) {
      const converted = await convertStudioFile({
        kind: busy.kind,
        otherName: busy.otherName,
        bytes: readable.bytes,
        mimeType: readable.mimeType,
        filename: readable.filename,
        instruction: text,
        history: [...busy.messages, { role: "user", text: userText, at: now() }],
        extra,
      });
      const nextN = busy.versions.length ? nextVersionNumber(busy) : 1;
      const version = { ...converted.version, n: nextN };
      const next: StudioSession = {
        ...busy,
        busyAt: null,
        savedAt: null,
        currentVersion: nextN,
        versions: [...busy.versions, version],
        messages: [
          ...busy.messages,
          { role: "user", text: userText, at: now() },
          { role: "studio", text: [converted.summary, ...version.issues].filter(Boolean).join(" "), at: now() },
        ],
        updatedAt: now(),
      };
      await storePdf(next, nextN);
      logStudio("convert-ok", next, { version: nextN });
      await import("@/lib/document-studio/setup-store")
        .then(({ logStudioOutcome }) => logStudioOutcome({ sessionId: next.id, kind: next.kind, filename: next.filename, outcome: version.issues.length ? "issues" : "converted", detail: converted.summary }))
        .catch(() => undefined);
      return saveStudioSession(next);
    }
    const revised = await reviseStudioVersion({
      kind: busy.kind,
      otherName: busy.otherName,
      current,
      instruction: text,
      next: nextVersionNumber(busy),
      bytes: readable.bytes,
      mimeType: readable.mimeType,
      filename: readable.filename,
      history: busy.messages,
      extra,
    });
    const next: StudioSession = {
      ...busy,
      busyAt: null,
      savedAt: null,
      currentVersion: revised.version.n,
      versions: [...busy.versions, revised.version],
      messages: [
        ...busy.messages,
        { role: "user", text: userText, at: now() },
        { role: "studio", text: [revised.summary, ...revised.version.issues].filter(Boolean).join(" "), at: now() },
      ],
      updatedAt: now(),
    };
    await storePdf(next, revised.version.n);
    logStudio("iterate-ok", next, { version: revised.version.n });
    await import("@/lib/document-studio/setup-store")
      .then(({ logStudioOutcome }) => logStudioOutcome({ sessionId: next.id, kind: next.kind, filename: next.filename, outcome: revised.version.issues.length ? "issues" : "converted", detail: revised.summary }))
      .catch(() => undefined);
    return saveStudioSession(next);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update that document.";
    logStudio("iterate-fail", busy, { error: message.slice(0, 180) });
    await import("@/lib/document-studio/setup-store")
      .then(({ logStudioOutcome }) => logStudioOutcome({ sessionId: busy.id, kind: busy.kind, filename: busy.filename, outcome: "failed", detail: message }))
      .catch(() => undefined);
    return saveStudioSession({
      ...busy,
      busyAt: null,
      messages: [...busy.messages, { role: "user", text: userText, at: now() }, { role: "studio", text: message, at: now() }],
      updatedAt: now(),
    });
  }
}

export async function deleteStudioSession(sessionId: string) {
  const session = await getStudioSession(sessionId);
  if (!session) throw new Error("That conversion was not found.");
  await removeLibraryFiles(session.sourceFileId);
  for (const version of session.versions) {
    await removeLibraryFiles(`studio-${session.id}-v${version.n}`);
  }
  await removeLibraryFiles(`studio-${session.id}-saved`);
  await removeLibraryFiles(`studio-${session.id}-prompt`);
  await removeStudioSession(session.id);
  logStudio("delete", session, { filename: session.filename });
}

export async function removeInternalStudioFiles() {
  const sessions = await listStudioSessions();
  for (const session of sessions) {
    if (!hiddenFromStudioList(session.filename ?? "")) continue;
    try {
      await deleteStudioSession(session.id);
    } catch {
      // The list still hides the file if this delete does not finish.
    }
  }
}

export async function selectStudioVersion(sessionId: string, versionN: number) {
  const session = await getStudioSession(sessionId);
  if (!session) throw new Error("That conversion was not found.");
  return saveStudioSession({ ...restoreStudioVersion(session, versionN), updatedAt: now() });
}

export async function replyWithoutFile(question: string) {
  if (!geminiKey()) throw new Error("Set GEMINI_API_KEY on the server to use Document Studio.");
  const result = await generateText({
    model: EXTRACTION_MODEL,
    system: "You are Document Studio for Aquifert. Ask the desk to attach a COA, TDS, purchase order, purchase contract, documentary instructions, packing list, or another supplier document. Do not invent document figures.",
    turns: [{ role: "user", text: question.trim().slice(0, 2000) }],
    maxOutputTokens: 400,
    timeoutMs: 30_000,
  });
  return result.text || "Attach a supplier document and I will rebuild it as an Aquifert version.";
}

function studioTradeStage(deal: DeskDeal, ids: Set<string>): StudioSection | null {
  if (deal.status === "closed") return null;
  const execution = inExecution(deal, ids) || dealInExecution(deal) || deal.firmOffer?.status === "sent" || Boolean(deal.pi) || deal.salesContract?.status === "sent" || Boolean(deal.followUp?.tracking.stage);
  return execution ? "execution" : "negotiation";
}

export async function listStudioTrades() {
  const [deals, ids] = await Promise.all([listDeskDeals(), executionIds()]);
  return deals
    .slice()
    .sort((a, b) => Date.parse(b.updatedAt || b.at) - Date.parse(a.updatedAt || a.at))
    .flatMap((deal) => {
      const stage = studioTradeStage(deal, ids);
      if (!stage) return [];
      const row = {
        id: deal.id,
        reference: displayRfqCode(deal.requestId),
        product: [deal.product, shownSpecification(deal.product, deal.specification) || (deal.product ? "Specification to confirm" : "")].filter(Boolean).join(" · "),
        buyer: deal.buyerName || deal.buyerCompany || deal.buyerPhone || "Buyer",
        status: deal.status,
        stage,
      };
      return [row];
    })
    .slice(0, 80);
}

function existingOnTrade(deal: DeskDeal, docId: string) {
  return Boolean(deal.aquifertCopies?.some((item) => item.docId === docId));
}

async function saveStudioCertificateOnQuote(deal: DeskDeal, slot: "coa" | "tds", fields: { label: string; value: string }[], pdf: Uint8Array, offerId?: string) {
  const offer = (offerId ? deal.offers.find((item) => item.id === offerId) : null) ?? selectedOffer(deal) ?? deal.offers.find((item) => answerFor(item, slot)) ?? deal.offers[0];
  if (!offer) throw new Error("This trade has no supplier quote to save the certificate on.");
  const previous = answerFor(offer, slot);
  const filename = previous?.filename || `aquifert-${slot === "coa" ? "COA" : "TDS"}.pdf`;
  if (!previous) await putLibraryFile(intakeFileId(offer.id, slot), filename, pdf, "application/pdf");
  const { CERTIFICATE_PARSER } = await import("@/lib/trade-execution/certificate-template");
  const answer = {
    at: now(),
    round: previous?.round ?? 1,
    destination: previous?.destination ?? ("close_trade" as const),
    filename,
    contentType: previous?.contentType || "application/pdf",
    fields,
    note: previous?.note || "",
    review: { removed: previous?.review?.removed ?? [], parsed: true, saved: true, parser: CERTIFICATE_PARSER },
  };
  const offers = deal.offers.map((item) =>
    item.id !== offer.id
      ? item
      : {
          ...item,
          qualityAnswers: { ...(item.qualityAnswers ?? {}), [slot]: answer },
          documents: {
            ...(item.documents ?? {}),
            [slot]: item.documents?.[slot] ?? { filename, href: "", receivedAt: answer.at, fileId: intakeFileId(offer.id, slot) },
          },
        },
  );
  await putRecords(DESK_DEALS, [{ ...deal, offers, updatedAt: answer.at }]);
  const type = slot === "coa" ? "COA" : "TDS";
  const value = (label: string) => fields.find((field) => field.label === label)?.value ?? "";
  await putLibraryFile(`cert-copy-${deal.id}-${type}`, `aquifert-${type}.pdf`, pdf, "application/pdf");
  await saveCertificate({
    deal_id: deal.id,
    cert_type: type,
    state: "ready_to_review",
    original_path: filename,
    extracted: { product: value("Commodity") || deal.product, origin: value("Origin"), lab: "", results: value("Results") || value("Specification") },
    rules: normaliseRules([]),
    copy_path: `aquifert-${type}.pdf`,
    approved_by: null,
    approved_at: null,
  });
}

async function storeAquifertCopy(deal: DeskDeal, docId: string, bytes: Uint8Array, customTitle?: string) {
  const { keepCopyVersion } = await import("@/lib/trade-execution/sop-versions");
  const kept = await keepCopyVersion(deal, docId);
  const filename = `aquifert-${docId.replace(/[^\w.-]+/g, "_")}.pdf`;
  const fileId = `aquifert-doc-${deal.id}-${docId.replace(/[^\w.-]+/g, "_").slice(0, 40)}`;
  await putLibraryFile(fileId, filename, bytes, "application/pdf");
  const converted: DeskAquifertCopy = { docId, fileId, filename, contentType: "application/pdf", convertedAt: now() };
  const customDocuments = customTitle && !(kept.customDocuments ?? []).some((item) => item.id === docId)
    ? [...(kept.customDocuments ?? []), { id: docId, title: customTitle, party: "supplier" as const, createdAt: now() }]
    : kept.customDocuments;
  await putRecords(DESK_DEALS, [{
    ...kept,
    updatedAt: converted.convertedAt,
    customDocuments,
    aquifertCopies: [converted, ...(kept.aquifertCopies ?? []).filter((item) => item.docId !== docId)],
  }]);
}

export async function saveStudioIntoSystem(
  sessionId: string,
  actor: string,
  input?: { section?: StudioSection; dealId?: string; replace?: boolean; version?: number },
) {
  const session = await getStudioSession(sessionId);
  if (!session) throw new Error("That conversion was not found.");
  const wanted = input?.version;
  const current = (wanted ? session.versions.find((item) => item.n === wanted) : null) ?? latestStudioVersion(session) ?? currentStudioVersion(session);
  if (wanted && current?.n !== wanted) throw new Error("That version is not on this conversion.");
  if (!current || !versionHasContent(current)) throw new Error("There is no Aquifert version to save.");
  const section = input?.section ?? defaultSaveSection(session.kind);
  const dealId = input?.dealId || session.dealId;
  if (!section) throw new Error("Choose Trade Negotiation or Trade Execution.");
  if (!dealId) throw new Error("Choose the trade.");
  if (!saveAllowed(session.kind, section)) throw new Error("Choose Trade Negotiation or Trade Execution.");
  const docId = session.docId || saveDocId(session.kind, session.otherName);
  const deal = await getDeskDeal(dealId);
  if (!deal) throw new Error("That trade was not found.");
  const stage = studioTradeStage(deal, await executionIds());
  const href = stage === "execution" ? `/admin/desk/execution/${deal.id}` : `/admin/desk/${deal.id}`;
  if (sameSave(session.saved, { section, dealId, docId, version: current.n })) {
    return { session, message: `Already saved to ${session.saved?.href ? "that trade" : "the Aquifert system"}.`, href };
  }
  if (!stage) throw new Error("That trade is closed.");
  if (section !== stage) {
    throw new Error(stage === "execution" ? "This trade has moved to Trade execution. Save the document there." : "This trade is still in Trade Negotiation. Save the document there.");
  }
  if (existingOnTrade(deal, docId) && !input?.replace) {
    return { session, needsReplace: true as const, message: "This trade already has that document. Replace it, or keep the existing copy." };
  }
  const pdf = await readStudioPdf(session, current.n);
  if (!pdf) throw new Error("The Aquifert PDF could not be built.");
  const sheet = templateKind(session.kind);
  if (session.kind === "coa" || session.kind === "tds") {
    const slot = session.kind === "tds" ? "tds" : "coa";
    const offer = (session.offerId ? deal.offers.find((item) => item.id === session.offerId) : null) ?? selectedOffer(deal) ?? deal.offers.find((item) => answerFor(item, slot)) ?? deal.offers[0];
    if (offer) await saveStudioCertificateOnQuote(deal, session.kind, current.fields, pdf, offer.id);
    await storeAquifertCopy((await getDeskDeal(deal.id)) ?? deal, docId, pdf);
  } else {
    if (sheet && (session.kind === "final_coa" || session.kind === "final_tds")) {
      const type = session.kind === "final_coa" ? "FINAL_COA" : "FINAL_TDS";
      await putLibraryFile(`cert-copy-${deal.id}-${type}`, `aquifert-${type}.pdf`, pdf, "application/pdf");
      const value = (label: string) => current.fields.find((field) => field.label === label)?.value ?? "";
      await saveCertificate({
        deal_id: deal.id,
        cert_type: type,
        state: "ready_to_review",
        original_path: null,
        extracted: { product: value("Commodity") || deal.product, origin: value("Origin"), lab: "", results: value("Results") || value("Specification") },
        rules: normaliseRules([]),
        copy_path: `aquifert-${type}.pdf`,
        approved_by: null,
        approved_at: null,
      });
    }
    const listed = new Set(["coa", "tds", "final_coa", "final_tds", "purchase_order", "documentary_instructions", "packing_list"]);
    await storeAquifertCopy(deal, docId, pdf, listed.has(docId) ? undefined : studioKindLabel(session.kind, session.otherName));
  }
  const stored = await getDeskDeal(deal.id);
  if (!stored?.aquifertCopies?.some((item) => item.docId === docId)) throw new Error("The document was not stored on that trade.");
  const saved = {
    section,
    dealId: deal.id,
    docId,
    version: current.n,
    at: now(),
    actor,
    href,
  };
  const next = await saveStudioSession({ ...session, savedAt: saved.at, saved, dealId: deal.id, updatedAt: now() });
  if (pdf) await putLibraryFile(`studio-${session.id}-saved`, `aquifert-${session.kind}.pdf`, pdf, "application/pdf");
  logStudio("save", next, { dealId: deal.id, section, version: current.n, actor });
  await import("@/lib/document-studio/setup-store")
    .then(async ({ keepStudioExample, logStudioOutcome }) => {
      await keepStudioExample({ kind: session.kind, filename: session.filename, version: current, actor });
      await logStudioOutcome({ sessionId: session.id, kind: session.kind, filename: session.filename, outcome: "saved", detail: `Saved version ${current.n}` });
    })
    .catch(() => undefined);
  return {
    session: next,
    message: `Version ${current.n} is back on ${displayRfqCode(deal.requestId)} as the buyer copy. The supplier original stays on the trade.`,
    href,
  };
}
