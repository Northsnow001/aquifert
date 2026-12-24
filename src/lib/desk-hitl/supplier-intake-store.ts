import "server-only";

import { randomBytes } from "crypto";
import { getRecord, listRecords, putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { libraryStoredName, putLibraryFile, readLibraryFile, removeLibraryFiles } from "@/lib/data/files";
import type { DeskDeal, DeskMessage, DeskOffer, SupplierAnswer, SupplierRequestLink } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { brandedHtml, brandedText, DESK_EMAIL, type EmailBlock } from "@/lib/email/brand";
import { supplierReplyDelivery } from "@/lib/desk-hitl/supplier-email";
import { answerFor, fieldValue, firmOfferRequestLetter, FORM_SLOT_LABEL, formPath, restoredSupplierAnswer, sameSupplierUpload, SLOT_LABEL, SLOT_TEMPLATE, supplierFormWechatText, supplierOpenIdForEmail, uploadAllowed, uploadContentType, uploadTypeError, withCertificateAnswer, type FinalSlot, type IntakeKind, type IntakeSlot, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import { letterHtml } from "@/lib/email-enquiries/rfq-copy";
import { extractRfqCode } from "@/lib/trade/rfq-code";
import { formatSupplierReply } from "@/lib/desk-hitl/supplier-email";
import { photoDisplayName } from "@/lib/desk-hitl/photo-name";
import { bothFinalUploaded, FINAL_CERT } from "@/lib/trade-execution/final-documents";

const now = () => new Date().toISOString();
const idOf = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const FILE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function message(text: string): DeskMessage {
  return { id: idOf("msg"), at: now(), from: "system", channel: "email", text };
}

async function save(deal: DeskDeal) {
  const next = { ...deal, updatedAt: now() };
  await putRecords(DESK_DEALS, [next]);
  return (await getRecord(DESK_DEALS, deal.id)) ?? next;
}

function origin() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://aquifert.com").replace(/\/$/, "");
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] ?? char);
}

async function supplierWechat(offer: DeskOffer, email: string) {
  try {
    const { listTradeSuppliers } = await import("@/lib/trade/store");
    const rows = await listTradeSuppliers();
    const byEmail = supplierOpenIdForEmail(rows, email);
    if (byEmail) return byEmail;
    const onOffer = offer.wechatOpenId?.trim() || "";
    if (onOffer) return onOffer;
    const want = offer.supplierName.trim().toLowerCase();
    const hit = rows.find((row) => want && row.companyName.trim().toLowerCase() === want && row.wechatOpenid?.trim());
    return hit?.wechatOpenid?.trim() ?? "";
  } catch {
    return offer.wechatOpenId?.trim() || "";
  }
}

async function supplierEmail(offer: DeskOffer, typed: string) {
  const given = typed.trim();
  if (given.includes("@")) return given;
  if (offer.supplierEmail?.includes("@")) return offer.supplierEmail.trim();
  try {
    const { listTradeSuppliers } = await import("@/lib/trade/store");
    const rows = await listTradeSuppliers();
    const want = offer.supplierName.trim().toLowerCase();
    const hit = rows.find((row) => row.companyName.trim().toLowerCase() === want && row.email.includes("@"));
    return hit?.email ?? "";
  } catch {
    return "";
  }
}

function patchOffer(deal: DeskDeal, offerId: string, patch: (offer: DeskOffer) => DeskOffer) {
  return deal.offers.map((item) => (item.id === offerId ? patch(item) : item));
}

function linkFor(existing: SupplierRequestLink | null | undefined, to: string, again: boolean): SupplierRequestLink {
  const token = existing?.token || randomBytes(18).toString("hex");
  return {
    token,
    sentAt: existing?.sentAt || now(),
    sentTo: to,
    round: again && existing ? 2 : existing?.round || 1,
    resentAt: again && existing ? now() : existing?.resentAt ?? null,
  };
}

async function mailSupplier(input: { to: string; subject: string; heading: string; preheader: string; blocks: EmailBlock[]; kind: "supplier-quality-request" | "supplier-final-quality-request" | "supplier-firm-offer-request" }) {
  const { sendEmail } = await import("@/lib/mailer");
  const { getDeskSettings } = await import("@/lib/desk-settings/store");
  const settings = await getDeskSettings();
  const email = {
    title: input.heading,
    preheader: input.preheader,
    tagline: "Aquifert trade desk",
    eyebrow: "Supplier documents",
    heading: input.heading,
    blocks: input.blocks,
    footerNote: "You are receiving this because Aquifert asked for documents on an enquiry you quoted.",
    deskEmail: DESK_EMAIL,
  };
  const mailed = await sendEmail(
    { kind: input.kind, to: input.to, subject: input.subject, html: brandedHtml(email), text: brandedText(email) },
    supplierReplyDelivery(settings.delivery),
  );
  if (mailed.status === "failed") return { error: mailed.error || "The email was not sent." };
  if (mailed.status === "held") return { error: "Email is not connected. Nothing was sent." };
  return { ok: true as const };
}

async function mailFirmOfferRequest(to: string, subject: string, text: string) {
  const { sendEnquiryMailboxEmail } = await import("@/lib/mailer");
  const mailed = await sendEnquiryMailboxEmail({
    kind: "supplier-firm-offer-request",
    to,
    subject,
    text,
    html: letterHtml(text),
  });
  if (mailed.status === "failed") return { error: mailed.error || "The email was not sent." };
  if (mailed.status === "held") return { error: "Email is not connected. Nothing was sent." };
  return { ok: true as const };
}

/** A supplier reply to the firm-offer request, read from the enquiry mailbox, is kept on that trade. */
export async function fileSupplierFirmOfferReply(input: { from: string; subject: string; text: string }) {
  const from = input.from.trim().toLowerCase();
  if (!from.includes("@")) return false;
  const letter = `${input.subject}\n${input.text}`;
  if (!/firm offer/i.test(letter)) return false;
  const code = extractRfqCode(letter);
  const deals = await listRecords(DESK_DEALS);
  const matches = deals.flatMap((deal) =>
    deal.status === "closed"
      ? []
      : deal.offers
          .filter((offer) => offer.firmOfferRequest && (offer.supplierEmail || offer.firmOfferRequest.sentTo || "").trim().toLowerCase() === from)
          .map((offer) => ({ deal, offer })),
  );
  const found = (code ? matches.find((item) => extractRfqCode(item.deal.requestId) === code || displayRfqCode(item.deal.requestId) === displayRfqCode(code)) : null) ?? (matches.length === 1 ? matches[0] : null);
  if (!found) return false;
  const body = formatSupplierReply(input.text, input.subject).body || input.text.trim();
  if (!body) return false;
  const already = (found.offer.messages ?? []).some((row) => row.text.trim() === body && Date.now() - Date.parse(row.at) < 15 * 60 * 1000);
  if (already) return true;
  const offers = patchOffer(found.deal, found.offer.id, (item) => ({
    ...item,
    messages: [...(item.messages ?? []), { id: idOf("sup"), at: now(), from: "supplier" as const, channel: "email" as const, text: body }],
  }));
  await save({
    ...found.deal,
    offers,
    messages: [...found.deal.messages, message(`${found.offer.supplierName} replied with a firm offer.`)],
  });
  return true;
}

