"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import type { PiEditorValues } from "@/lib/desk-hitl/pi";
import {
  addFoAttachment,
  closeAllOpenDeals,
  closeDeal,
  endNegotiation,
  confirmIndication,
  continueWithoutIndication,
  markSupplierDocument,
  messageSupplier,
  recordDealSend,
  saveFirmEmail,
  saveIndicationDraft,
  selectSupplierOffer,
  setBuyerPlan,
  setOfferShortlist,
  confirmSupplierFo,
  getDeskDeal,
  handNegotiationToAgent,
  issueSupplierPack,
  markFirmOfferSent,
  retitleFoAttachment,
  markPiSent,
  markSalesContractSent,
  noteQualitySentToBuyer,
  preloadFirmOfferQuality,
  rejectFirmOffer,
  returnNegotiationToFirmOffer,
  removeFoAttachment,
  saveFirmOfferDraft,
  saveFirmOfferOrder,
  savePiDraft,
  saveSalesContractDraft,
  sendDeskReply,
  sendMillFirmOfferNow,
} from "@/lib/desk-hitl/store";
import { putLibraryFile, readLibraryFile } from "@/lib/data/files";
import { putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { parseFoUpload, readFoAttachmentFile } from "@/lib/desk-hitl/fo-pack";
import { answerFor, SLOT_LABEL } from "@/lib/desk-hitl/supplier-intake";
import { FO_ATTACHMENT_LABEL, type DeskAquifertCopy, type DeskDeal, type DeskDocMail, type DeskManualFile } from "@/lib/desk-hitl/types";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { buyerQualityDocsEmail } from "@/lib/email/templates";
import { ensureOfferLines, fillBlankOfferLines, fillBlankOrderFromLetter, firmOfferEmailDocument, firmOfferEmailFromMarkdown, firmOfferMissing } from "@/lib/firm-order/offer-email";
import { buyerDocumentFromDeal, firmOfferDraftFromDeal, salesContractDraftFromDeal, supplierDocumentFromDeal } from "@/lib/firm-order/from-deal";
import { buildFirmOrderPdf, firmOrderFilename } from "@/lib/firm-order/pdf";
import { buyerShareBlock } from "@/lib/desk-hitl/buyer-share";
import { attachUploadLink, uploadMail } from "@/lib/desk-hitl/doc-upload";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { emailSupplierRequest, ensureAquifertCertificate, intakeFileId, readStudioBuyerCopy, removeProductPhoto, renameProductPhoto } from "@/lib/desk-hitl/supplier-intake-store";
import { sendEmail } from "@/lib/mailer";
import { getSession } from "@/lib/session";

async function requireAdmin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user;
}

