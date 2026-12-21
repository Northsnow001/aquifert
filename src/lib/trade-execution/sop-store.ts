import "server-only";

import { PDFDocument, StandardFonts } from "pdf-lib";
import { putLibraryFile, readLibraryFile } from "@/lib/data/files";
import { getRecord, putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { attachUploadLink, uploadMail } from "@/lib/desk-hitl/doc-upload";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal, DeskManualFile } from "@/lib/desk-hitl/types";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { startStudioFromChecklist } from "@/lib/document-studio/session";
import { buyerDocumentFromDeal, salesContractDraftFromDeal, supplierDocumentFromDeal } from "@/lib/firm-order/from-deal";
import { buildFirmOrderPdf, firmOrderFilename } from "@/lib/firm-order/pdf";
import { sendEmail, type MailAttachment } from "@/lib/mailer";
import { getTradeBuyerByEmail, listTradeSuppliers } from "@/lib/trade/store";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { recordExecutionAudit } from "@/lib/trade-execution/service";
import { keepManualVersion } from "@/lib/trade-execution/sop-versions";
import {
  aquifertHref,
  buyerAttachmentAllowed,
  buyerCalculation,
  canMarkSupplierDeposit,
  dealWithBuyerPrice,
  emptySop,
  firmOfferAccepted,
  hardGateForStep,
  kycComplete,
  needsReason,
  paymentDueDate,
  sopOf,
  stepStatus,
  supplierCalculation,
  textLeaksBuyerPrice,
  textLeaksSupplier,
  verbatimLc,
  SOP_DOCS,
  type ExecutionSop,
  type SopKyc,
  type SopPayment,
  type SopStatus,
} from "@/lib/trade-execution/sop";

const now = () => new Date().toISOString();
const idOf = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export async function kycFor(deal: DeskDeal): Promise<SopKyc> {
  const buyer = deal.buyerEmail ? await getTradeBuyerByEmail(deal.buyerEmail).catch(() => null) : null;
  const offer = selectedOffer(deal);
  const suppliers = await listTradeSuppliers().catch(() => []);
  const email = offer?.supplierEmail?.trim().toLowerCase() || "";
  const supplier = suppliers.find((row) => email && row.email.trim().toLowerCase() === email) ?? null;
  const sop = sopOf(deal);
  const buyerStatus = buyer?.kycStatus || "not on the buyer list";
  return {
    buyerStatus,
    buyerComplete: kycComplete(buyerStatus),
    supplierStatus: sop.supplierKyc?.status || (supplier ? "no KYC field on the supplier record" : "supplier not matched"),
    supplierComplete: sop.supplierKyc?.status === "complete",
    supplierFieldMissing: true,
  };
}

async function writeDeal(deal: DeskDeal) {
  await putRecords(DESK_DEALS, [{ ...deal, updatedAt: now() }]);
  return (await getRecord(DESK_DEALS, deal.id)) ?? deal;
}

function withAudit(sop: ExecutionSop, actor: string, what: string, detail: string, extra?: Partial<ExecutionSop["audit"][number]>): ExecutionSop {
  return {
    ...sop,
    audit: [{ id: idOf("sop"), at: now(), actor, what, detail, ...extra }, ...sop.audit],
  };
}

async function persist(deal: DeskDeal, sop: ExecutionSop, actor: string, what: string, detail: string, extra?: Partial<ExecutionSop["audit"][number]>) {
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const nextSop = withAudit(sop, actor, what, detail, extra);
  const saved = await writeDeal({
    ...latest,
    executionSop: nextSop,
    messages: [...latest.messages, { id: idOf("msg"), at: now(), from: "system", channel: "app", text: `${what}. ${detail}`.trim() }],
  });
  await recordExecutionAudit({ deal_id: deal.id, stage: "trade_execution", area: "Execution guide", channel: "Desk", actor, what, detail }).catch(() => undefined);
  return saved;
}

function requireAccepted(deal: DeskDeal) {
  if (!firmOfferAccepted(deal)) return "The buyer has not accepted the firm offer, so trade execution cannot proceed.";
  return null;
}