export async function emailSupplierRequest(input: { id: string; offerId: string; kind: IntakeKind; again?: boolean; email?: string; actor: string }) {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That shortlist was not found." };
  const offer = deal.offers.find((item) => item.id === input.offerId);
  if (!offer) return { error: "That quote was not found." };
  const to = await supplierEmail(offer, input.email || "");
  if (!to.includes("@")) return { error: "This supplier has no email. Add one, then send." };
  const again = Boolean(input.again);
  const existing = input.kind === "quality" ? offer.qualityRequest : input.kind === "final_quality" ? offer.finalQualityRequest : offer.firmOfferRequest;
  if (again && !existing) return { error: input.kind === "firm_offer" ? "Ask for the firm offer once before sending it again." : "Send the form once before sending it again." };
  if (!again && existing) return { error: input.kind === "firm_offer" ? "This request was already emailed. Use Send again to ask on the same thread." : "This form was already emailed. Use Send again to reuse the same link." };
  const link = linkFor(existing, to, again);
  const url = `${origin()}${formPath(link.token)}`;
  const reference = displayRfqCode(deal.requestId);
  const product = offer.product || deal.product || "the product";
  const firmAsk = firmOfferRequestLetter({
    supplierName: offer.supplierName,
    reference,
    product,
    quantity: deal.quantityMt ? `${deal.quantityMt} MT` : "",
  });
  const sent = input.kind === "firm_offer"
    ? await mailFirmOfferRequest(to, `${reference} | Please reply with your firm offer`, firmAsk)
    : await mailSupplier(
        input.kind === "quality"
          ? {
              to,
              kind: "supplier-quality-request",
              subject: `${reference} | Please upload ${FORM_SLOT_LABEL.coa}, ${FORM_SLOT_LABEL.tds} and product photos`,
              heading: `Documents for ${product}`,
              preheader: `One form for ${FORM_SLOT_LABEL.coa}, ${FORM_SLOT_LABEL.tds} and product photos. ${reference}.`,
              blocks: [
                { kind: "text", html: `Hello ${escapeHtml(offer.supplierName)},<br><br>Please upload three documents for ${escapeHtml(reference)} · ${escapeHtml(product)}${deal.quantityMt ? ` · ${escapeHtml(String(deal.quantityMt))} MT` : ""}. They go in one form. You can send one now and use this same link later for the rest.` },
                { kind: "steps", title: "Upload each of these", items: [FORM_SLOT_LABEL.coa, FORM_SLOT_LABEL.tds, FORM_SLOT_LABEL.photos] },
                { kind: "button", label: again ? "Open the same form" : "Upload the documents", href: url },
                { kind: "note", html: again ? "This is the same link as the first email. Your next upload is reviewed on the trade." : "Keep this link. If we ask again, it will be the same address." },
              ],
            }
          : {
              to,
              kind: "supplier-final-quality-request",
              subject: `${reference} | Please upload Final COA and Final TDS`,
              heading: `Final documents for ${product}`,
              preheader: `One form for Final COA and Final TDS. ${reference}.`,
              blocks: [
                { kind: "text", html: `Hello ${escapeHtml(offer.supplierName)},<br><br>Please upload the Final COA and Final TDS for ${escapeHtml(reference)} · ${escapeHtml(product)}. These are the final documents for this trade. Typical certificates stay on their own link.` },
                { kind: "steps", title: "Upload each of these", items: [FORM_SLOT_LABEL.final_coa, FORM_SLOT_LABEL.final_tds] },
                { kind: "button", label: again ? "Open the same form" : "Upload Final COA and Final TDS", href: url },
                { kind: "note", html: `If the button does not open, use this link: ${escapeHtml(url)}. ${again ? "This is the same link as the first email." : "Keep this link. If we ask again, it will be the same address."}` },
              ],
            },
      );
  if (!("ok" in sent)) return sent;
  const openid = await supplierWechat(offer, to);
  const what = input.kind === "quality" ? "the COA, TDS and product photos" : input.kind === "final_quality" ? "the Final COA and Final TDS" : "the firm offer";
  const wechatBody = supplierFormWechatText({ kind: input.kind, again, reference, product, url });
  let wechat: "sent" | "missing" | "failed" = openid ? "failed" : "missing";
  if (openid) {
    try {
      const { sendWechatText } = await import("@/lib/wechat/send");
      const delivered = await sendWechatText(openid, wechatBody);
      wechat = delivered.ok ? "sent" : "failed";
    } catch {
      wechat = "failed";
    }
  }
  const wechatNote = input.kind === "firm_offer"
    ? wechat === "sent"
      ? " The same ask was sent on WeChat."
      : wechat === "missing"
        ? " No WeChat id matches this email, so the ask went by email only."
        : " The email was sent. WeChat did not accept the message."
    : wechat === "sent"
      ? " The same link was sent on WeChat."
      : wechat === "missing"
        ? " No WeChat id matches this email, so the link went by email only."
        : " The email was sent. WeChat did not accept the link.";
  const offers = patchOffer(deal, offer.id, (item) => ({
    ...item,
    supplierEmail: to,
    wechatOpenId: openid || item.wechatOpenId,
    channel: input.kind === "firm_offer" ? "email" : item.channel,
    messages: [
      ...(item.messages ?? []),
      ...(input.kind === "firm_offer"
        ? [{ id: idOf("sup"), at: now(), from: "desk" as const, channel: "email" as const, text: firmAsk, actor: input.actor || "Desk" }]
        : []),
      ...(wechat === "sent"
        ? [{ id: idOf("sup"), at: now(), from: "desk" as const, channel: "wechat" as const, text: wechatBody, actor: input.actor || "Desk" }]
        : []),
    ],
    ...(input.kind === "quality" ? { qualityRequest: link } : input.kind === "final_quality" ? { finalQualityRequest: link, finalQualityCancelledAt: null } : { firmOfferRequest: link }),
  }));
  const saved = await save({
    ...deal,
    offers,
    messages: [
      ...deal.messages,
      message(
        input.kind === "firm_offer"
          ? `${input.actor || "Desk"} emailed ${offer.supplierName} <${to}> ${again ? "again " : ""}and asked for the firm offer as a reply on that email.${wechatNote}`
          : `${input.actor || "Desk"} emailed ${offer.supplierName} <${to}> ${again ? "again, same link," : "a form link"} for ${what}.${again ? " The next reply is on Trade execution." : ""}${wechatNote}`,
      ),
    ],
  });
  if (!saved) return { error: "The email was sent, but the trade could not be updated." };
  if (again) await settleSupplierTrade(saved);
  return Object.assign(saved, { formWechat: wechat });
}

