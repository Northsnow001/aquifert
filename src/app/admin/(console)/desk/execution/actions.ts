"use server";

import { revalidatePath } from "next/cache";
import { isAdminUser } from "@/lib/admin-access";
import { putLibraryFile, readLibraryFile } from "@/lib/data/files";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { buyerDocumentFromDeal, firmOfferDraftFromDeal, salesContractDraftFromDeal, supplierDocumentFromDeal } from "@/lib/firm-order/from-deal";
import { buildFirmOrderPdf, firmOrderFilename } from "@/lib/firm-order/pdf";
import { sendEmail, type MailAttachment } from "@/lib/mailer";
import { getSession } from "@/lib/session";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { buildCertificatePdf, type CertificateExtract } from "@/lib/trade-execution/certificate-pdf";
import { documentCatalogue, lockFor, type CatalogDoc } from "@/lib/trade-execution/documents";
import { buildTradeSummaryPdf } from "@/lib/trade-execution/summary-pdf";
import { acceptIntoExecution, certificatesFor, executionIds, inExecution, moveTracker, recordExecutionAudit, recordSend, saveCertificate, saveSummary, setDocumentVisible, stepsFor } from "@/lib/trade-execution/service";
import { cancelFinalRequest, emailSupplierRequest } from "@/lib/desk-hitl/supplier-intake-store";
import { putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import { normaliseRules, sendGuards, type RedactionRule } from "@/lib/trade-execution/rules";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { effectiveStep } from "@/lib/trade-execution/tracker";

async function admin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return null;
  return user;
}

function refresh(id: string) {
  revalidatePath("/admin/desk");
  revalidatePath("/admin/desk/execution");
  revalidatePath(`/admin/desk/${id}`);
  revalidatePath(`/admin/desk/execution/${id}`);
  revalidatePath("/hub/trade");
}

export async function acceptExecutionAction(id: string) {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  const result = await acceptIntoExecution(deal, user.email);
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(id);
  return { ok: true as const, message: "The trade is in Trade execution at step 1." };
}

export async function moveTrackerAction(id: string, target: number) {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  const result = await moveTracker(deal, target, user.email);
  if ("error" in result) return { ok: false as const, message: result.error };
  const bytes = await buildTradeSummaryPdf(deal, result.step, result.step === 10 ? "final" : "interim");
  const path = `summary-${deal.id}-${Date.now()}.pdf`;
  await putLibraryFile(`summary-${deal.id}`, path, bytes, "application/pdf").catch(() => undefined);
  await saveSummary(deal.id, result.step === 10 ? "final" : "interim", path);
  refresh(id);
  return { ok: true as const, message: "The tracker was updated. The buyer has been emailed." };
}

export async function setVisibilityAction(id: string, docId: string, visible: boolean) {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  const steps = await stepsFor(id);
  const certs = await certificatesFor(id);
  const approved = new Set(certs.filter((row) => row.state === "approved").map((row) => row.cert_type));
  const doc = documentCatalogue(deal, approved).find((row) => row.id === docId);
  if (!doc) return { ok: false as const, message: "That document was not found." };
  const lock = lockFor(doc, effectiveStep(steps, inExecution(deal, await executionIds())));
  const result = await setDocumentVisible(id, docId, visible, user.email, lock);
  if ("error" in result) return { ok: false as const, message: result.error };
  refresh(id);
  return { ok: true as const, message: visible ? "The buyer can now open that document." : "Hidden from the buyer." };
}