export async function confirmIndicationAction(input: {
  id: string;
  offerId: string;
  marginPct: number | null;
  marginPerMt?: number | null;
  text: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const text = String(input.text ?? "").trim();
  if (!text) return { ok: false, message: "Write the indication, then send it. Nothing goes to the buyer before that." };
  const deal = await confirmIndication({
    id: String(input.id ?? "").trim(),
    offerId: String(input.offerId ?? "").trim(),
    marginPct: input.marginPct,
    marginPerMt: input.marginPerMt ?? null,
    actor: user.name || user.email,
    text,
  });
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

function refreshDeal(id: string) {
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${id}`);
  revalidatePath("/admin", "layout");
}

export async function saveIndicationDraftAction(input: { id: string; offerId: string; marginPct: number | null; marginPerMt?: number | null; text: string }) {
  const user = await requireAdmin();
  const deal = await saveIndicationDraft({ ...input, id: String(input.id ?? "").trim(), actor: user.name || user.email });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  return { ok: true as const };
}

export async function setOfferShortlistAction(input: { id: string; offerId: string; shortlisted: boolean }) {
  const user = await requireAdmin();
  const deal = await setOfferShortlist({ ...input, id: String(input.id ?? "").trim(), actor: user.name || user.email });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  return { ok: true as const };
}

export async function selectSupplierOfferAction(input: { id: string; offerId: string }) {
  const user = await requireAdmin();
  const deal = await selectSupplierOffer({ id: String(input.id ?? "").trim(), offerId: String(input.offerId ?? "").trim(), actor: user.name || user.email });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  return { ok: true as const };
}

export async function setBuyerPlanAction(input: { id: string; plan: "aq_one" | "aq_zero" | "aq_analytics" }) {
  const user = await requireAdmin();
  const deal = await setBuyerPlan({ id: String(input.id ?? "").trim(), plan: input.plan, actor: user.name || user.email });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  return { ok: true as const };
}

export async function continueWithoutIndicationAction(input: { id: string; offerId: string }) {
  const user = await requireAdmin();
  const deal = await continueWithoutIndication({ id: String(input.id ?? "").trim(), offerId: String(input.offerId ?? "").trim(), actor: user.name || user.email });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  return { ok: true as const };
}

export async function messageSupplierAction(input: { id: string; offerId: string; channel: "email" | "wechat" | "whatsapp"; text: string }) {
  const user = await requireAdmin();
  const deal = await messageSupplier({ ...input, id: String(input.id ?? "").trim(), actor: user.name || user.email });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  return { ok: true as const };
}

export async function markSupplierDocumentAction(input: { id: string; offerId: string; kind: "coa" | "tds" | "photos" | "firmOffer"; filename: string; href: string }) {
  const user = await requireAdmin();
  const deal = await markSupplierDocument({ ...input, id: String(input.id ?? "").trim(), actor: user.name || user.email });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  return { ok: true as const };
}

export async function emailSupplierRequestAction(input: { id: string; offerId: string; kind: "quality" | "firm_offer"; again?: boolean; email?: string }) {
  const user = await requireAdmin();
  const deal = await emailSupplierRequest({
    id: String(input.id ?? "").trim(),
    offerId: String(input.offerId ?? "").trim(),
    kind: input.kind,
    again: Boolean(input.again),
    email: String(input.email ?? ""),
    actor: user.name || user.email,
  });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  const offer = deal.offers.find((item) => item.id === input.offerId);
  const to = input.kind === "quality" ? offer?.qualityRequest?.sentTo : offer?.firmOfferRequest?.sentTo;
  const what = input.kind === "quality" ? "COA, TDS and product photos" : "firm offer";
  if (input.kind === "firm_offer") {
    return {
      ok: true as const,
      message: input.again
        ? `Asked ${to} again to reply on the same email with the firm offer.`
        : `Emailed ${to} and asked them to reply with the firm offer.`,
    };
  }
  const wechat = "formWechat" in deal ? deal.formWechat : undefined;
  const wechatNote = wechat === "sent"
    ? " The same link was sent on WeChat."
    : wechat === "missing"
      ? " No WeChat id matches this email, so it went by email only."
      : wechat === "failed"
        ? " The email was sent. WeChat did not accept the link."
        : "";
  return {
    ok: true as const,
    message: input.again
      ? `Sent again to ${to}. Same link. The next reply appears on Trade execution.${wechatNote}`
      : `Emailed ${to} one form for the ${what}.${wechatNote}`,
  };
}

const BUYER_QUALITY = ["coa", "tds", "photos"] as const;

export async function reviseCertificateAction(input: {
  id: string;
  slot: "coa" | "tds";
  fields: { label: string; value: string }[];
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const { reviseCertificate } = await import("@/lib/desk-hitl/supplier-intake-store");
  const result = await reviseCertificate({
    id: String(input.id ?? "").trim(),
    slot: input.slot,
    fields: Array.isArray(input.fields) ? input.fields : [],
    actor: user.name || user.email || "Desk",
  });
  if ("error" in result) return { ok: false, message: result.error };
  refreshDeal(String(input.id ?? "").trim());
  return { ok: true };
}

export async function sendQualityToBuyerAction(input: {
  id: string;
  offerId: string;
  slots: Array<"coa" | "tds" | "photos">;
}): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const id = String(input.id ?? "").trim();
  const offerId = String(input.offerId ?? "").trim();
  const slots = BUYER_QUALITY.filter((slot) => input.slots?.includes(slot));
  if (!slots.length) return { ok: false, message: "Choose COA, TDS or product photos." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const offer = deal.offers.find((item) => item.id === offerId);
  if (!offer) return { ok: false, message: "That supplier was not found." };
  const to = deal.buyerEmail?.trim() || "";
  if (!to.includes("@")) return { ok: false, message: "Set the buyer email on this trade before sending." };
  const missing: string[] = [];
  const attachments: { filename: string; content: Buffer; contentType: string }[] = [];
  for (const slot of slots) {
    const answer = answerFor(offer, slot);
    const label = SLOT_LABEL[slot];
    if (!answer) {
      missing.push(label);
      continue;
    }
    if (slot === "photos") {
      const photos = offer.documents?.photos ?? [];
      if (photos.length === 0) {
        missing.push(label);
        continue;
      }
      for (const photo of photos) {
        const bytes = await readLibraryFile({ id: photo.fileId || intakeFileId(offer.id, slot), storedName: photo.filename });
        if (!bytes) continue;
        attachments.push({ filename: photo.filename, content: bytes, contentType: photo.filename.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg" });
      }
      if (!attachments.some((file) => photos.some((photo) => photo.filename === file.filename))) missing.push(label);
      continue;
    }
    const bytes = await ensureAquifertCertificate(deal, offer, slot);
    if (!bytes) {
      missing.push(`${label} Aquifert copy`);
      continue;
    }
    attachments.push({ filename: `aquifert-${slot === "coa" ? "COA" : "TDS"}.pdf`, content: Buffer.from(bytes), contentType: "application/pdf" });
  }
  if (missing.length) return { ok: false, message: `${missing.join(", ")} ${missing.length === 1 ? "has" : "have"} not come back on the form yet.` };
  const labels = slots.map((slot) => SLOT_LABEL[slot]);
  const copy = buyerQualityDocsEmail({ requestId: deal.requestId, product: deal.product, specification: shownSpecification(deal.product, deal.specification || deal.execution?.specification || ""), buyerName: deal.buyerName, documents: labels });
  const settings = await getDeskSettings();
  const mailed = await sendEmail(
    { kind: "buyer-quality-docs", to, subject: copy.subject, html: copy.html, text: copy.text, attachments },
    settings.delivery,
  );
  if (mailed.status === "failed") return { ok: false, message: mailed.error || "Email failed." };
  if (mailed.status === "held") return { ok: false, message: "Email is not connected. Nothing was sent." };
  const noted = await noteQualitySentToBuyer(id, user.name || user.email, to, labels, copy.subject, copy.text);
  if ("error" in noted) return { ok: false, message: noted.error };
  refreshDeal(id);
  return { ok: true, message: `Emailed ${labels.join(", ")} to ${to}.` };
}

export async function saveFirmEmailAction(input: { id: string; subject: string; note: string; body?: string }) {
  const user = await requireAdmin();
  const deal = await saveFirmEmail({ ...input, id: String(input.id ?? "").trim(), actor: user.name || user.email });
  if ("error" in deal) return { ok: false as const, message: deal.error };
  refreshDeal(deal.id);
  return { ok: true as const };
}

export async function sendDeskReplyAction(input: {
  id: string;
  text: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await sendDeskReply({
    id: String(input.id ?? "").trim(),
    text: String(input.text ?? ""),
    actor: user.name || user.email,
  });
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath("/admin/desk/negotiation");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function handNegotiationToAgentAction(input: { id: string; price: number }): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await handNegotiationToAgent({
    id: String(input.id ?? "").trim(),
    actor: user.name || user.email,
    price: Number(input.price),
  });
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath("/admin/desk/negotiation");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function endNegotiationAction(input: { id: string }): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await endNegotiation({
    id: String(input.id ?? "").trim(),
    actor: user.name || user.email,
  });
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath("/admin/desk/negotiation");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function saveFirmOfferDraftAction(input: {
  id: string;
  values: PiEditorValues;
  subject?: string;
  note?: string;
  body?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await saveFirmOfferDraft(String(input.id ?? "").trim(), input.values, user.name || user.email);
  if ("error" in deal) return { ok: false, message: deal.error };
  if (input.body?.trim()) {
    const letter = await saveFirmEmail({
      id: deal.id,
      subject: String(input.subject ?? deal.firmEmail?.subject ?? ""),
      note: String(input.note ?? ""),
      body: input.body,
      actor: user.name || user.email,
    });
    if ("error" in letter) return { ok: false, message: letter.error };
  }
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

function firmOfferFailure(error: unknown) {
  console.error("[firm-offer]", error);
  const message = error instanceof Error ? error.message.trim() : "";
  return message && message.length < 180 ? message : "The firm offer could not be sent. Wait a moment and try again.";
}

async function firmOfferMail(id: string, values: PiEditorValues, subject: string, note: string, body: string, actor: string) {
  try {
    const saved = await saveFirmOfferDraft(id, values, actor);
    if ("error" in saved) return saved;
    let withFiles = saved;
    try {
      withFiles = await preloadFirmOfferQuality(saved);
    } catch (error) {
      console.error("[firm-offer] quality files", error);
    }
    const stored = withFiles.firmOffer?.order;
    if (!stored) return { error: "No firm offer on this deal yet." };
    const order = body.trim() ? fillBlankOrderFromLetter(stored, body) : stored;
    if (order.form_grade !== stored.form_grade || order.inspection !== stored.inspection || order.load_port !== stored.load_port) {
      const kept = await saveFirmOfferOrder(id, order);
      if ("error" in kept) return kept;
    }
    const letterBody = body.trim() ? fillBlankOfferLines(ensureOfferLines(body, order), order) : "";
    const drafted = await saveFirmEmail({ id, subject, note, body: letterBody, actor });
    if (drafted && "error" in drafted) return drafted;
    const missing = firmOfferMissing(order, letterBody);
    if (missing.length) return { error: `These firm-offer fields have no value yet: ${missing.join(", ")}.` };
    const settings = await getDeskSettings();
    const letter = letterBody.trim() ? firmOfferEmailFromMarkdown(letterBody) : firmOfferEmailDocument({ order, note });
    const { selectedOffer } = await import("@/lib/desk-hitl/logic");
    const { supplierIdentityLeft } = await import("@/lib/trade-execution/certificate-template");
    const chosen = selectedOffer(withFiles);
    for (const file of withFiles.foPack?.attachments ?? []) {
      if (file.kind !== "coa" && file.kind !== "tds") continue;
      const blocked = supplierIdentityLeft((chosen?.qualityAnswers?.[file.kind]?.fields ?? []).map((field) => field?.value ?? "").join("\n"));
      if (blocked.length) return { error: `The Aquifert ${file.kind.toUpperCase()} still contains supplier identity (${blocked.join(", ")}). Clean it and save before sending.` };
    }
    const attachments = [];
    const sentCertificate = new Set<"coa" | "tds">();
    for (const file of withFiles.foPack?.attachments ?? []) {
      if (file.kind === "coa" || file.kind === "tds") {
        if (sentCertificate.has(file.kind)) continue;
        sentCertificate.add(file.kind);
        if (!chosen) return { error: "Choose the supplier before sending a certificate." };
        const designed = await readStudioBuyerCopy(withFiles, file.kind);
        const label = file.kind === "coa" ? "COA" : "TDS";
        if (!designed) return { error: `Send the Document Studio ${label} back to this trade before the firm offer.` };
        attachments.push({ filename: `aquifert-${label}.pdf`, content: Buffer.from(designed), contentType: "application/pdf" });
        continue;
      }
      const content = await readFoAttachmentFile(file);
      if (!content) return { error: `Could not read ${file.filename}. Upload it again.` };
      attachments.push({ filename: `${FO_ATTACHMENT_LABEL[file.kind]}-${file.displayName || file.filename}`, content, contentType: file.contentType });
    }
    return { saved, order, settings, text: letter.text, html: letter.html, subject: subject.trim(), attachments };
  } catch (error) {
    unstable_rethrow(error);
    return { error: firmOfferFailure(error) };
  }
}

export async function sendFirmOfferToBuyerAction(input: {
  id: string;
  values: PiEditorValues;
  subject: string;
  note: string;
  body?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const user = await requireAdmin();
    const id = String(input.id ?? "").trim();
    const actor = user.name || user.email;
    const packed = await firmOfferMail(id, input.values, String(input.subject ?? ""), String(input.note ?? ""), String(input.body ?? ""), actor);
    if ("error" in packed) return { ok: false, message: packed.error };
    const to = packed.order.buyer.email?.trim() || "";
    if (!to.includes("@")) return { ok: false, message: "Set a buyer email on the firm offer before sending." };
    const mailed = await sendEmail(
      {
        kind: "firm-offer-buyer",
        to,
        subject: packed.subject,
        text: packed.text,
        html: packed.html,
        attachments: packed.attachments,
      },
      packed.settings.delivery,
    );
    if (mailed.status === "failed") return { ok: false, message: mailed.error || "Email failed." };
    if (mailed.status === "held") return { ok: false, message: "Email is not connected (SMTP or Resend). The draft was saved but not sent." };
    try {
      const sent = await markFirmOfferSent(id, to, actor);
      if ("error" in sent) console.error("[firm-offer] sent, but the trade was not marked", sent.error);
      else await recordDealSend({ id, actor, channel: "email", to, subject: packed.subject, body: packed.text });
    } catch (error) {
      unstable_rethrow(error);
      console.error("[firm-offer] sent, but the trade record did not update", error);
    }
    revalidatePath("/admin/desk");
    revalidatePath(`/admin/desk/${id}`);
    return { ok: true };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, message: firmOfferFailure(error) };
  }
}

export async function sendFirmOfferDraftToMeAction(input: {
  id: string;
  values: PiEditorValues;
  subject: string;
  note: string;
  body?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const user = await requireAdmin();
    const id = String(input.id ?? "").trim();
    const actor = user.name || user.email;
    if (!user.email.includes("@")) return { ok: false, message: "Your admin account has no email address for the draft." };
    const packed = await firmOfferMail(id, input.values, String(input.subject ?? ""), String(input.note ?? ""), String(input.body ?? ""), actor);
    if ("error" in packed) return { ok: false, message: packed.error };
    const mailed = await sendEmail(
      {
        kind: "firm-offer-draft",
        to: user.email,
        subject: `Draft: ${packed.subject}`,
        text: packed.text,
        html: packed.html,
        attachments: packed.attachments,
      },
      packed.settings.delivery,
    );
    if (mailed.status !== "sent") return { ok: false, message: mailed.error || "The draft email was not sent. It is saved on the trade." };
    try {
      await recordDealSend({ id, actor, channel: "email-draft", to: user.email, subject: packed.subject, body: packed.text });
    } catch (error) {
      unstable_rethrow(error);
      console.error("[firm-offer] draft sent, but the trade record did not update", error);
    }
    revalidatePath(`/admin/desk/${id}`);
    return { ok: true };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, message: firmOfferFailure(error) };
  }
}

export async function sendMillFirmOfferAction(input: {
  id: string;
}): Promise<{ ok: true; millEmail: string; millEmailStatus: string } | { ok: false; message: string }> {
  await requireAdmin();
  const id = String(input.id ?? "").trim();
  const sent = await sendMillFirmOfferNow(id);
  if ("error" in sent) return { ok: false, message: sent.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${id}`);
  if (!sent.millEmail) return { ok: false, message: "No supplier email on file. Add it on the supplier record, then send again." };
  if (sent.millEmailStatus !== "sent") {
    return { ok: false, message: `Supplier email was ${sent.millEmailStatus}.` };
  }
  return { ok: true, millEmail: sent.millEmail, millEmailStatus: sent.millEmailStatus };
}

export async function uploadFoAttachmentAction(formData: FormData): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const kind = String(formData.get("kind") ?? "").trim();
  const file = formData.get("file");
  if (!id) return { ok: false, message: "Missing deal." };
  if (!(file instanceof File)) return { ok: false, message: "Choose a file." };
  const parsed = parseFoUpload(file, kind);
  if ("error" in parsed) return { ok: false, message: parsed.error };
  if (parsed.kind === "coa" || parsed.kind === "tds") {
    return setPackCertificateAction({ id, kind: parsed.kind, attached: true });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const deal = await addFoAttachment(
    id,
    {
      id: `foa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      kind: parsed.kind,
      filename: parsed.filename,
      contentType: parsed.contentType,
      uploadedAt: new Date().toISOString(),
    },
    bytes,
    user.name || user.email,
  );
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function addPackPhotoAction(input: { id: string; offerId: string; fileId: string }): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const id = String(input.id ?? "").trim();
  const offerId = String(input.offerId ?? "").trim();
  const fileId = String(input.fileId ?? "").trim();
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const offer = deal.offers.find((item) => item.id === offerId);
  const photo = offer?.documents?.photos?.find((item) => item.fileId === fileId);
  if (!photo?.fileId) return { ok: false, message: "That photo is not on this trade." };
  const attachmentId = `photo-${photo.fileId}`;
  if (deal.foPack?.attachments.some((file) => file.id === attachmentId)) return { ok: true };
  const bytes = await readLibraryFile({ id: photo.fileId, storedName: photo.filename });
  if (!bytes) return { ok: false, message: "That photo is missing from storage." };
  const contentType = photo.filename.toLowerCase().endsWith(".png") ? "image/png" : photo.filename.toLowerCase().endsWith(".webp") ? "image/webp" : photo.filename.toLowerCase().endsWith(".gif") ? "image/gif" : "image/jpeg";
  const saved = await addFoAttachment(id, { id: attachmentId, kind: "photo", filename: photo.filename, displayName: photo.displayName || photo.filename, contentType, uploadedAt: photo.receivedAt }, new Uint8Array(bytes), user.name || user.email);
  if ("error" in saved) return { ok: false, message: saved.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${id}`);
  return { ok: true };
}

export async function renameProductPhotoAction(input: { id: string; offerId: string; fileId?: string; href?: string; name: string }): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  const result = await renameProductPhoto(String(input.id ?? "").trim(), String(input.offerId ?? "").trim(), {
    fileId: String(input.fileId ?? "").trim(),
    href: String(input.href ?? "").trim(),
    name: String(input.name ?? ""),
  });
  if ("error" in result) return { ok: false, message: result.error || "The photo could not be renamed." };
  const id = String(input.id ?? "").trim();
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${id}`);
  return { ok: true };
}

export async function deleteProductPhotoAction(input: { id: string; offerId: string; fileId?: string; href?: string }): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  const result = await removeProductPhoto(String(input.id ?? "").trim(), String(input.offerId ?? "").trim(), {
    fileId: String(input.fileId ?? "").trim(),
    href: String(input.href ?? "").trim(),
  });
  if ("error" in result) return { ok: false, message: result.error || "The photo could not be removed." };
  const id = String(input.id ?? "").trim();
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${id}`);
  return { ok: true };
}