export type SupplierUpload = {
  token: string;
  slot: QualitySlot | "firm_offer";
  filename: string;
  contentType: string;
  bytes: Uint8Array;
  fields: { label: string; value: string }[];
  note: string;
};

export type FinalUpload = {
  token: string;
  slot: FinalSlot;
  filename: string;
  contentType: string;
  bytes: Uint8Array;
  fields: { label: string; value: string }[];
  note: string;
};

function cleanFields(fields: { label: string; value: string }[]) {
  return fields
    .map((field) => ({ label: field.label.trim().slice(0, 80), value: field.value.trim().slice(0, 2000) }))
    .filter((field) => field.label && field.value);
}

export async function findIntake(token: string): Promise<{ deal: DeskDeal; offer: DeskOffer; kind: IntakeKind } | null> {
  const key = token.trim();
  if (!/^[a-f0-9]{20,64}$/i.test(key)) return null;
  const deals = await listRecords(DESK_DEALS);
  for (const deal of deals) {
    for (const offer of deal.offers) {
      if (offer.qualityRequest?.token === key) return { deal, offer, kind: "quality" };
      if (offer.finalQualityRequest?.token === key) return { deal, offer, kind: "final_quality" };
      if (offer.firmOfferRequest?.token === key) return { deal, offer, kind: "firm_offer" };
    }
  }
  return null;
}

export function intakeFileId(offerId: string, slot: IntakeSlot) {
  return `supply-${offerId}-${slot === "firm_offer" ? "firm-offer" : slot}`;
}

function sameBytes(left: Uint8Array | Buffer | null, right: Uint8Array | Buffer | null) {
  if (!left?.byteLength || !right?.byteLength || left.byteLength !== right.byteLength) return false;
  return Buffer.from(left).equals(Buffer.from(right));
}

function originalType(slot: "coa" | "tds" | FinalSlot) {
  if (slot === "final_coa") return "FINAL_COA";
  if (slot === "final_tds") return "FINAL_TDS";
  return slot === "coa" ? "COA" : "TDS";
}

/** The buyer copy saved from Document Studio, when that version is back on the trade. */
export async function readStudioBuyerCopy(deal: DeskDeal, slot: "coa" | "tds") {
  const copy = deal.aquifertCopies?.find((item) => item.docId === slot);
  if (!copy) return null;
  const bytes = await readLibraryFile({ id: copy.fileId, storedName: copy.filename }).catch(() => null);
  return bytes?.byteLength ? new Uint8Array(bytes) : null;
}

/** The supplier upload. A Document Studio save must not replace this file. */
export async function readSupplierOriginal(deal: DeskDeal, offer: DeskOffer, slot: "coa" | "tds" | FinalSlot) {
  const answer = answerFor(offer, slot);
  const type = originalType(slot);
  const keptId = `cert-original-${deal.id}-${type}`;
  const keptName = await libraryStoredName(keptId).catch(() => null);
  const kept = keptName ? await readLibraryFile({ id: keptId, storedName: keptName }).catch(() => null) : null;
  const intake = answer ? await readLibraryFile({ id: intakeFileId(offer.id, slot), storedName: answer.filename }).catch(() => null) : null;
  if (kept?.byteLength) {
    if (answer && !sameBytes(intake, kept)) {
      await putLibraryFile(intakeFileId(offer.id, slot), answer.filename, kept, answer.contentType || "application/pdf").catch(() => undefined);
    }
    return { bytes: kept, filename: keptName || answer?.filename || `supplier-${slot}.pdf`, contentType: answer?.contentType || "application/pdf" };
  }
  if (slot === "coa" || slot === "tds") {
    const { listStudioSessions } = await import("@/lib/document-studio/store");
    const source = (await listStudioSessions().catch(() => []))
      .filter((session) => session.dealId === deal.id && session.offerId === offer.id && (session.slot === slot || session.kind === slot))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    const uploaded = source ? await readLibraryFile({ id: source.sourceFileId, storedName: source.filename }).catch(() => null) : null;
    const copy = deal.aquifertCopies?.find((item) => item.docId === slot);
    const buyer = copy ? await readLibraryFile({ id: copy.fileId, storedName: copy.filename }).catch(() => null) : null;
    if (uploaded?.byteLength && (!intake?.byteLength || sameBytes(intake, buyer))) {
      if (answer) await putLibraryFile(intakeFileId(offer.id, slot), answer.filename, uploaded, answer.contentType || source?.contentType || "application/pdf").catch(() => undefined);
      await putLibraryFile(keptId, source?.filename || answer?.filename || `supplier-${slot}.pdf`, uploaded, source?.contentType || answer?.contentType || "application/pdf").catch(() => undefined);
      return { bytes: uploaded, filename: source?.filename || answer?.filename || `supplier-${slot}.pdf`, contentType: source?.contentType || answer?.contentType || "application/pdf" };
    }
  }
  if (!intake?.byteLength || !answer) return null;
  await putLibraryFile(keptId, answer.filename, intake, answer.contentType || "application/pdf").catch(() => undefined);
  return { bytes: intake, filename: answer.filename, contentType: answer.contentType || "application/pdf" };
}

