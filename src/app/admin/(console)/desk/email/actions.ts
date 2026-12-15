"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { handThreadToTrade } from "@/lib/email-enquiries/handover";
import { correctField, decideDraft, markDelivery, queueOutbound, retryQueued, setHandling, setKillSwitch, type HandlingMode } from "@/lib/email-enquiries/logic";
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

async function deliver(threadId: string, messageId: string, subject: string, text: string, inReplyTo: string, references: string) {
  const current = await readEmailBook();
  const to = current.threads.find((item) => item.id === threadId)?.buyerEmail ?? "";
  const settings = await getDeskSettings();
  const mailed = to
    ? await sendEmail(
        { kind: "buyer-enquiry", to, subject, text, html: text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>"), inReplyTo, references },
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
  if (queued.ok && !queued.duplicate) await deliver(threadId, queued.messageId, subject, text, queued.inReplyTo, queued.references);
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
  if (queued.ok && !queued.duplicate) await deliver(threadId, queued.messageId, draft.subject, draft.text, queued.inReplyTo, queued.references);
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
  const handed = await handThreadToTrade(found);
  await changeEmailBook((book) => {
    const row = book.threads.find((item) => item.id === threadId);
    if (row) {
      row.status = handed.ok ? "handed_over" : "needs_review";
      if (handed.ok) row.enquiryRef = handed.requestId;
    }
    book.audits.push({ id: `aud-${book.audits.length + 1}`, at: new Date().toISOString(), actor: who, action: handed.ok ? "thread.handed" : "thread.held", entity: threadId, before: "", after: handed.ok ? handed.requestId : handed.reason });
    return { book, result: null };
  });
  refresh(threadId);
}

export async function retryThreadSend(formData: FormData) {
  await actor();
  const threadId = String(formData.get("threadId") ?? "");
  const messageId = String(formData.get("messageId") ?? "");
  const message = await changeEmailBook((book) => {
    retryQueued(book, messageId);
    return { book, result: book.messages.find((item) => item.id === messageId) ?? null };
  });
  if (message && message.delivery === "queued") await deliver(threadId, message.id, message.subject, message.text, message.inReplyTo, message.references);
  refresh(threadId);
}