export async function setPackCertificateAction(input: { id: string; kind: "coa" | "tds"; attached: boolean }): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const id = String(input.id ?? "").trim();
  const kind = input.kind === "tds" ? "tds" : "coa";
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const { selectedOffer } = await import("@/lib/desk-hitl/logic");
  const { preloadAttachmentId } = await import("@/lib/desk-hitl/fo-preload");
  const { supplierIdentityLeft } = await import("@/lib/trade-execution/certificate-template");
  const offer = selectedOffer(deal);
  if (!offer) return { ok: false, message: "Choose the supplier before attaching a certificate." };
  const attachmentId = preloadAttachmentId(offer.id, kind);
  if (!input.attached) {
    if (!deal.foPack?.attachments.some((file) => file.id === attachmentId)) return { ok: true };
    const removed = await removeFoAttachment(id, attachmentId, user.name || user.email);
    if ("error" in removed) return { ok: false, message: removed.error };
    revalidatePath("/admin/desk");
    revalidatePath(`/admin/desk/${id}`);
    return { ok: true };
  }
  const copy = await readStudioBuyerCopy(deal, kind);
  if (!copy) return { ok: false, message: `Send the Document Studio ${kind === "coa" ? "COA" : "TDS"} back to this trade before packing it for the buyer.` };
  const fresh = (await getDeskDeal(id)) ?? deal;
  const answer = fresh.offers.find((item) => item.id === offer.id)?.qualityAnswers?.[kind];
  const blocked = supplierIdentityLeft((answer?.fields ?? []).map((field) => field.value).join("\n"));
  if (blocked.length) return { ok: false, message: `The Aquifert ${kind.toUpperCase()} still contains supplier identity (${blocked.join(", ")}). Clean it and save before attaching.` };
  const filename = `aquifert-${kind === "coa" ? "COA" : "TDS"}.pdf`;
  if (fresh.foPack?.attachments.some((file) => file.id === attachmentId)) {
    const { storeFoAttachmentFile } = await import("@/lib/desk-hitl/fo-pack");
    await storeFoAttachmentFile(attachmentId, filename, copy, "application/pdf");
    const titled = await retitleFoAttachment(id, attachmentId, filename, "application/pdf");
    if ("error" in titled) return { ok: false, message: titled.error };
    revalidatePath("/admin/desk");
    revalidatePath(`/admin/desk/${id}`);
    return { ok: true };
  }
  const saved = await addFoAttachment(id, { id: attachmentId, kind, filename, contentType: "application/pdf", uploadedAt: answer?.at || new Date().toISOString() }, copy, user.name || user.email);
  if ("error" in saved) return { ok: false, message: saved.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${id}`);
  return { ok: true };
}

export async function removeFoAttachmentAction(input: {
  id: string;
  attachmentId: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await removeFoAttachment(String(input.id ?? "").trim(), String(input.attachmentId ?? "").trim(), user.name || user.email);
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function confirmSupplierFoAction(input: {
  id: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await confirmSupplierFo(String(input.id ?? "").trim(), user.name || user.email);
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function rejectFirmOfferAction(input: {
  id: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await rejectFirmOffer(String(input.id ?? "").trim(), user.name || user.email);
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function returnNegotiationToFirmOfferAction(input: {
  id: string;
  price: number;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await returnNegotiationToFirmOffer({
    id: String(input.id ?? "").trim(),
    actor: user.name || user.email,
    price: Number(input.price),
  });
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function closeDealAction(input: {
  id: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await closeDeal(String(input.id ?? "").trim(), user.name || user.email);
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function closeAllOpenDealsAction(): Promise<
  { ok: true; closed: number } | { ok: false; message: string }
> {
  const user = await requireAdmin();
  const result = await closeAllOpenDeals(user.name || user.email);
  revalidatePath("/admin/desk");
  return { ok: true, closed: result.closed.length };
}

export async function savePiDraftAction(input: {
  id: string;
  values: PiEditorValues;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await savePiDraft(String(input.id ?? "").trim(), input.values, user.name || user.email);
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function sendPiToBuyerAction(input: {
  id: string;
  values: PiEditorValues;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const id = String(input.id ?? "").trim();
  const saved = await savePiDraft(id, input.values, user.name || user.email);
  if ("error" in saved) return { ok: false, message: saved.error };
  const order = saved.pi?.order;
  if (!order) return { ok: false, message: "No proforma on this deal yet." };
  const to = order.buyer.email?.trim() || "";
  if (!to.includes("@")) return { ok: false, message: "Set a buyer email on the proforma before sending." };

  const bytes = await buildFirmOrderPdf(order);
  const filename = firmOrderFilename(order);
  const settings = await getDeskSettings();
  const mailed = await sendEmail(
    {
      kind: "pi-buyer",
      to,
      subject: `Aquifert proforma invoice ${order.reference} — ${order.product}`,
      text: `Dear ${order.buyer.name || "Buyer"},\n\nPlease find attached our proforma invoice for ${order.quantity_mt} MT ${order.product}, specification ${shownSpecification(order.product, order.form_grade) || "to confirm"}, at USD ${order.unit_price_usd} / MT, ${order.incoterm}.\n\nBank details are on the invoice.\n\nKind regards,\nAquifert Limited`,
      html: `<p>Dear ${order.buyer.name || "Buyer"},</p><p>Please find attached our proforma invoice for ${order.quantity_mt} MT ${order.product}, specification ${shownSpecification(order.product, order.form_grade) || "to confirm"}, at USD ${order.unit_price_usd} / MT, ${order.incoterm}.</p><p>Bank details are on the invoice.</p><p>Kind regards,<br/>Aquifert Limited</p>`,
      attachments: [{ filename, content: bytes, contentType: "application/pdf" }],
    },
    settings.delivery,
  );
  if (mailed.status === "failed") return { ok: false, message: mailed.error || "Email failed." };
  if (mailed.status === "held") {
    return { ok: false, message: "Email is not connected (SMTP or Resend). The proforma was saved but not sent." };
  }
  const sent = await markPiSent(id, to, user.name || user.email);
  if ("error" in sent) return { ok: false, message: sent.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${id}`);
  return { ok: true };
}