export async function acceptSupplierUpload(input: SupplierUpload): Promise<{ ok: true } | { error: string }> {
  const contentType = input.contentType;
  if (!FILE_TYPES[contentType] || !uploadAllowed(input.slot, contentType)) return { error: uploadTypeError(input.slot) };
  if (input.bytes.byteLength <= 0) return { error: "That file is empty." };
  if (input.bytes.byteLength > 4 * 1024 * 1024) return { error: "Each file must be 4 MB or smaller." };
  const found = await findIntake(input.token);
  if (!found) return { error: "This link is no longer active." };
  if (found.kind === "quality" && input.slot === "firm_offer") return { error: "The firm offer uses its own link." };
  if (found.kind === "firm_offer" && input.slot !== "firm_offer") return { error: "This link is only for the firm offer." };
  if (found.kind === "final_quality") return { error: "This link is only for the Final COA and Final TDS." };
  const { deal, offer } = found;
  const request = input.slot === "firm_offer" ? offer.firmOfferRequest : offer.qualityRequest;
  if (!request) return { error: "This link is no longer active." };
  const filename = input.filename.replace(/[^\w.\- ()&]+/g, "_").slice(0, 80) || `document.${FILE_TYPES[contentType]}`;
  const photoId = input.slot === "photos" ? `supply-${offer.id}-photos-${Date.now().toString(36)}` : intakeFileId(offer.id, input.slot);
  await putLibraryFile(photoId, filename, input.bytes, contentType);
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const liveOffer = latest.offers.find((item) => item.id === offer.id) ?? offer;
  const liveRequest = input.slot === "firm_offer" ? liveOffer.firmOfferRequest : liveOffer.qualityRequest;
  if (!liveRequest) return { error: "This link is no longer active." };
  const answer: SupplierAnswer = {
    at: now(),
    round: liveRequest.round,
    destination: liveRequest.round === 2 ? "trade_execution" : "close_trade",
    filename,
    contentType,
    fields: cleanFields(input.fields),
    note: input.note.trim().slice(0, 800),
  };
  const href = input.slot === "photos"
    ? `/admin/desk/${latest.id}/supply-file/${liveOffer.id}/photos?file=${encodeURIComponent(photoId)}`
    : `/admin/desk/${latest.id}/supply-file/${liveOffer.id}/${input.slot === "firm_offer" ? "firm-offer" : input.slot}`;
  const doc = { filename, href, receivedAt: answer.at, fileId: photoId };
  const offers = patchOffer(latest, liveOffer.id, (item) => {
    if (input.slot === "firm_offer") {
      return { ...item, firmOfferAnswer: answer, documents: { ...(item.documents ?? {}), firmOffer: doc } };
    }
    const documents = { ...(item.documents ?? {}) };
    if (input.slot === "photos") documents.photos = [...(documents.photos ?? []), doc];
    else documents[input.slot] = doc;
    return {
      ...item,
      documents,
      qualityAnswers: { ...(item.qualityAnswers ?? {}), [input.slot]: answer },
    };
  });
  const saved = await save({
    ...latest,
    offers,
    messages: [
      ...latest.messages,
      message(
        `${liveOffer.supplierName} uploaded ${SLOT_LABEL[input.slot]} on the form.${answer.destination === "trade_execution" ? " It is on Trade execution." : " It is on this Trade Negotiation record."}`,
      ),
    ],
  });
  if (!saved) return { error: "The file was stored, but the trade could not be updated." };
  if (input.slot === "coa" || input.slot === "tds") await mirrorToExecution(saved, answer, input.bytes, input.slot === "coa" ? "COA" : "TDS");
  await rememberOnSupplier(saved, liveOffer, input.slot, photoId, filename);
  if (answer.destination === "trade_execution") await settleSupplierTrade(saved);
  return { ok: true };
}

export async function acceptFinalUpload(input: FinalUpload): Promise<{ ok: true } | { error: string }> {
  const contentType = input.contentType;
  if (!FILE_TYPES[contentType] || !uploadAllowed(input.slot, contentType)) return { error: uploadTypeError(input.slot) };
  if (input.bytes.byteLength <= 0) return { error: "That file is empty." };
  if (input.bytes.byteLength > 4 * 1024 * 1024) return { error: "Each file must be 4 MB or smaller." };
  const found = await findIntake(input.token);
  if (!found || found.kind !== "final_quality") return { error: "This link is no longer active." };
  const { deal, offer } = found;
  const request = offer.finalQualityRequest;
  if (!request) return { error: "This link is no longer active." };
  if (bothFinalUploaded(offer)) return { error: "This link is no longer active." };
  const filename = input.filename.replace(/[^\w.\- ()&]+/g, "_").slice(0, 80) || `document.${FILE_TYPES[contentType]}`;
  const fileId = intakeFileId(offer.id, input.slot);
  await putLibraryFile(fileId, filename, input.bytes, contentType);
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const liveOffer = latest.offers.find((item) => item.id === offer.id) ?? offer;
  const liveRequest = liveOffer.finalQualityRequest;
  if (!liveRequest) return { error: "This link is no longer active." };
  if (bothFinalUploaded(liveOffer)) return { error: "This link is no longer active." };
  const answer: SupplierAnswer = {
    at: now(),
    round: liveRequest.round,
    destination: "trade_execution",
    filename,
    contentType,
    fields: cleanFields(input.fields),
    note: input.note.trim().slice(0, 800),
  };
  const href = `/admin/desk/${latest.id}/supply-file/${liveOffer.id}/${input.slot}`;
  const offers = patchOffer(latest, liveOffer.id, (item) => ({
    ...item,
    documents: { ...(item.documents ?? {}), [input.slot]: { filename, href, receivedAt: answer.at, fileId } },
    finalQualityAnswers: { ...(item.finalQualityAnswers ?? {}), [input.slot]: answer },
  }));
  const saved = await save({
    ...latest,
    offers,
    messages: [...latest.messages, message(`${liveOffer.supplierName} uploaded ${SLOT_LABEL[input.slot]} on the final-document form. Typical certificates were left as they were.`)],
  });
  if (!saved) return { error: "The file was stored, but the trade could not be updated." };
  await mirrorToExecution(saved, answer, input.bytes, FINAL_CERT[input.slot]);
  await rememberOnSupplier(saved, liveOffer, input.slot, fileId, filename);
  return { ok: true };
}

export async function cancelFinalRequest(input: { id: string; offerId: string; actor: string }): Promise<{ ok: true } | { error: string }> {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const offer = deal.offers.find((item) => item.id === input.offerId);
  if (!offer?.finalQualityRequest) return { error: "There is no open Final TDS and Final COA request to cancel." };
  const offers = patchOffer(deal, offer.id, (item) => ({ ...item, finalQualityRequest: null, finalQualityCancelledAt: now() }));
  const saved = await save({
    ...deal,
    offers,
    messages: [...deal.messages, message(`${input.actor || "Desk"} cancelled the Final TDS and Final COA request. The previous upload link no longer opens.`)],
  });
  return saved ? { ok: true } : { error: "The request could not be cancelled." };
}

