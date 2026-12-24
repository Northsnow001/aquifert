import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { deskHitlAuthorized } from "@/lib/desk-hitl/n8n-auth";
import { handThreadToTrade } from "@/lib/email-enquiries/handover";
import { ingestEnquiry } from "@/lib/email-enquiries/draft-reply";
import { decideDraft, markDelivery, queueOutbound, setHandling, submitDraft, type HandlingMode, type InboundMail } from "@/lib/email-enquiries/logic";
import { changeEmailBook, readEmailBook } from "@/lib/email-enquiries/store";

export function emailApiGuard(req: NextRequest) {
  if (deskHitlAuthorized(req)) return null;
  return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

export async function acceptInbound(body: Record<string, unknown>) {
  const fields: InboundMail["fields"] = {};
  if (body.fields && typeof body.fields === "object") {
    for (const [name, field] of Object.entries(body.fields as Record<string, unknown>)) {
      if (!field || typeof field !== "object") continue;
      const row = field as Record<string, unknown>;
      fields[name] = { value: text(row.value), confidence: typeof row.confidence === "number" ? row.confidence : undefined, evidence: text(row.evidence) };
    }
  }
  const mail: InboundMail = {
    idempotencyKey: text(body.idempotencyKey) || text(body.providerMessageId),
    providerMessageId: text(body.providerMessageId),
    inReplyTo: text(body.inReplyTo),
    references: text(body.references),
    from: text(body.from),
    fromName: text(body.fromName),
    company: text(body.company),
    to: text(body.to),
    cc: text(body.cc),
    subject: text(body.subject),
    text: text(body.text),
    html: text(body.html),
    receivedAt: text(body.receivedAt) || new Date().toISOString(),
    fields,
    ambiguous: body.ambiguous === true,
    attachmentNames: Array.isArray(body.attachments) ? body.attachments.filter((item): item is string => typeof item === "string") : [],
  };
  const result = await changeEmailBook((book) => ({ book, result: ingestEnquiry(book, mail) }));
  if (result.outcome === "rejected") return NextResponse.json({ ok: false, error: result.reason }, { status: 400 });
  return NextResponse.json({ ok: true, ...result, send: false });
}

export async function acceptDraft(body: Record<string, unknown>) {
  const result = await changeEmailBook((book) => ({
    book,
    result: submitDraft(book, {
      threadId: text(body.threadId),
      subject: text(body.subject),
      text: text(body.text),
      answersMessageId: text(body.answersMessageId),
      at: new Date().toISOString(),
    }),
  }));
  if (!result.ok) return NextResponse.json({ ok: false, reason: result.reason, state: "state" in result ? result.state : "held" }, { status: 200 });
  return NextResponse.json({ ok: true, draftId: result.draftId, state: result.state });
}

export async function acceptDecision(body: Record<string, unknown>) {
  const decision = body.decision === "reject" ? "reject" : body.decision === "approve" ? "approve" : "";
  if (!decision) return NextResponse.json({ ok: false, error: "Choose approve or reject." }, { status: 400 });
  const result = await changeEmailBook((book) => ({
    book,
    result: decideDraft(book, { draftId: text(body.draftId), decision, text: text(body.text), actor: text(body.actor) || "n8n", reason: text(body.reason), at: new Date().toISOString() }),
  }));
  if (!result.ok) return NextResponse.json({ ok: false, error: result.message }, { status: 404 });
  return NextResponse.json({ ok: true, state: result.state });
}

export async function acceptHandover(body: Record<string, unknown>) {
  const threadId = text(body.threadId);
  const book = await readEmailBook();
  const thread = book.threads.find((item) => item.id === threadId);
  if (!thread) return NextResponse.json({ ok: false, error: "That thread was not found." }, { status: 404 });
  const handed = await handThreadToTrade(thread, book.messages);
  if (!handed.ok) {
    await changeEmailBook((current) => {
      const row = current.threads.find((item) => item.id === threadId);
      if (row) row.status = "needs_review";
      return { book: current, result: null };
    });
    return NextResponse.json({ ok: false, reason: handed.reason }, { status: 200 });
  }
  await changeEmailBook((current) => {
    const row = current.threads.find((item) => item.id === threadId);
    if (row) {
      row.status = "handed_over";
      row.enquiryRef = handed.requestId;
    }
    return { book: current, result: null };
  });
  return NextResponse.json({ ok: true, requestId: handed.requestId, event: handed.event });
}

export async function acceptEvent(body: Record<string, unknown>) {
  const type = text(body.type);
  const at = new Date().toISOString();
  if (type === "delivery") {
    const status = body.status === "failed" ? "failed" : "sent";
    const result = await changeEmailBook((book) => ({
      book,
      result: markDelivery(book, { messageId: text(body.messageId), status, providerMessageId: text(body.providerMessageId), reason: text(body.reason), at }),
    }));
    if (!result.ok) return NextResponse.json({ ok: false, error: result.message }, { status: 404 });
    return NextResponse.json({ ok: true, duplicate: result.duplicate });
  }
  if (type === "handling") {
    const mode = text(body.mode);
    if (mode !== "ai" && mode !== "human" && mode !== "paused") return NextResponse.json({ ok: false, error: "Handling mode must be ai, human, or paused." }, { status: 400 });
    const result = await changeEmailBook((book) => ({ book, result: setHandling(book, text(body.threadId), mode as HandlingMode, text(body.actor) || "n8n", at) }));
    if (!result.ok) return NextResponse.json({ ok: false, error: result.message }, { status: 404 });
    return NextResponse.json({ ok: true });
  }
  if (type === "queue") {
    const result = await changeEmailBook((book) => ({
      book,
      result: queueOutbound(book, {
        threadId: text(body.threadId),
        actor: text(body.actor) || "n8n",
        authorship: body.authorship === "human" ? "human" : "ai",
        subject: text(body.subject),
        text: text(body.text),
        draftId: text(body.draftId),
        idempotencyKey: text(body.idempotencyKey),
        at,
      }),
    }));
    if (!result.ok) return NextResponse.json({ ok: false, error: result.message }, { status: 404 });
    return NextResponse.json({ ok: true, messageId: result.messageId, duplicate: result.duplicate, inReplyTo: result.duplicate ? "" : result.inReplyTo });
  }
  return NextResponse.json({ ok: false, error: "Unknown event." }, { status: 400 });
}

export async function lookupThreads(email: string, reference: string) {
  const book = await readEmailBook();
  const rows = book.threads.filter((thread) => {
    if (reference && thread.reference !== reference) return false;
    if (email && thread.buyerEmail !== email.trim().toLowerCase()) return false;
    return true;
  });
  return rows.slice(0, 20).map((thread) => ({
    id: thread.id,
    reference: thread.reference,
    subject: thread.subject,
    buyerEmail: thread.buyerEmail,
    handlingMode: thread.handlingMode,
    approvalMode: thread.approvalMode ?? book.approvalMode,
    status: thread.status,
    enquiryRef: thread.enquiryRef,
  }));
}