export async function saveSalesContractDraftAction(input: {
  id: string;
  values: PiEditorValues;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await saveSalesContractDraft(String(input.id ?? "").trim(), input.values, user.name || user.email);
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

export async function sendSalesContractAndSupplierPackAction(input: {
  id: string;
  values: PiEditorValues;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const id = String(input.id ?? "").trim();
  const saved = await saveSalesContractDraft(id, input.values, user.name || user.email);
  if ("error" in saved) return { ok: false, message: saved.error };
  if (saved.pi?.status !== "sent") return { ok: false, message: "Email the proforma first." };
  const order = saved.salesContract?.order;
  if (!order) return { ok: false, message: "No sales contract on this deal yet." };
  const to = order.buyer.email?.trim() || "";
  if (!to.includes("@")) return { ok: false, message: "Set a buyer email on the sales contract before sending." };

  const bytes = await buildFirmOrderPdf(order);
  const filename = firmOrderFilename(order);
  const settings = await getDeskSettings();
  const mailed = await sendEmail(
    {
      kind: "sales-contract-buyer",
      to,
      subject: `Aquifert sales contract ${order.reference} — ${order.product}`,
      text: `Dear ${order.buyer.name || "Buyer"},\n\nPlease find attached our sales contract for ${order.quantity_mt} MT ${order.product}, specification ${shownSpecification(order.product, order.form_grade) || "to confirm"}, at USD ${order.unit_price_usd} / MT, ${order.incoterm}.\n\nKind regards,\nAquifert Limited`,
      html: `<p>Dear ${order.buyer.name || "Buyer"},</p><p>Please find attached our sales contract for ${order.quantity_mt} MT ${order.product}, specification ${shownSpecification(order.product, order.form_grade) || "to confirm"}, at USD ${order.unit_price_usd} / MT, ${order.incoterm}.</p><p>Kind regards,<br/>Aquifert Limited</p>`,
      attachments: [{ filename, content: bytes, contentType: "application/pdf" }],
    },
    settings.delivery,
  );
  if (mailed.status === "failed") return { ok: false, message: mailed.error || "Sales contract email failed." };
  if (mailed.status === "held") {
    return { ok: false, message: "Email is not connected (SMTP or Resend). Sales contract was not sent." };
  }
  const marked = await markSalesContractSent(id, to, user.name || user.email);
  if ("error" in marked) return { ok: false, message: marked.error };

  const pack = await issueSupplierPack({ id, actor: user.name || user.email });
  if ("error" in pack) {
    revalidatePath("/admin/desk");
    revalidatePath(`/admin/desk/${id}`);
    return { ok: false, message: `Sales contract emailed, but supplier pack failed: ${pack.error}` };
  }
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${id}`);
  return { ok: true };
}

export async function issueSupplierPackAction(input: {
  id: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await requireAdmin();
  const deal = await issueSupplierPack({
    id: String(input.id ?? "").trim(),
    actor: user.name || user.email,
  });
  if ("error" in deal) return { ok: false, message: deal.error };
  revalidatePath("/admin/desk");
  revalidatePath(`/admin/desk/${deal.id}`);
  return { ok: true };
}

const BUYER_PRICE_DOCS = new Set(["firm_offer", "proforma", "sales_contract", "commercial_invoice"]);
const SUPPLIER_COST_DOCS = new Set(["purchase_order", "purchase_contract", "documentary_instructions"]);
const CONVERTIBLE_DOCS = new Set(["coa", "tds", "proforma", "purchase_order", "commercial_invoice", "packing_list", "coo", "sgs", "bl", "sales_contract", "documentary_instructions"]);
const AQ_TEMPLATE_DOCS = new Set(["coa", "tds", "proforma", "purchase_order", "purchase_contract", "documentary_instructions", "commercial_invoice", "packing_list"]);

async function partyAddress(deal: DeskDeal, party: "buyer" | "supplier"): Promise<{ email: string; name: string } | { error: string }> {
  if (party === "buyer") {
    const email = deal.buyerEmail?.trim() || "";
    if (!email.includes("@")) return { error: "Add the buyer email on this trade first." };
    return { email, name: deal.buyerName || deal.buyerCompany || "Buyer" };
  }
  const { selectedOffer } = await import("@/lib/desk-hitl/logic");
  const offer = selectedOffer(deal);
  const email = offer?.supplierEmail?.trim() || "";
  if (!email.includes("@")) return { error: "Add the supplier email on the chosen quote first." };
  return { email, name: offer?.supplierName || "Supplier" };
}

function guardParty(docId: string, party: "buyer" | "supplier") {
  if (party === "supplier" && BUYER_PRICE_DOCS.has(docId)) return "That document shows the buyer price, so it stays with the buyer.";
  if (party === "buyer" && SUPPLIER_COST_DOCS.has(docId)) return "That document shows the supplier cost, so it stays with the supplier.";
  return "";
}

async function bytesForDocument(deal: DeskDeal, docId: string, party: "buyer" | "supplier"): Promise<{ filename: string; content: Buffer; contentType: string } | { error: string }> {
  const copy = deal.aquifertCopies?.find((item) => item.docId === docId);
  if (copy && (party === "buyer" || AQ_TEMPLATE_DOCS.has(docId))) {
    const bytes = await readLibraryFile({ id: copy.fileId, storedName: copy.filename });
    if (bytes) return { filename: copy.filename, content: bytes, contentType: copy.contentType };
  }
  if (party === "buyer" && CONVERTIBLE_DOCS.has(docId) && docId !== "coa" && docId !== "tds" && deal.manualFiles?.some((item) => item.docId === docId)) {
    return { error: "Convert this document to an Aquifert copy before sending it to the buyer." };
  }
  const manual = deal.manualFiles?.find((file) => file.docId === docId);
  if (manual && !(party === "buyer" && (docId === "coa" || docId === "tds"))) {
    const bytes = await readLibraryFile({ id: manual.fileId, storedName: manual.filename });
    if (!bytes) return { error: "That upload is missing. Upload it again." };
    return { filename: manual.filename, content: bytes, contentType: manual.contentType };
  }
  const packed = deal.foPack?.attachments.find((file) => file.id === docId);
  if (packed) {
    const bytes = await readFoAttachmentFile(packed);
    if (!bytes) return { error: "That file is missing. Upload it again." };
    return { filename: packed.filename, content: Buffer.from(bytes), contentType: packed.contentType };
  }
  const { selectedOffer } = await import("@/lib/desk-hitl/logic");
  const offer = selectedOffer(deal);
  if ((docId === "coa" || docId === "tds") && offer) {
    if (party === "buyer") {
      const copy = await ensureAquifertCertificate(deal, offer, docId);
      if (!copy) return { error: "The Aquifert copy is not ready. Save it, or upload a file." };
      return { filename: `aquifert-${docId === "coa" ? "COA" : "TDS"}.pdf`, content: Buffer.from(copy), contentType: "application/pdf" };
    }
    const doc = offer.documents?.[docId];
    const answer = offer.qualityAnswers?.[docId];
    const filename = doc?.filename || answer?.filename || `${docId}.pdf`;
    const bytes = await readLibraryFile({ id: doc?.fileId || intakeFileId(offer.id, docId), storedName: filename });
    if (!bytes) return { error: "Upload the document before sending it." };
    return { filename, content: bytes, contentType: answer?.contentType || "application/pdf" };
  }
  const photo = offer?.documents?.photos?.find((item) => item.fileId === docId || `photo-${item.filename}` === docId);
  if (photo?.fileId) {
    const bytes = await readLibraryFile({ id: photo.fileId, storedName: photo.filename });
    if (!bytes) return { error: "That photo is missing. Upload it again." };
    const lower = photo.filename.toLowerCase();
    const contentType = lower.endsWith(".png") ? "image/png" : lower.endsWith(".webp") ? "image/webp" : lower.endsWith(".gif") ? "image/gif" : "image/jpeg";
    return { filename: photo.filename, content: bytes, contentType };
  }
  const kind = docId === "proforma" || docId === "firm_offer" || docId === "sales_contract" || docId === "purchase_order" || docId === "purchase_contract" || docId === "documentary_instructions" ? docId : "";
  if (kind) {
    const order = kind === "proforma" ? (deal.pi?.order ?? buyerDocumentFromDeal(deal, "proforma")) : kind === "firm_offer" ? firmOfferDraftFromDeal(deal) : kind === "sales_contract" ? salesContractDraftFromDeal(deal) : supplierDocumentFromDeal(deal, kind);
    if (!order) return { error: "Upload the document before sending it." };
    const bytes = await buildFirmOrderPdf(order);
    return { filename: firmOrderFilename(order), content: Buffer.from(bytes), contentType: "application/pdf" };
  }
  return { error: "Upload the document before sending it." };
}

function noteMail(deal: DeskDeal, row: DeskDocMail, text: string): DeskDeal {
  return {
    ...deal,
    updatedAt: row.at,
    docMail: [{ ...row, id: row.id || `mail-${row.at}-${row.docId}` }, ...(deal.docMail ?? [])],
    messages: [...deal.messages, { id: `msg-${Date.now().toString(36)}`, at: row.at, from: "system", channel: "app", text }],
  };
}

export async function setBuyerDocumentVisibleAction(input: { id: string; docId: string; visible: boolean }): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  await requireAdmin();
  const id = String(input.id ?? "").trim();
  const docId = String(input.docId ?? "").trim().slice(0, 120);
  if (!docId) return { ok: false, message: "That document was not found." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const visible = input.visible === true;
  if (visible) {
    const block = buyerShareBlock(deal, docId);
    if (block) return { ok: false, message: block };
  }
  const at = new Date().toISOString();
  await putRecords(DESK_DEALS, [{ ...deal, updatedAt: at, buyerVisible: { ...(deal.buyerVisible ?? {}), [docId]: visible } }]);
  refreshDeal(id);
  revalidatePath("/hub/trade");
  revalidatePath("/hub/trade/documents");
  return { ok: true, message: visible ? "The buyer can open this on their documents." : "Hidden from the buyer's documents." };
}

export async function createTradeDocumentAction(input: { id: string; title: string; party: "buyer" | "supplier" }): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  const id = String(input.id ?? "").trim();
  const title = String(input.title ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const party = input.party === "supplier" ? "supplier" : "buyer";
  if (title.length < 2) return { ok: false, message: "Name the document." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const existing = deal.customDocuments ?? [];
  if (existing.some((doc) => doc.title.toLowerCase() === title.toLowerCase())) return { ok: false, message: "A document with that name is already on this trade." };
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "document";
  let docId = `custom-${slug}`;
  if (existing.some((doc) => doc.id === docId)) docId = `custom-${slug}-${Date.now().toString(36)}`;
  const createdAt = new Date().toISOString();
  await putRecords(DESK_DEALS, [{ ...deal, updatedAt: createdAt, customDocuments: [...existing, { id: docId, title, party, createdAt }] }]);
  refreshDeal(id);
  return { ok: true };
}

export async function uploadTradeDocumentAction(formData: FormData): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const docId = String(formData.get("docId") ?? "").trim().slice(0, 120);
  const file = formData.get("file");
  if (!id || !docId) return { ok: false, message: "That document was not found." };
  if (!(file instanceof File) || file.size <= 0) return { ok: false, message: "Choose a file." };
  if (file.size > 4 * 1024 * 1024) return { ok: false, message: "The file must be 4 MB or smaller." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const filename = file.name.replace(/[^\w.\- ()&]+/g, "_").slice(0, 80) || "document";
  const lower = filename.toLowerCase();
  const contentType = lower.endsWith(".pdf") ? "application/pdf" : lower.endsWith(".png") ? "image/png" : lower.endsWith(".webp") ? "image/webp" : lower.endsWith(".gif") ? "image/gif" : lower.endsWith(".jpg") || lower.endsWith(".jpeg") ? "image/jpeg" : "";
  if (!contentType) return { ok: false, message: "Upload a PDF or an image." };
  const { keepManualVersion } = await import("@/lib/trade-execution/sop-versions");
  const kept = await keepManualVersion(deal, docId);
  const fileId = `manual-${id}-${docId.replace(/[^\w.-]+/g, "_").slice(0, 80)}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  await putLibraryFile(fileId, filename, bytes, contentType);
  const uploaded: DeskManualFile = { docId, fileId, filename, contentType, uploadedAt: new Date().toISOString() };
  await putRecords(DESK_DEALS, [{ ...kept, updatedAt: uploaded.uploadedAt, manualFiles: [uploaded, ...(kept.manualFiles ?? []).filter((item) => item.docId !== docId)] }]);
  refreshDeal(id);
  return { ok: true };
}

const CONVERT_TITLE: Record<string, string> = {
  coa: "Certificate of analysis",
  tds: "Technical data sheet",
  coo: "Certificate of origin",
  sgs: "SGS inspection",
  bl: "Bill of lading",
  sales_contract: "Sales contract",
  proforma: "Proforma invoice",
  purchase_order: "Purchase order",
  commercial_invoice: "Commercial invoice",
  packing_list: "Packing list",
  documentary_instructions: "Documentary instructions",
};

async function uploadedPdf(deal: DeskDeal, docId: string): Promise<Uint8Array | { error: string } | null> {
  const manual = deal.manualFiles?.find((item) => item.docId === docId);
  if (!manual) return null;
  if (manual.contentType !== "application/pdf" && !manual.filename.toLowerCase().endsWith(".pdf")) {
    return { error: "Convert works on the PDF they uploaded." };
  }
  const raw = await readLibraryFile({ id: manual.fileId, storedName: manual.filename });
  if (!raw) return { error: "That upload is missing. Ask them to upload it again." };
  return new Uint8Array(raw);
}

async function certificateFromUpload(deal: DeskDeal, slot: "coa" | "tds", raw: Uint8Array, supplierName: string) {
  const { extractPdfText, buildStructuredCertificate } = await import("@/lib/trade-execution/certificate-pdf");
  const { cleanCertificateFields, commodityOnTrade, modelFromFields, parseSupplierDocument } = await import("@/lib/trade-execution/certificate-template");
  const text = await extractPdfText(raw);
  if (text.trim().length < 20) return null;
  const parsed = parseSupplierDocument(slot, text, { supplierName });
  const commodity = commodityOnTrade(parsed.fields.find((field) => field.label === "Commodity")?.value ?? "", deal.product || "");
  const fields = cleanCertificateFields(
    parsed.fields.map((field) => (field.label === "Commodity" ? { ...field, value: commodity } : field)),
    supplierName,
  );
  return buildStructuredCertificate(modelFromFields(slot, fields));
}

export async function convertTradeDocumentAction(input: { id: string; docId: string }): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  await requireAdmin();
  const id = String(input.id ?? "").trim();
  const docId = String(input.docId ?? "").trim();
  if (!CONVERTIBLE_DOCS.has(docId)) return { ok: false, message: "That document is not converted." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const { selectedOffer } = await import("@/lib/desk-hitl/logic");
  const offer = selectedOffer(deal);
  const collected = deal.manualFiles?.some((item) => item.docId === docId);
  let bytes: Uint8Array | null = null;
  if (docId === "coa" || docId === "tds") {
    const uploaded = await uploadedPdf(deal, docId);
    if (uploaded && "error" in uploaded) return { ok: false, message: uploaded.error };
    if (uploaded) {
      bytes = await certificateFromUpload(deal, docId, uploaded, offer?.supplierName || "");
      if (!bytes) return { ok: false, message: "Could not read enough text from that PDF to build the Aquifert template." };
    } else {
      if (!offer) return { ok: false, message: "Choose the supplier quote first." };
      bytes = await ensureAquifertCertificate(deal, offer, docId);
      if (!bytes) return { ok: false, message: "Request the file from the supplier and wait for the upload, then convert it." };
    }
  } else if (docId === "proforma" || docId === "commercial_invoice") {
    if (!collected) return { ok: false, message: "Request it from the supplier and wait for the upload, then convert it." };
    const order = deal.pi?.order ?? buyerDocumentFromDeal(deal, "proforma");
    if (!order) return { ok: false, message: "Need a buyer price on this trade before the Aquifert template." };
    const buyerOrder = { ...order, document: "proforma" as const, supplier: { name: "", attention: "", address: "", city: "", country: "", wechat_open_id: "" } };
    bytes = await buildFirmOrderPdf(buyerOrder, docId === "commercial_invoice" ? "COMMERCIAL INVOICE" : "PRO FORMA INVOICE");
  } else if (docId === "purchase_order") {
    if (!collected) return { ok: false, message: "Request it from the supplier and wait for the upload, then convert it." };
    const order = supplierDocumentFromDeal(deal, "purchase_order");
    if (!order) return { ok: false, message: "Choose the supplier quote first." };
    bytes = await buildFirmOrderPdf(order, "PURCHASE ORDER");
  } else if (docId === "packing_list") {
    const uploaded = await uploadedPdf(deal, docId);
    if (!uploaded) return { ok: false, message: "Request the packing list from the supplier and wait for the upload, then convert it." };
    if ("error" in uploaded) return { ok: false, message: uploaded.error };
    const { extractPdfText } = await import("@/lib/trade-execution/certificate-pdf");
    const { buildRebrandedPdf, rebrandSupplierText } = await import("@/lib/trade-execution/document-convert");
    const prices = [offer?.unitPrice, deal.buyerPrice].filter((value): value is number => typeof value === "number" && value > 0);
    let cargo = rebrandSupplierText(await extractPdfText(uploaded), { name: offer?.supplierName, email: offer?.supplierEmail });
    for (const price of prices) {
      const plain = price.toFixed(2);
      const grouped = price.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      cargo = cargo.split(plain).join("").split(grouped).join("");
    }
    const source = deal.pi?.order ?? deal.firmOffer?.order;
    const facts = [
      deal.product ? `Product: ${deal.product}` : "",
      deal.product ? `Specification: ${shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm"}` : "",
      deal.quantityMt ? `Quantity: ${deal.quantityMt} MT` : "",
      (deal.execution?.packing || source?.packing) ? `Packing: ${deal.execution?.packing || source?.packing}` : "",
      (deal.execution?.origin || source?.origin) ? `Origin: ${deal.execution?.origin || source?.origin}` : "",
      (deal.execution?.destinationPort || source?.discharge_port) ? `Destination: ${deal.execution?.destinationPort || source?.discharge_port}` : "",
      deal.execution?.shipmentWindow ? `Shipment: ${deal.execution.shipmentWindow}` : "",
      cargo.length >= 20 ? cargo : "",
    ].filter(Boolean).join("\n\n");
    if (facts.length < 20) return { ok: false, message: "Could not read enough text from that PDF to build the Aquifert template." };
    bytes = await buildRebrandedPdf({ title: "Packing list", reference: displayRfqCode(deal.requestId), text: facts });
  } else {
    const uploaded = await uploadedPdf(deal, docId);
    if (!uploaded) return { ok: false, message: "Upload the supplier PDF first." };
    if ("error" in uploaded) return { ok: false, message: uploaded.error };
    const { extractPdfText } = await import("@/lib/trade-execution/certificate-pdf");
    const { buildRebrandedPdf, rebrandSupplierText } = await import("@/lib/trade-execution/document-convert");
    const text = rebrandSupplierText(await extractPdfText(uploaded), { name: offer?.supplierName, email: offer?.supplierEmail });
    if (text.length < 20) return { ok: false, message: "Could not read enough text from that PDF to build an Aquifert copy." };
    bytes = await buildRebrandedPdf({ title: CONVERT_TITLE[docId] || "Document", reference: displayRfqCode(deal.requestId), text });
  }
  const filename = `aquifert-${docId.replace(/[^\w.-]+/g, "_")}.pdf`;
  const fileId = `aquifert-doc-${id}-${docId.replace(/[^\w.-]+/g, "_").slice(0, 40)}`;
  await putLibraryFile(fileId, filename, bytes, "application/pdf");
  const converted: DeskAquifertCopy = { docId, fileId, filename, contentType: "application/pdf", convertedAt: new Date().toISOString() };
  const fresh = (await getDeskDeal(id)) ?? deal;
  await putRecords(DESK_DEALS, [{ ...fresh, updatedAt: converted.convertedAt, aquifertCopies: [converted, ...(fresh.aquifertCopies ?? []).filter((item) => item.docId !== docId)] }]);
  refreshDeal(id);
  return { ok: true, message: "Aquifert copy ready. The supplier name, logo and contact details are off it." };
}

function editedLetter(input: { subject?: string; body?: string }, fallbackSubject: string, fallbackBody: string): { subject: string; text: string; html: string } | { error: string } {
  const subject = String(input.subject ?? fallbackSubject).trim().slice(0, 180);
  const text = String(input.body ?? fallbackBody).trim().slice(0, 4000);
  if (!subject || !text) return { error: "Write a subject and a message before sending." };
  const safe = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\n", "<br/>");
  return { subject, text, html: `<p style="font-family:'Segoe UI',sans-serif;font-size:11pt;">${safe}</p>` };
}

export async function requestTradeDocumentAction(input: { id: string; docId: string; title: string; party: "buyer" | "supplier"; subject?: string; body?: string }): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  await requireAdmin();
  const id = String(input.id ?? "").trim();
  const docId = String(input.docId ?? "").trim().slice(0, 120);
  const title = String(input.title ?? "").trim().slice(0, 80) || "document";
  const party = input.party === "supplier" ? "supplier" : "buyer";
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const who = await partyAddress(deal, party);
  if ("error" in who) return { ok: false, message: who.error };
  const reference = displayRfqCode(deal.requestId);
  const letter = editedLetter(input, `Please send ${title} · ${reference}`, `Please send the ${title} for ${deal.product || "this trade"}${deal.product ? `, specification ${shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm"}` : ""} (${reference}). Use the upload page in this email.`);
  if ("error" in letter) return { ok: false, message: letter.error };
  const linked = attachUploadLink(deal, { docId, title, party, email: who.email });
  const page = uploadMail(title, linked.url);
  const settings = await getDeskSettings();
  const mailed = await sendEmail({ kind: "desk-cadence", to: who.email, subject: letter.subject, text: `${letter.text}\n\n${page.text}`, html: `${letter.html}${page.html}` }, settings.delivery);
  if (mailed.status === "failed") return { ok: false, message: mailed.error || "The request could not be sent." };
  if (mailed.status === "held") return { ok: false, message: "Email is not connected. Nothing was sent." };
  const at = new Date().toISOString();
  await putRecords(DESK_DEALS, [noteMail(linked.deal, { docId, at, kind: "request", party, to: who.email, subject: letter.subject, body: letter.text }, `Requested ${title} from the ${party} (${who.email}).\n${letter.subject}\n${letter.text}\n${linked.url}`)]);
  refreshDeal(id);
  return { ok: true, message: `Requested ${title} from ${who.email}.` };
}

export async function sendTradeDocumentAction(input: { id: string; docId: string; title: string; party: "buyer" | "supplier"; subject?: string; body?: string }): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  await requireAdmin();
  const id = String(input.id ?? "").trim();
  const docId = String(input.docId ?? "").trim().slice(0, 120);
  const title = String(input.title ?? "").trim().slice(0, 80) || "document";
  const party = input.party === "supplier" ? "supplier" : "buyer";
  const blocked = guardParty(docId, party);
  if (blocked) return { ok: false, message: blocked };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false, message: "That trade was not found." };
  const who = await partyAddress(deal, party);
  if ("error" in who) return { ok: false, message: who.error };
  const file = await bytesForDocument(deal, docId, party);
  if ("error" in file) return { ok: false, message: file.error };
  const reference = displayRfqCode(deal.requestId);
  const letter = editedLetter(input, `${title} · ${reference}`, `Please find the ${title} for ${deal.product || "this trade"}${deal.product ? `, specification ${shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm"}` : ""} (${reference}).`);
  if ("error" in letter) return { ok: false, message: letter.error };
  const settings = await getDeskSettings();
  const mailed = await sendEmail({ kind: "desk-cadence", to: who.email, subject: letter.subject, text: letter.text, html: letter.html, attachments: [{ filename: file.filename, content: file.content, contentType: file.contentType }] }, settings.delivery);
  if (mailed.status === "failed") return { ok: false, message: mailed.error || "The document could not be sent." };
  if (mailed.status === "held") return { ok: false, message: "Email is not connected. Nothing was sent." };
  const at = new Date().toISOString();
  await putRecords(DESK_DEALS, [noteMail(deal, { docId, at, kind: "send", party, to: who.email, subject: letter.subject, body: letter.text }, `Sent ${title} to the ${party} (${who.email}).\n${letter.subject}\n${letter.text}`)]);
  refreshDeal(id);
  return { ok: true, message: `Sent ${title} to ${who.email}.` };
}

export async function openTradeNegotiationAction(rfqId: string): Promise<{ ok: true; href: string } | { ok: false; message: string }> {
  await requireAdmin();
  const { considerRfqForDesk } = await import("@/lib/trade/desk-closer");
  const result = await considerRfqForDesk(String(rfqId ?? "").trim());
  if (!result.ok || !("dealId" in result) || !result.dealId) {
    return { ok: false, message: "Need at least one supplier price before this enquiry can open Trade Negotiation." };
  }
  revalidatePath("/admin/desk");
  revalidatePath("/admin/desk/inquiries");
  revalidatePath(`/admin/desk/inquiries/ai/${rfqId}`);
  return { ok: true, href: `/admin/desk/${result.dealId}` };
}