export async function reviseCertificate(input: { id: string; slot: "coa" | "tds"; fields: { label: string; value: string }[]; actor: string }): Promise<{ ok: true } | { error: string }> {
  const deal = await getRecord(DESK_DEALS, input.id);
  if (!deal) return { error: "That trade was not found." };
  const offer = deal.offers.find((item) => answerFor(item, input.slot));
  const current = offer ? answerFor(offer, input.slot) : null;
  if (!offer || !current) return { error: "Upload the supplier file before editing the Aquifert copy." };
  const { cleanCertificateFields, supplierIdentityLeft } = await import("@/lib/trade-execution/certificate-template");
  const fields = cleanCertificateFields(input.fields, offer.supplierName);
  const blocked = supplierIdentityLeft(fields.map((field) => field.value).join("\n"));
  if (blocked.length) return { error: `Supplier identity is still in the Aquifert copy (${blocked.join(", ")}). Remove it, then save.` };
  const { CERTIFICATE_PARSER } = await import("@/lib/trade-execution/certificate-template");
  const answer = { ...current, fields: cleanFields(fields), review: { ...(current.review ?? { removed: [] }), saved: true, parsed: true, parser: CERTIFICATE_PARSER } };
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const liveOffer = latest.offers.find((item) => item.id === offer.id) ?? offer;
  const offers = patchOffer(latest, liveOffer.id, (item) => withCertificateAnswer(item, input.slot, answer));
  const saved = await save({
    ...latest,
    offers,
    messages: [...latest.messages, message(`${input.actor} edited the Aquifert ${SLOT_LABEL[input.slot]} copy. The supplier original was left as uploaded.`)],
  });
  if (!saved) return { error: "The copy could not be saved." };
  const original = await readLibraryFile({ id: intakeFileId(offer.id, input.slot), storedName: current.filename }).catch(() => null);
  const built = await structuredCopy(input.slot, answer, original ? new Uint8Array(original) : null, offer.supplierName, true);
  const type = input.slot === "coa" ? "COA" : "TDS";
  await putLibraryFile(`cert-copy-${deal.id}-${type}`, `aquifert-${type}.pdf`, built.bytes, "application/pdf");
  const preloadId = `preload-${offer.id}-${input.slot}`;
  if (deal.foPack?.attachments.some((file) => file.id === preloadId)) {
    const { storeFoAttachmentFile } = await import("@/lib/desk-hitl/fo-pack");
    await storeFoAttachmentFile(preloadId, `aquifert-${type}.pdf`, built.bytes, "application/pdf");
  }
  await mirrorToExecution(saved, answer, original ? new Uint8Array(original) : new Uint8Array(), type, built.bytes);
  return { ok: true as const };
}

function qualityUploaded(offer: DeskOffer) {
  const answers = offer.qualityAnswers;
  return Boolean(answers?.coa || answers?.tds || answers?.photos);
}

function onExecution(answer: SupplierAnswer): SupplierAnswer {
  return answer.destination === "trade_execution" ? answer : { ...answer, destination: "trade_execution" };
}

/** Send-again plus a completed upload parks the trade on Trade execution. Round 1 stays on Closed Trade. */
export async function settleSupplierTrade(deal: DeskDeal, alreadyInExecution?: Set<string>): Promise<DeskDeal> {
  if (deal.status === "closed") return deal;
  const mirror: Array<{ offerId: string; slot: "coa" | "tds"; answer: SupplierAnswer }> = [];
  let ready = false;
  const offers = deal.offers.map((offer) => {
    const qualityReady = offer.qualityRequest?.round === 2 && qualityUploaded(offer);
    const firmReady = offer.firmOfferRequest?.round === 2 && Boolean(offer.firmOfferAnswer);
    if (!qualityReady && !firmReady) return offer;
    ready = true;
    let next = offer;
    if (qualityReady && offer.qualityAnswers) {
      const answers = { ...offer.qualityAnswers };
      let movedAnswer = false;
      for (const slot of ["coa", "tds", "photos"] as const) {
        const answer = answers[slot];
        if (!answer || answer.destination === "trade_execution") continue;
        answers[slot] = onExecution(answer);
        movedAnswer = true;
        if (slot === "coa" || slot === "tds") mirror.push({ offerId: offer.id, slot, answer });
      }
      if (movedAnswer) next = { ...next, qualityAnswers: answers };
    }
    if (firmReady && offer.firmOfferAnswer && offer.firmOfferAnswer.destination !== "trade_execution") {
      next = { ...next, firmOfferAnswer: onExecution(offer.firmOfferAnswer) };
    }
    return next;
  });
  let current = deal;
  const changed = offers.some((offer, index) => offer !== deal.offers[index]);
  if (changed) {
    current = await save({
      ...deal,
      offers,
      messages: [...deal.messages, message("The supplier form was sent again and a file came back. This trade is now on Trade execution.")],
    });
  }
  if (!ready) return current;
  const parked = alreadyInExecution?.has(deal.id) === true;
  if (!changed && mirror.length === 0 && parked) return current;
  if (!parked) {
    const { acceptIntoExecution } = await import("@/lib/trade-execution/service");
    await acceptIntoExecution(current, "Desk", { because: "supplier_documents" }).catch(() => undefined);
    alreadyInExecution?.add(deal.id);
  }
  for (const item of mirror) {
    const bytes = await readLibraryFile({ id: intakeFileId(item.offerId, item.slot), storedName: item.answer.filename }).catch((error) => {
      console.error("[desk] supplier file", error);
      return null;
    });
    if (bytes) await mirrorToExecution(current, onExecution(item.answer), new Uint8Array(bytes), item.slot === "coa" ? "COA" : "TDS");
  }
  if (!changed && mirror.length === 0) return current;
  return (await getRecord(DESK_DEALS, current.id)) ?? current;
}

export async function settleSupplierTrades(deals: DeskDeal[]) {
  const { executionIds } = await import("@/lib/trade-execution/service");
  const parked = await executionIds().catch(() => new Set<string>());
  const next: DeskDeal[] = [];
  for (const deal of deals) next.push(await settleSupplierTrade(deal, parked));
  return next;
}