export async function setSopStep(input: { id: string; step: number; status: SopStatus; reason: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const blocked = requireAccepted(deal);
  if (blocked) return { error: blocked };
  const sop = sopOf(deal);
  const current = stepStatus(sop, input.step);
  const reason = input.reason.trim();
  if (needsReason(current, input.status, input.step, sop) && reason.length < 4) return { error: "Write the reason for this change." };
  const kyc = await kycFor(deal);
  if (input.status === "complete") {
    const gate = hardGateForStep(input.step, deal, kyc);
    if (gate) return { error: gate };
  }
  const next = {
    ...sop,
    steps: { ...sop.steps, [String(input.step)]: { status: input.status, reason, at: now(), by: input.actor } },
  };
  await persist(deal, next, input.actor, `Step ${input.step} set to ${input.status.replaceAll("_", " ")}`, reason || `Previous status ${current}.`, { step: input.step, before: current, after: input.status });
  return { ok: true as const };
}

export async function recordSupplierKyc(input: { id: string; note: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const blocked = requireAccepted(deal);
  if (blocked) return { error: blocked };
  const note = input.note.trim();
  if (note.length < 4) return { error: "Write what was checked for the supplier KYC." };
  const sop = sopOf(deal);
  await persist(deal, { ...sop, supplierKyc: { status: "complete", note, at: now(), by: input.actor } }, input.actor, "Supplier KYC recorded", note);
  return { ok: true as const };
}

export async function recordDocCheck(input: { id: string; docId: string; result: "match" | "mismatch" | "override"; note: string; actor: string; originals?: boolean }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const note = input.note.trim();
  if ((input.result === "mismatch" || input.result === "override") && note.length < 4) return { error: "Write the mismatch or the override reason." };
  const sop = sopOf(deal);
  const check = { result: input.result, note, at: now(), by: input.actor };
  const next = input.originals ? { ...sop, originals: { ...sop.originals, [input.docId]: check } } : { ...sop, checks: { ...sop.checks, [input.docId]: check } };
  await persist(deal, next, input.actor, input.originals ? "Original checked" : "Document checked", `${input.docId}: ${input.result}. ${note}`.trim());
  return { ok: true as const };
}

export async function confirmGenerated(input: { id: string; docId: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const calc = input.docId === "purchase_order" || input.docId === "documentary_instructions" || input.docId === "shipping_instructions" ? supplierCalculation(deal) : buyerCalculation(deal);
  if ("error" in calc) return { error: calc.error };
  const sop = sopOf(deal);
  await persist(deal, { ...sop, confirmed: { ...sop.confirmed, [input.docId]: { at: now(), by: input.actor } } }, input.actor, "Document confirmed", `${input.docId} confirmed at ${calc.currency} ${calc.grandTotal.toFixed(2)}. Line ${calc.unitPrice} x ${calc.quantityMt} MT = ${calc.lineTotal}.`);
  return { ok: true as const };
}

export async function editBuyerPrice(input: { id: string; price: number; reason: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  if (deal.buyerPrice == null) return { error: "There is no pulled buyer price to edit." };
  if (!(input.price > 0)) return { error: "The edited buyer price must be above zero." };
  const reason = input.reason.trim();
  if (reason.length < 4) return { error: "Write why the pulled buyer price is being changed." };
  const sop = sopOf(deal);
  const original = sop.priceEdit?.original ?? deal.buyerPrice;
  const before = buyerCalculation(deal);
  const afterDeal = { ...deal, executionSop: { ...sop, priceEdit: { original, edited: input.price, reason, at: now(), by: input.actor } } };
  const after = buyerCalculation(afterDeal);
  if ("error" in after) return { error: after.error };
  const detail = `Pulled ${original}. Edited ${input.price}. ${reason}. Old total ${"error" in before ? before.error : before.grandTotal}. New total ${after.grandTotal}.`;
  await persist(deal, { ...sop, priceEdit: { original, edited: input.price, reason, at: now(), by: input.actor }, confirmed: {} }, input.actor, "Buyer price edited", detail);
  return { ok: true as const };
}

export async function logPayment(input: { id: string; kind: SopPayment["kind"]; amount: number; currency: string; payer: string; payee: string; paidOn: string; reference: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const sop = sopOf(deal);
  if (input.kind === "supplier_deposit" && !canMarkSupplierDeposit(sop)) return { error: "Buyer funds must be logged before a supplier deposit can be marked paid." };
  if (!(input.amount > 0)) return { error: "The payment amount must be above zero." };
  if (!input.payer.trim() || !input.payee.trim() || !input.paidOn.trim() || !input.reference.trim()) return { error: "Enter the payer, payee, date and reference." };
  const row: SopPayment = { id: idOf("pay"), at: now(), actor: input.actor, kind: input.kind, amount: input.amount, currency: input.currency || deal.currency || "USD", payer: input.payer.trim(), payee: input.payee.trim(), paidOn: input.paidOn.trim(), reference: input.reference.trim(), evidenceName: "" };
  await persist(deal, { ...sop, payments: [row, ...sop.payments] }, input.actor, "Payment logged off platform", `${row.kind} ${row.currency} ${row.amount} ${row.reference}. This records a payment made outside Aquifert.`);
  return { ok: true as const };
}

export async function saveLcWording(input: { id: string; applies: boolean; text: string; reason: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const sop = sopOf(deal);
  const text = verbatimLc(input.text);
  if (input.applies && !text) return { error: "Paste the LC wording exactly." };
  if (sop.lc.versions.length && input.reason.trim().length < 4) return { error: "Write why the LC wording is being replaced. The previous version stays on the trade." };
  const versions = input.applies ? [...sop.lc.versions, { text, reason: input.reason.trim() || "First LC wording", at: now(), by: input.actor }] : sop.lc.versions;
  await persist(deal, { ...sop, lc: { applies: input.applies, versions } }, input.actor, "LC wording saved", input.applies ? "Stored exactly as entered." : "LC does not apply.");
  return { ok: true as const };
}

export async function saveSopRecord(input: { id: string; actor: string; patch: Partial<ExecutionSop>; what: string; detail: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const sop = sopOf(deal);
  await persist(deal, { ...sop, ...input.patch }, input.actor, input.what, input.detail);
  return { ok: true as const };
}

async function simplePdf(title: string, lines: string[]) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText(title.slice(0, 80), { x: 48, y: 790, size: 14, font });
  lines.forEach((line, index) => page.drawText(line.slice(0, 95), { x: 48, y: 760 - index * 16, size: 10, font }));
  return Buffer.from(await doc.save());
}

export async function attachmentFor(deal: DeskDeal, docId: string, party: "buyer" | "supplier"): Promise<MailAttachment | { error: string }> {
  const doc = SOP_DOCS.find((item) => item.id === docId);
  if (!doc) return { error: "That document is not on the checklist." };
  if (party === "buyer") {
    if (doc.converts && !buyerAttachmentAllowed(deal, docId)) return { error: "Only the Aquifert copy can be sent to the buyer." };
    const copy = deal.aquifertCopies?.find((item) => item.docId === docId);
    if (copy) {
      const bytes = await readLibraryFile({ id: copy.fileId, storedName: copy.filename });
      if (!bytes) return { error: "The Aquifert copy is missing from storage." };
      return { filename: copy.filename.replace(/supplier/gi, "aquifert"), content: bytes, contentType: copy.contentType || "application/pdf" };
    }
    if (docId === "coa" || docId === "tds") {
      const offer = selectedOffer(deal);
      if (!offer) return { error: "Choose the supplier first." };
      const { ensureAquifertCertificate } = await import("@/lib/desk-hitl/supplier-intake-store");
      const bytes = await ensureAquifertCertificate(deal, offer, docId);
      if (!bytes) return { error: "The Aquifert copy is not ready." };
      return { filename: `aquifert-${docId.toUpperCase()}.pdf`, content: bytes, contentType: "application/pdf" };
    }
    const priced = dealWithBuyerPrice(deal);
    const calc = buyerCalculation(deal);
    if (doc.generated && "error" in calc) return { error: calc.error };
    if (docId === "payment_request") {
      if ("error" in calc) return { error: calc.error };
      const due = paymentDueDate(sopOf(deal).clearance?.blDate || "", deal.execution?.paymentTerms || deal.firmOffer?.order.payment_terms || "");
      if ("error" in due) return { error: due.error };
      const request = sopOf(deal).paymentRequest;
      const lines = [
        `Trade ${displayRfqCode(deal.requestId)}`,
        `Amount ${calc.currency} ${calc.grandTotal.toFixed(2)}`,
        `Due ${due.dueDate}`,
        due.calculation,
        `Reference ${request?.reference || displayRfqCode(deal.requestId)}`,
        calc.words,
      ];
      return { filename: `aquifert-payment-request-${displayRfqCode(deal.requestId)}.pdf`, content: await simplePdf("Payment request", lines), contentType: "application/pdf" };
    }
    const order = docId === "sales_contract" ? salesContractDraftFromDeal(priced) : docId === "proforma_invoice" || docId === "commercial_invoice" ? (priced.pi?.order ?? buyerDocumentFromDeal(priced, "proforma")) : null;
    if (!order) return { error: "That buyer document is not ready to attach." };
    return { filename: firmOrderFilename(order), content: await buildFirmOrderPdf(order, docId === "commercial_invoice" ? "COMMERCIAL INVOICE" : undefined), contentType: "application/pdf" };
  }
  if (doc.sentTo === "buyer" && doc.generated) return { error: "A buyer-price document cannot be sent to the supplier." };
  const calc = supplierCalculation(deal);
  if (doc.generated && "error" in calc) return { error: calc.error };
  if (docId === "shipping_instructions") {
    if ("error" in calc) return { error: calc.error };
    const sop = sopOf(deal);
    const lc = sop.lc.applies ? sop.lc.versions.at(-1)?.text || "" : "";
    const lines = [
      `Trade ${displayRfqCode(deal.requestId)}`,
      `Quantity ${calc.quantityMt} MT`,
      deal.execution?.destinationPort || deal.destination || "",
      lc,
    ].filter(Boolean);
    return { filename: `aquifert-shipping-instructions-${displayRfqCode(deal.requestId)}.pdf`, content: await simplePdf("Shipping instructions", lines), contentType: "application/pdf" };
  }
  const order = docId === "purchase_order" || docId === "documentary_instructions" ? supplierDocumentFromDeal(deal, docId) : null;
  if (order) {
    return { filename: firmOrderFilename(order), content: await buildFirmOrderPdf(order), contentType: "application/pdf" };
  }
  const manual = deal.manualFiles?.find((item) => item.docId === docId);
  if (manual) {
    const bytes = await readLibraryFile({ id: manual.fileId, storedName: manual.filename });
    if (!bytes) return { error: "That upload is missing." };
    return { filename: manual.filename, content: bytes, contentType: manual.contentType };
  }
  return { error: "That supplier document is not ready to attach." };
}

export async function sendSopMail(input: { id: string; docId: string; party: "buyer" | "supplier"; kind: "request" | "send"; to: string; subject: string; body: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const blocked = requireAccepted(deal);
  if (blocked) return { error: blocked };
  const doc = SOP_DOCS.find((item) => item.id === input.docId);
  if (!doc) return { error: "That document is not on the checklist." };
  const to = input.to.trim();
  const subject = input.subject.trim();
  const body = input.body;
  if (!to.includes("@") || !subject || !body.trim()) return { error: "Enter the recipient, subject and message." };
  const offer = selectedOffer(deal);
  if (input.party === "buyer" && textLeaksSupplier(`${subject}\n${body}`, offer?.supplierName || "")) return { error: "The buyer email still names the supplier. Remove that before sending." };
  if (input.party === "supplier" && textLeaksBuyerPrice(`${subject}\n${body}`, deal.buyerPrice)) return { error: "The supplier email still shows the buyer price. Remove that before sending." };
  if (input.kind === "send" && input.party === "buyer" && doc.converts && !aquifertHref(deal, doc.id)) return { error: "Convert this document to an Aquifert copy before sending it to the buyer." };
  if (input.kind === "send" && doc.generated && !sopOf(deal).confirmed[doc.id]) return { error: "View and confirm this document before the first send." };
  if (input.kind === "send") {
    const calc = input.party === "buyer" ? buyerCalculation(deal) : supplierCalculation(deal);
    if (doc.generated && "error" in calc) return { error: calc.error };
  }
  let linked = deal;
  let text = body;
  let html = `<p>${body.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\n", "<br>")}</p>`;
  const attachments: MailAttachment[] = [];
  if (input.kind === "request") {
    if (input.party !== "buyer" && input.party !== "supplier") return { error: "A request can go to the buyer or the supplier." };
    const attached = attachUploadLink(deal, { docId: doc.id, title: doc.name, party: input.party, email: to });
    linked = attached.deal;
    const page = uploadMail(doc.name, attached.url);
    text = `${body}\n\n${page.text}`;
    html = `${html}${page.html}`;
    if (sopOf(deal).lc.applies && (doc.id === "documentary_instructions" || doc.id === "shipping_instructions")) {
      const lc = sopOf(deal).lc.versions.at(-1)?.text;
      if (lc) {
        text = `${text}\n\n${lc}`;
        html = `${html}<pre>${lc.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</pre>`;
      }
    }
  } else {
    const file = await attachmentFor(deal, doc.id, input.party);
    if ("error" in file) return file;
    attachments.push(file);
    if (sopOf(deal).lc.applies && (doc.id === "documentary_instructions" || doc.id === "shipping_instructions")) {
      const lc = sopOf(deal).lc.versions.at(-1)?.text;
      if (lc) {
        text = `${text}\n\n${lc}`;
        html = `${html}<pre>${lc.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</pre>`;
      }
    }
  }
  const settings = await getDeskSettings();
  const mailed = await sendEmail({ kind: "desk-cadence", to, subject, text, html, attachments }, settings.delivery);
  if (mailed.status !== "sent") {
    const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
    const sop = sopOf(latest);
    await writeDeal({ ...latest, executionSop: withAudit(sop, input.actor, "Email failed", `${doc.name} to ${to}. ${mailed.error || mailed.status}. Status was not changed.`) });
    return { error: mailed.error || (mailed.status === "held" ? "Email is not connected. Nothing was sent." : "The email was not sent. The draft was kept and the document status was not changed."), draft: { to, subject, body } };
  }
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? linked;
  const sop = sopOf(latest);
  const mail = { id: idOf("mail"), docId: doc.id, at: now(), kind: input.kind, party: input.party, to, subject, body: text };
  await writeDeal({
    ...latest,
    docUploads: linked.docUploads ?? latest.docUploads,
    docMail: [mail, ...(latest.docMail ?? [])],
    executionSop: withAudit(sop, input.actor, input.kind === "request" ? "Document requested" : "Document sent", `${doc.name} to ${to}. ${subject}. Attachment ${attachments[0]?.filename || "upload link"}.`),
    messages: [...latest.messages, { id: idOf("msg"), at: now(), from: "desk", channel: "email", text: `${input.kind === "request" ? "Requested" : "Sent"} ${doc.name} ${input.party === "buyer" ? "with the buyer" : "with the supplier"} (${to}).` }],
  });
  await recordExecutionAudit({ deal_id: deal.id, stage: "trade_execution", area: "Documents", channel: "Email", actor: input.actor, what: input.kind === "request" ? "Document requested" : "Document sent", detail: `${doc.id} · ${to} · ${subject}` }).catch(() => undefined);
  return { ok: true as const };
}

export async function markStudio(input: { id: string; docId: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const doc = SOP_DOCS.find((item) => item.id === input.docId);
  if (!doc?.converts) return { error: "That document is not converted in Document Studio." };
  try {
    const session = await startStudioFromChecklist({ dealId: deal.id, docId: input.docId });
    const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
    const sop = sopOf(latest);
    await persist(latest, { ...sop, studio: { ...sop.studio, [input.docId]: { at: now(), by: input.actor } } }, input.actor, "Sent to Document Studio", input.docId);
    return { ok: true as const, studioId: session.id };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not send that file to Document Studio." };
  }
}

export async function uploadSopFile(input: { id: string; docId: string; file: File; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const doc = SOP_DOCS.find((item) => item.id === input.docId);
  if (!doc) return { error: "That document is not on the checklist." };
  if (!(input.file instanceof File) || input.file.size <= 0) return { error: "Choose a file." };
  if (input.file.size > 4 * 1024 * 1024) return { error: "The file must be 4 MB or smaller." };
  const filename = input.file.name.replace(/[^\w.\- ()&]+/g, "_").slice(0, 80) || "document";
  const lower = filename.toLowerCase();
  const contentType = lower.endsWith(".pdf") ? "application/pdf" : lower.endsWith(".png") ? "image/png" : lower.endsWith(".webp") ? "image/webp" : lower.endsWith(".gif") ? "image/gif" : lower.endsWith(".jpg") || lower.endsWith(".jpeg") ? "image/jpeg" : "";
  if (!contentType) return { error: "Upload a PDF or an image." };
  const kept = await keepManualVersion(deal, doc.id);
  const fileId = `manual-${deal.id}-${doc.id.replace(/[^\w.-]+/g, "_").slice(0, 80)}`;
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  await putLibraryFile(fileId, filename, bytes, contentType);
  const uploaded: DeskManualFile = { docId: doc.id, fileId, filename, contentType, uploadedAt: now() };
  const sop = sopOf(kept);
  await writeDeal({
    ...kept,
    manualFiles: [uploaded, ...(kept.manualFiles ?? []).filter((item) => item.docId !== doc.id)],
    executionSop: withAudit(sop, input.actor, "Document received", `${doc.name} (${filename}).`),
    messages: [...kept.messages, { id: idOf("msg"), at: uploaded.uploadedAt, from: "system", channel: "app", text: `Uploaded ${doc.name} (${filename}).` }],
  });
  return { ok: true as const };
}

export function paymentPreview(deal: DeskDeal) {
  const sop = sopOf(deal);
  return paymentDueDate(sop.clearance?.blDate || "", deal.execution?.paymentTerms || deal.firmOffer?.order.payment_terms || "");
}

export { emptySop };
