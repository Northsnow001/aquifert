"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { ingestEnquiry } from "@/lib/email-enquiries/draft-reply";
import { checkEnquiryMailbox, enquiryMailboxAddress } from "@/lib/email-enquiries/mailbox";
import { handThreadToTrade } from "@/lib/email-enquiries/handover";
import { sendEnquiryRfq } from "@/lib/email-enquiries/send-rfq";
import type { EnquiryRfqFields } from "@/lib/email-enquiries/rfq-fields";
import { correctField, decideDraft, markDelivery, queueOutbound, retryQueued, sendingAllowed, setHandling, setKillSwitch, setStage, type HandlingMode } from "@/lib/email-enquiries/logic";
import { changeEmailBook, readEmailBook } from "@/lib/email-enquiries/store";
import { sendEmail } from "@/lib/mailer";
import { getSession } from "@/lib/session";

async function actor() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user.email || "admin";
}

function refresh(threadId: string) {
  revalidatePath("/admin/desk/email");
  revalidatePath(`/admin/desk/email/${threadId}`);
}

async function deliver(threadId: string, messageId: string, subject: string, text: string, inReplyTo: string, references: string, authorship: "ai" | "human") {
  const current = await readEmailBook();
  if (!sendingAllowed(current, authorship)) {
    const reason = current.stage === "shadow" ? "Shadow mode is on. Nothing was sent." : "AI replies are paused. Nothing was sent.";
    await changeEmailBook((book) => ({ book, result: markDelivery(book, { messageId, status: "held", reason, at: new Date().toISOString() }) }));
    return;
  }
  const to = current.threads.find((item) => item.id === threadId)?.buyerEmail ?? "";
  const settings = await getDeskSettings();
  const mailed = to
    ? await sendEmail(
        { kind: "buyer-enquiry", to, subject, text, html: text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>"), inReplyTo, references, replyTo: enquiryMailboxAddress() },
        settings.delivery,
      )
    : null;
  await changeEmailBook((book) => ({
    book,
    result: markDelivery(book, {
      messageId,
      status: mailed?.status === "sent" ? "sent" : "failed",
      providerMessageId: mailed && "providerId" in mailed ? mailed.providerId : "",
      reason: mailed?.error || (to ? "" : "The thread has no buyer address."),
      at: new Date().toISOString(),
    }),
  }));
}

export async function replyOnThread(formData: FormData) {
  const who = await actor();
  const threadId = String(formData.get("threadId") ?? "");
  const text = String(formData.get("text") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  if (!text) return;
  const queued = await changeEmailBook((book) => ({
    book,
    result: queueOutbound(book, {
      threadId,
      actor: who,
      authorship: "human",
      subject,
      text,
      idempotencyKey: `human-${threadId}-${Date.now()}`,
      at: new Date().toISOString(),
    }),
  }));
  if (queued.ok && !queued.duplicate) await deliver(threadId, queued.messageId, subject, text, queued.inReplyTo, queued.references, "human");
  refresh(threadId);
}

export async function approveDraft(formData: FormData) {
  const who = await actor();
  const threadId = String(formData.get("threadId") ?? "");
  const draftId = String(formData.get("draftId") ?? "");
  const text = String(formData.get("text") ?? "").trim();
  const decided = await changeEmailBook((book) => ({
    book,
    result: decideDraft(book, { draftId, decision: "approve", text, actor: who, at: new Date().toISOString() }),
  }));
  if (!decided.ok) return;
  const draft = (await readEmailBook()).drafts.find((item) => item.id === draftId) ?? null;
  if (!draft) return;
  const queued = await changeEmailBook((book) => ({
    book,
    result: queueOutbound(book, {
      threadId,
      actor: who,
      authorship: "ai",
      subject: draft.subject,
      text: draft.text,
      draftId,
      idempotencyKey: `draft-${draftId}`,
      at: new Date().toISOString(),
    }),
  }));
  if (queued.ok && !queued.duplicate) await deliver(threadId, queued.messageId, draft.subject, draft.text, queued.inReplyTo, queued.references, "ai");
  refresh(threadId);
}

export async function rejectDraft(formData: FormData) {
  const who = await actor();
  const threadId = String(formData.get("threadId") ?? "");
  const draftId = String(formData.get("draftId") ?? "");
  await changeEmailBook((book) => ({
    book,
    result: decideDraft(book, { draftId, decision: "reject", actor: who, reason: String(formData.get("reason") ?? ""), at: new Date().toISOString() }),
  }));
  refresh(threadId);
}

export async function setEmailKill(formData: FormData) {
  const who = await actor();
  await changeEmailBook((book) => ({ book, result: setKillSwitch(book, formData.get("on") === "1", who, new Date().toISOString()) }));
  revalidatePath("/admin/desk/email");
}

export async function checkEnquiryMailboxAction() {
  await actor();
  await checkEnquiryMailbox();
  revalidatePath("/admin/desk/email");
}

export async function setEmailStage(formData: FormData) {
  const who = await actor();
  const stage = formData.get("stage") === "approval" ? "approval" : "shadow";
  await changeEmailBook((book) => ({ book, result: setStage(book, stage, who, new Date().toISOString()) }));
  revalidatePath("/admin/desk/email");
}

export async function recordTestEnquiry(formData: FormData) {
  await actor();
  const from = String(formData.get("from") ?? "").trim();
  const fromName = String(formData.get("fromName") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim() || "Enquiry";
  const text = String(formData.get("text") ?? "").trim();
  if (!from.includes("@") || !text) return;
  const stamp = Date.now().toString(36);
  const result = await changeEmailBook((book) => ({
    book,
    result: ingestEnquiry(book, {
      idempotencyKey: `desk-test-${stamp}`,
      providerMessageId: `<desk-test-${stamp}@aquifert>`,
      inReplyTo: "",
      references: "",
      from,
      fromName,
      company: "",
      to: enquiryMailboxAddress(),
      cc: "",
      subject,
      text,
      html: "",
      receivedAt: new Date().toISOString(),
    }),
  }));
  revalidatePath("/admin/desk/email");
  if (result.outcome !== "rejected") redirect(`/admin/desk/email/${result.threadId}`);
}

export async function setThreadHandling(formData: FormData) {
  const who = await actor();
  const threadId = String(formData.get("threadId") ?? "");
  const mode = String(formData.get("mode") ?? "");
  if (mode !== "ai" && mode !== "human" && mode !== "paused") return;
  await changeEmailBook((book) => ({ book, result: setHandling(book, threadId, mode as HandlingMode, who, new Date().toISOString()) }));
  refresh(threadId);
}

export async function correctThreadField(formData: FormData) {
  const who = await actor();
  const threadId = String(formData.get("threadId") ?? "");
  await changeEmailBook((book) => ({
    book,
    result: correctField(book, threadId, String(formData.get("name") ?? ""), String(formData.get("value") ?? ""), who, new Date().toISOString()),
  }));
  refresh(threadId);
}

export async function handThreadOver(formData: FormData) {
  const who = await actor();
  const threadId = String(formData.get("threadId") ?? "");
  const found = (await readEmailBook()).threads.find((item) => item.id === threadId) ?? null;
  if (!found) return;
  const book = await readEmailBook();
  const handed = await handThreadToTrade(found, book.messages);
  await changeEmailBook((current) => {
    const row = current.threads.find((item) => item.id === threadId);
    if (row) {
      row.status = handed.ok ? "handed_over" : "needs_review";
      row.rfqNote = handed.ok ? handed.note : handed.reason;
      if (handed.ok) row.enquiryRef = handed.requestId;
    }
    current.audits.push({ id: `aud-${current.audits.length + 1}`, at: new Date().toISOString(), actor: who, action: handed.ok ? "thread.handed" : "thread.held", entity: threadId, before: "", after: handed.ok ? handed.requestId : handed.reason });
    return { book: current, result: null };
  });
  refresh(threadId);
}

const RFQ_FIELD_NAMES = ["product", "specification", "quantity", "packing", "dischargePort", "destination", "incoterm", "shipment"] as const;

/** Saves the reviewed fields, then creates the RFQ and asks suppliers. */
export async function approveEnquiryRfq(input: { threadId: string; fields: EnquiryRfqFields }) {
  const who = await actor();
  const threadId = String(input.threadId ?? "");
  await changeEmailBook((book) => {
    for (const name of RFQ_FIELD_NAMES) {
      correctField(book, threadId, name, String(input.fields?.[name] ?? ""), who, new Date().toISOString());
    }
    return { book, result: null };
  });
  const data = new FormData();
  data.set("threadId", threadId);
  return sendThreadRfq(data);
}

export async function sendThreadRfq(formData: FormData) {
  const who = await actor();
  const threadId = String(formData.get("threadId") ?? "");
  const book = await readEmailBook();
  const found = book.threads.find((item) => item.id === threadId) ?? null;
  if (!found) return { ok: false as const, note: "That enquiry was not found.", requestId: "" };
  const sent = await sendEnquiryRfq(found, book.messages).catch((error) => ({
    ok: false as const,
    note: error instanceof Error ? error.message : "The RFQ could not be sent.",
    requestId: found.enquiryRef,
  }));
  await changeEmailBook((current) => {
    const row = current.threads.find((item) => item.id === threadId);
    if (row) {
      row.rfqNote = sent.note;
      if (sent.requestId && /rfq#?\s*\d+/i.test(sent.requestId)) row.enquiryRef = sent.requestId;
      if (sent.ok) row.status = "handed_over";
    }
    if (sent.ok && "buyerMail" in sent && sent.buyerMail?.text) {
      current.messages.push({
        id: `msg-${current.messages.length + 1}`,
        threadId,
        direction: "out",
        authorship: "system",
        actor: who,
        from: enquiryMailboxAddress(),
        to: found.buyerEmail,
        cc: "",
        subject: sent.buyerMail.subject,
        text: sent.buyerMail.text,
        html: "",
        providerMessageId: "",
        inReplyTo: "",
        references: "",
        at: new Date().toISOString(),
        delivery: sent.buyerMail.sent ? "sent" : "failed",
        failure: sent.buyerMail.sent ? "" : "The buyer summary email was not sent.",
        idempotencyKey: `rfq-summary-${threadId}-${sent.requestId}`,
        attachments: [],
      });
    }
    current.audits.push({ id: `aud-${current.audits.length + 1}`, at: new Date().toISOString(), actor: who, action: sent.ok ? "rfq.sent" : "rfq.held", entity: threadId, before: "", after: sent.note });
    return { book: current, result: null };
  });
  refresh(threadId);
  revalidatePath("/admin/desk/inquiries");
  revalidatePath("/admin/desk");
  return { ok: sent.ok, note: sent.note, requestId: sent.requestId };
}

export async function retryThreadSend(formData: FormData) {
  await actor();
  const threadId = String(formData.get("threadId") ?? "");
  const messageId = String(formData.get("messageId") ?? "");
  const message = await changeEmailBook((book) => {
    retryQueued(book, messageId);
    return { book, result: book.messages.find((item) => item.id === messageId) ?? null };
  });
  if (message && message.delivery === "queued") await deliver(threadId, message.id, message.subject, message.text, message.inReplyTo, message.references, message.authorship === "human" ? "human" : "ai");
  refresh(threadId);
}