async function rememberOnSupplier(deal: DeskDeal, offer: DeskOffer, slot: IntakeSlot, fileId: string, filename: string) {
  try {
    const { listTradeSuppliers } = await import("@/lib/trade/store");
    const { dataClient, databaseError } = await import("@/lib/data/db");
    const email = offer.supplierEmail?.trim().toLowerCase() || "";
    const name = offer.supplierName.trim().toLowerCase();
    const rows = await listTradeSuppliers();
    const row = rows.find((item) => email && item.email.trim().toLowerCase() === email) ?? rows.find((item) => name && item.companyName.trim().toLowerCase() === name);
    if (!row?.id) return;
    const db = dataClient();
    if (!db) return;
    const { data, error } = await db.from("trade_suppliers").select("extras").eq("id", row.id).maybeSingle();
    if (error) throw databaseError("read supplier documents", error);
    const extras = { ...((data?.extras as Record<string, unknown> | null) ?? {}) };
    const current = Array.isArray(extras.library) ? extras.library : [];
    const entry = { kind: slot, fileId, filename, requestId: deal.requestId, at: now() };
    extras.library = [...current.filter((item) => !item || typeof item !== "object" || (item as { fileId?: string }).fileId !== fileId), entry];
    const saved = await db.from("trade_suppliers").update({ extras }).eq("id", row.id);
    if (saved.error) throw databaseError("save supplier documents", saved.error);
  } catch (error) {
    console.error("[desk] supplier library", error);
  }
}

/** Takes one uploaded product photo off the trade, the firm-offer pack, and storage. */
export async function removeProductPhoto(dealId: string, offerId: string, target: { fileId?: string; href?: string }) {
  const latest = (await getRecord(DESK_DEALS, dealId));
  if (!latest) return { error: "That trade was not found." };
  const offer = latest.offers.find((item) => item.id === offerId);
  if (!offer) return { error: "That supplier was not found." };
  const fileId = target.fileId?.trim() ?? "";
  const href = target.href?.trim() ?? "";
  const photos = offer.documents?.photos ?? [];
  const hit = photos.find((photo) => (fileId && photo.fileId === fileId) || (href && photo.href === href));
  if (!hit) return { error: "That photo is not on this trade." };
  const remaining = photos.filter((photo) => photo !== hit);
  const current = offer.qualityAnswers?.photos ?? null;
  const photosAnswer = remaining.length === 0
    ? null
    : current
      ? { ...current, filename: remaining[remaining.length - 1]?.filename || current.filename }
      : current;
  const attachmentId = hit.fileId ? `photo-${hit.fileId}` : "";
  const pack = latest.foPack;
  const dropAttachment = Boolean(attachmentId && pack?.attachments.some((file) => file.id === attachmentId));
  const offers = patchOffer(latest, offer.id, (item) => ({
    ...item,
    documents: { ...(item.documents ?? {}), photos: remaining },
    qualityAnswers: { ...(item.qualityAnswers ?? {}), photos: photosAnswer },
  }));
  const saved = await save({
    ...latest,
    offers,
    foPack: pack && dropAttachment ? { ...pack, attachments: pack.attachments.filter((file) => file.id !== attachmentId) } : pack,
    messages: [...latest.messages, { id: idOf("msg"), at: now(), from: "system", channel: "app", text: `Product photo ${hit.filename} was removed.` }],
  });
  if (!saved) return { error: "The photo could not be removed." };
  if (hit.fileId) {
    await removeLibraryFiles(hit.fileId).catch((error) => console.error("[desk] photo file", error));
    if (dropAttachment) {
      const { deleteFoAttachmentFile } = await import("@/lib/desk-hitl/fo-pack");
      await deleteFoAttachmentFile(attachmentId).catch((error) => console.error("[desk] photo pack", error));
    }
    await forgetOnSupplier(offer, hit.fileId);
  }
  return { ok: true as const };
}

/** Changes the name shown for a product photo. The stored file keeps its original name. */
export async function renameProductPhoto(dealId: string, offerId: string, target: { fileId?: string; href?: string; name: string }) {
  const latest = await getRecord(DESK_DEALS, dealId);
  if (!latest) return { error: "That trade was not found." };
  const offer = latest.offers.find((item) => item.id === offerId);
  if (!offer) return { error: "That supplier was not found." };
  const fileId = target.fileId?.trim() ?? "";
  const href = target.href?.trim() ?? "";
  const photos = offer.documents?.photos ?? [];
  const hit = photos.find((photo) => (fileId && photo.fileId === fileId) || (href && photo.href === href));
  if (!hit) return { error: "That photo is not on this trade." };
  const displayName = photoDisplayName(target.name, hit.filename);
  if (!displayName) return { error: "Type a name for the photo." };
  const attachmentId = hit.fileId ? `photo-${hit.fileId}` : "";
  const offers = patchOffer(latest, offer.id, (item) => ({
    ...item,
    documents: {
      ...(item.documents ?? {}),
      photos: (item.documents?.photos ?? []).map((photo) => (photo === hit || (hit.fileId && photo.fileId === hit.fileId) || photo.href === hit.href ? { ...photo, displayName } : photo)),
    },
  }));
  const pack = latest.foPack;
  const saved = await save({
    ...latest,
    offers,
    foPack: pack && attachmentId
      ? { ...pack, attachments: pack.attachments.map((file) => (file.id === attachmentId ? { ...file, displayName } : file)) }
      : pack,
    messages: [...latest.messages, { id: idOf("msg"), at: now(), from: "system", channel: "app", text: `Product photo renamed to ${displayName}.` }],
  });
  if (!saved) return { error: "The photo name could not be saved." };
  return { ok: true as const };
}

async function forgetOnSupplier(offer: DeskOffer, fileId: string) {
  try {
    const { listTradeSuppliers } = await import("@/lib/trade/store");
    const { dataClient, databaseError } = await import("@/lib/data/db");
    const email = offer.supplierEmail?.trim().toLowerCase() || "";
    const name = offer.supplierName.trim().toLowerCase();
    const rows = await listTradeSuppliers();
    const row = rows.find((item) => email && item.email.trim().toLowerCase() === email) ?? rows.find((item) => name && item.companyName.trim().toLowerCase() === name);
    if (!row?.id) return;
    const db = dataClient();
    if (!db) return;
    const { data, error } = await db.from("trade_suppliers").select("extras").eq("id", row.id).maybeSingle();
    if (error) throw databaseError("read supplier documents", error);
    const extras = { ...((data?.extras as Record<string, unknown> | null) ?? {}) };
    const current = Array.isArray(extras.library) ? extras.library : [];
    extras.library = current.filter((item) => !item || typeof item !== "object" || (item as { fileId?: string }).fileId !== fileId);
    const saved = await db.from("trade_suppliers").update({ extras }).eq("id", row.id);
    if (saved.error) throw databaseError("save supplier documents", saved.error);
  } catch (error) {
    console.error("[desk] supplier library", error);
  }
}