export async function sendDocumentsAction(input: { id: string; recipient: "buyer" | "supplier"; to: string; subject: string; body: string; documentIds: string[]; mode: "send_now" | "schedule" | "send_to_me_first"; scheduledAt?: string; key: string; copyTo?: string }) {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  const deal = await getDeskDeal(input.id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  const offer = selectedOffer(deal);
  const certs = await certificatesFor(input.id);
  const approved = new Set(certs.filter((row) => row.state === "approved").map((row) => row.cert_type));
  const docs = documentCatalogue(deal, approved).filter((row) => input.documentIds.includes(row.id));
  if (!docs.length) return { ok: false as const, message: "Choose a document first." };
  const unsafe = docs.filter((row) => (input.recipient === "buyer" ? !row.buyerSafe : !row.supplierSafe));
  if (unsafe.length) return { ok: false as const, message: `${unsafe[0].name} cannot go to the ${input.recipient}.` };
  const guards = sendGuards({
    recipient: input.recipient,
    texts: [input.subject, input.body, displayRfqCode(deal.requestId)],
    supplierName: offer?.supplierName || "",
    supplierCost: offer?.unitPrice ?? null,
    buyerPrice: deal.buyerPrice,
    certificatesAreCopies: docs.filter((row) => row.certificate).every((row) => row.buyerCopy === "ready"),
  });
  const failed = guards.find((row) => !row.passed);
  if (failed) return { ok: false as const, message: failed.message };
  const to = input.mode === "send_to_me_first" ? user.email : input.to.trim();
  if (!to.includes("@")) return { ok: false as const, message: "Enter an email address." };
  const packed = input.mode === "schedule" ? [] : await packAttachments(deal, docs, input.recipient, certs);
  if (!Array.isArray(packed)) return packed;
  if (input.mode !== "schedule") {
    const settings = await getDeskSettings();
    const safe = input.body.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll("\n", "<br/>");
    const mailed = await sendEmail({ kind: "desk-cadence", to, subject: input.subject, text: input.body, html: `<p>${safe}</p>`, attachments: packed }, settings.delivery);
    if (input.copyTo?.includes("@") && input.copyTo.trim().toLowerCase() !== to.toLowerCase()) {
      await sendEmail({ kind: "desk-cadence", to: input.copyTo.trim(), subject: `Copy: ${input.subject}`, text: input.body, html: `<p>${safe}</p>`, attachments: packed }, settings.delivery);
    }
    if (mailed.status === "failed") return { ok: false as const, message: mailed.error || "The email was not sent." };
    if (mailed.status === "held") return { ok: false as const, message: "Email is not connected. Nothing was sent." };
  }
  const recorded = await recordSend({ dealId: deal.id, recipient: input.recipient, to, subject: input.subject, body: input.body, documentIds: docs.map((row) => row.id), mode: input.mode, scheduledAt: input.scheduledAt ?? null, idempotencyKey: input.key, actor: user.email });
  if ("error" in recorded) return { ok: false as const, message: recorded.error };
  if (input.recipient === "buyer" && input.mode !== "schedule") {
    const visible = { ...(deal.buyerVisible ?? {}) };
    for (const doc of docs) {
      if (doc.id === "final_coa" || doc.id === "final_tds") visible[doc.id] = true;
    }
    if (visible.final_coa || visible.final_tds) {
      await putRecords(DESK_DEALS, [{ ...deal, updatedAt: new Date().toISOString(), buyerVisible: visible }]);
    }
  }
  refresh(deal.id);
  return { ok: true as const, message: input.mode === "schedule" ? "Scheduled." : "Sent." };
}

export async function saveCertificateAction(input: { id: string; type: "COA" | "COO" | "TDS" | "FINAL_COA" | "FINAL_TDS"; state: string; rulesJson: string }) {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  let rules: Parameters<typeof saveCertificate>[0]["rules"];
  try {
    rules = JSON.parse(input.rulesJson);
  } catch {
    return { ok: false as const, message: "Those certificate rules could not be read." };
  }
  const existing = (await certificatesFor(input.id)).find((row) => row.cert_type === input.type);
  const saved = await saveCertificate({ deal_id: input.id, cert_type: input.type, state: input.state, original_path: existing?.original_path ?? null, extracted: existing?.extracted ?? null, rules, copy_path: existing?.copy_path ?? null, approved_by: input.state === "approved" ? user.email : null, approved_at: input.state === "approved" ? new Date().toISOString() : null });
  if ("error" in saved) return { ok: false as const, message: saved.error };
  refresh(input.id);
  return { ok: true as const, message: input.state === "approved" ? "Approved for the buyer." : "Saved." };
}

const CERT_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

export async function uploadCertificateAction(formData: FormData) {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  const id = String(formData.get("id") || "");
  const type = String(formData.get("type") || "");
  if (type !== "COA" && type !== "COO" && type !== "TDS" && type !== "FINAL_COA" && type !== "FINAL_TDS") return { ok: false as const, message: "Choose COA, COO, TDS, Final COA or Final TDS." };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false as const, message: "Choose a PDF or an image." };
  if (file.size > 10 * 1024 * 1024) return { ok: false as const, message: "That file is over 10 MB." };
  if (!CERT_TYPES.includes(file.type)) return { ok: false as const, message: "Use a PDF, JPG, PNG or WebP." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  const extracted: CertificateExtract = {
    product: String(formData.get("product") || deal.product || "").slice(0, 160),
    origin: String(formData.get("origin") || "").slice(0, 160),
    lab: String(formData.get("lab") || "").slice(0, 160),
    results: String(formData.get("results") || "").slice(0, 2000),
  };
  let rules: RedactionRule[];
  try {
    rules = normaliseRules(JSON.parse(String(formData.get("rules") || "[]")));
  } catch {
    rules = normaliseRules([]);
  }
  const originalName = file.name.replace(/[^\w.-]+/g, "-").slice(0, 80) || `${type}.pdf`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  await putLibraryFile(`cert-original-${id}-${type}`, originalName, bytes, file.type);
  const copy = await buildCertificatePdf({ type: type === "FINAL_COA" ? "COA" : type === "FINAL_TDS" ? "TDS" : type, reference: deal.requestId, rules, extracted });
  await putLibraryFile(`cert-copy-${id}-${type}`, `aquifert-${type}.pdf`, copy, "application/pdf");
  const saved = await saveCertificate({ deal_id: id, cert_type: type, state: "ready_to_review", original_path: originalName, extracted, rules, copy_path: `aquifert-${type}.pdf`, approved_by: null, approved_at: null });
  if ("error" in saved) return { ok: false as const, message: saved.error };
  refresh(id);
  return { ok: true as const, message: "Uploaded. Review the Aquifert copy, then approve it for the buyer." };
}

export async function requestCertificateAction(id: string, type: "COA" | "COO" | "TDS") {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  const offer = selectedOffer(deal);
  if (!offer?.supplierEmail) return { ok: false as const, message: "The chosen supplier has no email address." };
  const settings = await getDeskSettings();
  const subject = `${displayRfqCode(deal.requestId)} | Please send the ${type}`;
  const text = `Please send the ${type} for ${deal.product}, specification ${shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm"}. We will prepare an Aquifert copy before the buyer sees it.`;
  const mailed = await sendEmail({ kind: "desk-cadence", to: offer.supplierEmail, subject, text, html: `<p>${text}</p>` }, settings.delivery);
  if (mailed.status === "failed") return { ok: false as const, message: mailed.error || "The email was not sent." };
  if (mailed.status === "held") return { ok: false as const, message: "Email is not connected. Nothing was sent." };
  const existing = (await certificatesFor(id)).find((row) => row.cert_type === type);
  const saved = await saveCertificate({ deal_id: id, cert_type: type, state: "requested", original_path: existing?.original_path ?? null, extracted: existing?.extracted ?? null, rules: existing?.rules ?? normaliseRules([]), copy_path: existing?.copy_path ?? null, approved_by: null, approved_at: null });
  if ("error" in saved) return { ok: false as const, message: saved.error };
  refresh(id);
  return { ok: true as const, message: `Asked ${offer.supplierName} for the ${type}.` };
}

export async function requestFinalCertificatesAction(id: string, again = false) {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  const offer = selectedOffer(deal);
  if (!offer) return { ok: false as const, message: "Choose the supplier on this trade first." };
  const sent = await emailSupplierRequest({ id, offerId: offer.id, kind: "final_quality", again, actor: user.email });
  if ("error" in sent) return { ok: false as const, message: sent.error };
  await recordExecutionAudit({
    deal_id: id,
    stage: "trade_execution",
    area: "Documents",
    channel: "Email",
    actor: user.email,
    what: again ? "Final TDS and Final COA request sent again" : "Final TDS and Final COA requested",
    detail: offer.supplierName,
  });
  refresh(id);
  return { ok: true as const, message: again ? `Sent the same Final TDS and Final COA link again to ${offer.supplierName}.` : `Asked ${offer.supplierName} for the Final TDS and Final COA.` };
}

export async function cancelFinalCertificatesAction(id: string) {
  const user = await admin();
  if (!user) return { ok: false as const, message: "Sign in as an admin." };
  const deal = await getDeskDeal(id);
  if (!deal) return { ok: false as const, message: "That trade was not found." };
  const offer = selectedOffer(deal);
  if (!offer) return { ok: false as const, message: "Choose the supplier on this trade first." };
  const cancelled = await cancelFinalRequest({ id, offerId: offer.id, actor: user.email });
  if ("error" in cancelled) return { ok: false as const, message: cancelled.error };
  await recordExecutionAudit({
    deal_id: id,
    stage: "trade_execution",
    area: "Documents",
    channel: "Desk",
    actor: user.email,
    what: "Final TDS and Final COA request cancelled",
    detail: offer.supplierName,
  });
  refresh(id);
  return { ok: true as const, message: "The Final TDS and Final COA link no longer opens." };
}

async function packAttachments(deal: NonNullable<Awaited<ReturnType<typeof getDeskDeal>>>, docs: CatalogDoc[], recipient: "buyer" | "supplier", certs: Awaited<ReturnType<typeof certificatesFor>>): Promise<MailAttachment[] | { ok: false; message: string }> {
  const files: MailAttachment[] = [];
  for (const doc of docs) {
    if (recipient === "buyer" && !doc.buyerSafe) return { ok: false, message: `${doc.name} cannot go to the buyer.` };
    if (recipient === "supplier" && !doc.supplierSafe) return { ok: false, message: `${doc.name} cannot go to the supplier.` };
    const file = await oneAttachment(deal, doc, recipient, certs);
    if (!file) return { ok: false, message: `${doc.name} is not ready to attach.` };
    files.push(file);
  }
  return files;
}

async function oneAttachment(deal: NonNullable<Awaited<ReturnType<typeof getDeskDeal>>>, doc: CatalogDoc, recipient: "buyer" | "supplier", certs: Awaited<ReturnType<typeof certificatesFor>>): Promise<MailAttachment | null> {
  if (recipient === "supplier") {
    if (doc.id !== "purchase_order" && doc.id !== "documentary_instructions") return null;
    const copy = deal.aquifertCopies?.find((item) => item.docId === doc.id);
    if (copy) {
      const bytes = await readLibraryFile({ id: copy.fileId, storedName: copy.filename });
      if (bytes) return { filename: copy.filename, content: bytes, contentType: copy.contentType || "application/pdf" };
    }
    const order = supplierDocumentFromDeal(deal, doc.id);
    if (!order) return null;
    return { filename: firmOrderFilename(order), content: await buildFirmOrderPdf(order), contentType: "application/pdf" };
  }
  if (doc.certificate) {
    const row = certs.find((item) => item.cert_type === doc.certificate && item.state === "approved" && item.copy_path);
    if (!row?.copy_path) return null;
    const bytes = await readLibraryFile({ id: `cert-copy-${deal.id}-${doc.certificate}`, storedName: row.copy_path });
    return bytes ? { filename: row.copy_path, content: bytes, contentType: "application/pdf" } : null;
  }
  if (doc.id === "trade_summary") {
    const step = effectiveStep(await stepsFor(deal.id), true);
    return { filename: `${displayRfqCode(deal.requestId)}-summary.pdf`, content: await buildTradeSummaryPdf(deal, step, step === 10 ? "final" : "interim"), contentType: "application/pdf" };
  }
  const order = doc.id === "firm_offer" ? firmOfferDraftFromDeal(deal) : doc.id === "proforma_invoice" ? (deal.pi?.order ?? buyerDocumentFromDeal(deal, "proforma")) : doc.id === "sales_contract" ? salesContractDraftFromDeal(deal) : null;
  if (!order) return null;
  return { filename: firmOrderFilename(order), content: await buildFirmOrderPdf(order), contentType: "application/pdf" };
}