export function certificateFields(deal: DeskDeal, slot: "coa" | "tds", answer: SupplierAnswer) {
  const labels = [...SLOT_TEMPLATE[slot]];
  for (const field of answer.fields) if (!labels.includes(field.label)) labels.push(field.label);
  return labels.map((label) => ({
    label,
    value: fieldValue(answer, label) || (label === "Product" ? deal.product : ""),
  }));
}

/** Rewrites the supplier upload into the Aquifert COA or TDS. The supplier page is not embedded. */
export async function ensureAquifertCertificate(deal: DeskDeal, offer: DeskOffer, slot: "coa" | "tds" | FinalSlot): Promise<Uint8Array | null> {
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const liveOffer = latest.offers.find((item) => item.id === offer.id) ?? offer;
  const answer = answerFor(liveOffer, slot);
  if (!answer) return null;
  if (slot === "coa" || slot === "tds") {
    const studio = await readStudioBuyerCopy(latest, slot);
    if (studio) {
      await putLibraryFile(`cert-copy-${deal.id}-${slot === "coa" ? "COA" : "TDS"}`, `aquifert-${slot === "coa" ? "COA" : "TDS"}.pdf`, studio, "application/pdf");
      return studio;
    }
  }
  const type = slot === "coa" ? "COA" : slot === "tds" ? "TDS" : FINAL_CERT[slot];
  const parserSlot = slot === "final_coa" || slot === "coa" ? "coa" : "tds";
  const storageId = `cert-copy-${deal.id}-${type}`;
  const filename = `aquifert-${type}.pdf`;
  try {
    const { CERTIFICATE_PARSER, cleanCertificateFields } = await import("@/lib/trade-execution/certificate-template");
    const current = answer.review?.parsed === true && answer.review.parser === CERTIFICATE_PARSER;
    const saved = answer.review?.saved === true;
    const cleaned = cleanCertificateFields(answer.fields, liveOffer.supplierName);
    const dirty = cleaned.length !== answer.fields.length || cleaned.some((field, index) => field.value !== (answer.fields[index]?.value ?? ""));
    if (saved) {
      const stored = await readLibraryFile({ id: storageId, storedName: filename }).catch(() => null);
      if (stored?.length) return new Uint8Array(stored);
    }
    if (current && !saved && !dirty) {
      const stored = await readLibraryFile({ id: storageId, storedName: filename }).catch(() => null);
      if (stored?.length) return new Uint8Array(stored);
    }
    const original = slot === "coa" || slot === "tds" || slot === "final_coa" || slot === "final_tds" ? await readSupplierOriginal(latest, liveOffer, slot) : null;
    const built = await structuredCopy(parserSlot, answer, original?.bytes ? new Uint8Array(original.bytes) : null, liveOffer.supplierName, saved, latest.product || liveOffer.product || "");
    if (!current || dirty) {
      const fresh = (await getRecord(DESK_DEALS, deal.id)) ?? latest;
      const freshOffer = fresh.offers.find((item) => item.id === liveOffer.id);
      const live = freshOffer ? answerFor(freshOffer, slot) : null;
      if (freshOffer && sameSupplierUpload(live, answer)) {
        const offers = patchOffer(fresh, freshOffer.id, (item) => withCertificateAnswer(item, slot, built.answer));
        await save({ ...fresh, offers });
      }
    }
    await putLibraryFile(storageId, filename, built.bytes, "application/pdf");
    return built.bytes;
  } catch (error) {
    console.error("[certificate]", error);
    return null;
  }
}

async function structuredCopy(slot: "coa" | "tds", answer: SupplierAnswer, original: Uint8Array | null, supplierName: string, preferFields: boolean, tradeProduct = "") {
  const { buildStructuredCertificate } = await import("@/lib/trade-execution/certificate-pdf");
  const { CERTIFICATE_PARSER, cleanCertificateFields, commodityOnTrade, modelFromFields, parseSupplierDocument, supplierPdfHasImage } = await import("@/lib/trade-execution/certificate-template");
  let next = answer;
  const hasRows = answer.fields.some((field) => (field.label === "Results" || field.label === "Specification") && field.value.trim());
  const useFields = answer.review?.parsed === true && (answer.review.parser === CERTIFICATE_PARSER ? preferFields || answer.review.saved === true : hasRows);
  if (!useFields) {
    const { extractPdfText } = await import("@/lib/trade-execution/certificate-pdf");
    const text = original?.length ? await extractPdfText(original.slice()) : "";
    const parsed = parseSupplierDocument(slot, text, { supplierName });
    const removed = [...parsed.removed];
    if (original?.length && supplierPdfHasImage(original) && !removed.some((line) => /embedded image/i.test(line.removed))) {
      removed.push({ removed: "An image embedded in the supplier document", replacement: "" });
    }
    next = { ...answer, fields: parsed.fields, review: { removed, parsed: true, parser: CERTIFICATE_PARSER } };
  } else if (answer.review?.parser !== CERTIFICATE_PARSER) {
    next = { ...next, review: { ...(answer.review ?? { removed: [], parsed: true }), parsed: true, parser: CERTIFICATE_PARSER } };
  }
  if (!useFields) {
    const commodity = commodityOnTrade(next.fields.find((field) => field.label === "Commodity")?.value ?? "", tradeProduct);
    next = {
      ...next,
      fields: next.fields.some((field) => field.label === "Commodity")
        ? next.fields.map((field) => (field.label === "Commodity" ? { ...field, value: commodity } : field))
        : [...next.fields, { label: "Commodity", value: commodity }],
    };
  }
  next = { ...next, fields: cleanCertificateFields(next.fields, supplierName) };
  const bytes = await buildStructuredCertificate(modelFromFields(slot, next.fields));
  return { answer: next, bytes };
}

export async function acceptSupplierPhotos(input: {
  token: string;
  files: { filename: string; contentType: string; bytes: Uint8Array }[];
  fields: { label: string; value: string }[];
  note: string;
}): Promise<{ ok: true } | { error: string }> {
  const found = await findIntake(input.token);
  if (!found || found.kind !== "quality") return { error: "This link is no longer active." };
  const { deal, offer } = found;
  const request = offer.qualityRequest;
  if (!request) return { error: "This link is no longer active." };
  const photos = [...(offer.documents?.photos ?? [])];
  let last: SupplierAnswer | null = offer.qualityAnswers?.photos ?? null;
  for (const file of input.files) {
    if (!FILE_TYPES[file.contentType] || !uploadAllowed("photos", file.contentType)) return { error: uploadTypeError("photos") };
    if (file.bytes.byteLength <= 0 || file.bytes.byteLength > 4 * 1024 * 1024) return { error: "Each photo must be 4 MB or smaller." };
    const filename = file.filename.replace(/[^\w.\- ()&]+/g, "_").slice(0, 80) || `photo.${FILE_TYPES[file.contentType]}`;
    const photoId = `supply-${offer.id}-photos-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    await putLibraryFile(photoId, filename, file.bytes, file.contentType);
    const at = now();
    photos.push({
      filename,
      href: `/admin/desk/${deal.id}/supply-file/${offer.id}/photos?file=${encodeURIComponent(photoId)}`,
      receivedAt: at,
      fileId: photoId,
    });
    last = {
      at,
      round: request.round,
      destination: request.round === 2 ? "trade_execution" : "close_trade",
      filename,
      contentType: file.contentType,
      fields: cleanFields(input.fields),
      note: input.note.trim().slice(0, 800),
    };
    await rememberOnSupplier(deal, offer, "photos", photoId, filename);
  }
  if (!last) return { error: "Add at least one photo." };
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  const liveOffer = latest.offers.find((item) => item.id === offer.id) ?? offer;
  const stored = [...(liveOffer.documents?.photos ?? [])];
  for (const photo of photos) {
    if (!stored.some((item) => item.fileId && item.fileId === photo.fileId)) stored.push(photo);
  }
  const offers = patchOffer(latest, liveOffer.id, (item) => ({
    ...item,
    documents: { ...(item.documents ?? {}), photos: stored },
    qualityAnswers: { ...(item.qualityAnswers ?? {}), photos: last! },
  }));
  const saved = await save({
    ...latest,
    offers,
    messages: [...latest.messages, message(`${liveOffer.supplierName} uploaded ${input.files.length} product photo${input.files.length === 1 ? "" : "s"}.`)],
  });
  return saved ? { ok: true } : { error: "The photos were stored, but the trade could not be updated." };
}

const RESTORE_SLOTS = ["coa", "tds", "final_coa", "final_tds"] as const;

/** Puts a stored supplier file back on the trade when a later save dropped the record of it. */
export async function restoreMissingUploads(deal: DeskDeal): Promise<DeskDeal> {
  const missing: Array<{ offerId: string; slot: (typeof RESTORE_SLOTS)[number]; filename: string; contentType: string; at: string }> = [];
  for (const offer of deal.offers ?? []) {
    for (const slot of RESTORE_SLOTS) {
      if (answerFor(offer, slot)) continue;
      const request = slot === "final_coa" || slot === "final_tds" ? offer.finalQualityRequest : offer.qualityRequest;
      if (!request) continue;
      const doc = offer.documents?.[slot];
      const filename = doc?.filename || (await libraryStoredName(intakeFileId(offer.id, slot)).catch(() => null));
      if (!filename) continue;
      missing.push({
        offerId: offer.id,
        slot,
        filename,
        contentType: uploadContentType(filename),
        at: doc?.receivedAt || now(),
      });
    }
  }
  if (!missing.length) return deal;
  const latest = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  let changed = false;
  const offers = latest.offers.map((offer) => {
    let next = offer;
    for (const item of missing) {
      if (item.offerId !== offer.id || answerFor(next, item.slot)) continue;
      const request = item.slot === "final_coa" || item.slot === "final_tds" ? next.finalQualityRequest : next.qualityRequest;
      if (!request) continue;
      const destination = item.slot === "final_coa" || item.slot === "final_tds" || request.round === 2 ? "trade_execution" : "close_trade";
      const answer = restoredSupplierAnswer({ request, filename: item.filename, contentType: item.contentType, destination, at: item.at });
      const fileId = intakeFileId(offer.id, item.slot);
      const doc = { filename: item.filename, href: `/admin/desk/${latest.id}/supply-file/${offer.id}/${item.slot}`, receivedAt: answer.at, fileId };
      next = item.slot === "coa" || item.slot === "tds"
        ? { ...next, documents: { ...(next.documents ?? {}), [item.slot]: doc }, qualityAnswers: { ...(next.qualityAnswers ?? {}), [item.slot]: answer } }
        : { ...next, documents: { ...(next.documents ?? {}), [item.slot]: doc }, finalQualityAnswers: { ...(next.finalQualityAnswers ?? {}), [item.slot]: answer } };
      changed = true;
    }
    return next;
  });
  if (!changed) return latest;
  return (await save({ ...latest, offers })) ?? latest;
}

async function mirrorToExecution(deal: DeskDeal, answer: SupplierAnswer, bytes: Uint8Array, type: "COA" | "TDS" | "FINAL_COA" | "FINAL_TDS", ready?: Uint8Array) {
  try {
    const { saveCertificate } = await import("@/lib/trade-execution/service");
    const { normaliseRules } = await import("@/lib/trade-execution/rules");
    const slot = type === "COA" || type === "FINAL_COA" ? "coa" : "tds";
    const answerSlot = type === "FINAL_COA" ? "final_coa" : type === "FINAL_TDS" ? "final_tds" : slot;
    const value = (label: string) => answer.fields.find((field) => field.label === label)?.value ?? "";
    const extracted = {
      product: value("Commodity") || value("Product") || deal.product,
      origin: value("Origin"),
      lab: "",
      results: value("Results") || value("Specification") || value("Composition"),
    };
    const rules = normaliseRules([]);
    const supplierName = deal.offers.find((item) => answerFor(item, answerSlot)?.filename === answer.filename)?.supplierName ?? "";
    const copy = ready ?? (await structuredCopy(slot, answer, bytes.length ? bytes : null, supplierName, answer.fields.some((field) => field.label === "Commodity"))).bytes;
    if (bytes.length) await putLibraryFile(`cert-original-${deal.id}-${type}`, answer.filename, bytes, answer.contentType);
    await putLibraryFile(`cert-copy-${deal.id}-${type}`, `aquifert-${type}.pdf`, copy, "application/pdf");
    await saveCertificate({
      deal_id: deal.id,
      cert_type: type,
      state: "ready_to_review",
      original_path: answer.filename,
      extracted,
      rules,
      copy_path: `aquifert-${type}.pdf`,
      approved_by: null,
      approved_at: null,
    });
  } catch {
    /* The reply is already on the deal. Trade execution still reads it from there. */
  }
}
