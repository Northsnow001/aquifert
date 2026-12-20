/** Email-enquiry book. Threads sit in front of the existing trade; they do not replace it. */

export type HandlingMode = "ai" | "human" | "paused";
export type ApprovalMode = "approve" | "auto";
export type EnquiryStage = "shadow" | "approval" | "auto_low_risk";
export type FieldSource = "extracted" | "corrected" | "missing";
export type Delivery = "queued" | "sending" | "sent" | "failed" | "held";

export type FieldValue = { value: string; source: FieldSource; confidence?: number; evidence?: string };

export type EmailThread = {
  id: string;
  reference: string;
  subject: string;
  buyerEmail: string;
  buyerName: string;
  company: string;
  handlingMode: HandlingMode;
  approvalMode: ApprovalMode | null;
  status: "open" | "needs_review" | "awaiting_customer" | "awaiting_approval" | "ready" | "handed_over" | "closed" | "failed";
  assignedTo: string;
  unread: boolean;
  lastAt: string;
  enquiryRef: string;
  rfqNote: string;
  fields: Record<string, FieldValue>;
  createdAt: string;
  mailClass: string;
  materialNote: string;
  followUpsPaused: boolean;
};

export type EmailMessage = {
  id: string;
  threadId: string;
  direction: "in" | "out";
  authorship: "buyer" | "ai" | "human" | "system";
  actor: string;
  from: string;
  to: string;
  cc: string;
  subject: string;
  text: string;
  html: string;
  providerMessageId: string;
  inReplyTo: string;
  references: string;
  at: string;
  delivery: Delivery | "received";
  failure: string;
  idempotencyKey: string;
  attachments: string[];
};

export type EmailDraft = {
  id: string;
  threadId: string;
  answersMessageId: string;
  subject: string;
  text: string;
  originalText: string;
  state: "draft" | "pending_approval" | "approved" | "sent" | "rejected" | "held" | "send_failed";
  reason: string;
  decidedBy: string;
  decidedAt: string;
  messageId: string;
};

export type EmailAudit = { id: string; at: string; actor: string; action: string; entity: string; before: string; after: string };

export type EmailBook = {
  threads: EmailThread[];
  messages: EmailMessage[];
  drafts: EmailDraft[];
  audits: EmailAudit[];
  keys: string[];
  approvalMode: ApprovalMode;
  stage: EnquiryStage;
  killSwitch: boolean;
  seq: number;
  /** Highest mailbox id already seen. Older mail is left untouched. */
  mailboxUid: number;
  mailboxReady: boolean;
  mailboxHost: string;
  mailboxUser: string;
  mailboxNote: string;
  mailboxCheckedAt: string;
};

export type InboundMail = {
  idempotencyKey: string;
  providerMessageId: string;
  inReplyTo: string;
  references: string;
  from: string;
  fromName: string;
  company: string;
  to: string;
  cc: string;
  subject: string;
  text: string;
  html: string;
  receivedAt: string;
  fields?: Record<string, { value?: string; confidence?: number; evidence?: string }>;
  ambiguous?: boolean;
  attachmentNames?: string[];
};

export type UpsertResult =
  | { outcome: "created" | "matched" | "duplicate" | "needs_review"; threadId: string; reference: string; handlingMode: HandlingMode; approvalMode: ApprovalMode }
  | { outcome: "rejected"; reason: string };

const COMMERCIAL = /\b(price|usd|\$|discount|availability|in stock|credit|payment terms|firm offer|guarantee)\b/i;

export function emptyBook(): EmailBook {
  return { threads: [], messages: [], drafts: [], audits: [], keys: [], approvalMode: "approve", stage: "shadow", killSwitch: false, seq: 0, mailboxUid: 0, mailboxReady: false, mailboxHost: "", mailboxUser: "", mailboxNote: "", mailboxCheckedAt: "" };
}

export function plainEmail(html: string, text: string) {
  const source = text.trim() || html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<img\b[^>]*>/gi, " ").replace(/<[^>]+>/g, " ");
  return source.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function refOf(seq: number) {
  return `AQ-ENQ-${String(seq).padStart(4, "0")}`;
}

function audit(book: EmailBook, actor: string, action: string, entity: string, before: string, after: string, at: string) {
  book.audits.push({ id: `aud-${book.audits.length + 1}`, at, actor, action, entity, before, after });
}

function approvalOf(book: EmailBook, thread: EmailThread): ApprovalMode {
  return thread.approvalMode ?? book.approvalMode;
}

function remember(book: EmailBook, key: string) {
  if (!key || book.keys.includes(key)) return;
  book.keys.push(key);
  if (book.keys.length > 4000) book.keys.splice(0, book.keys.length - 4000);
}

function threadByHeader(book: EmailBook, mail: InboundMail) {
  const ids = [mail.inReplyTo, ...mail.references.split(/\s+/)].map((item) => item.trim()).filter(Boolean);
  if (!ids.length) return null;
  const hit = book.messages.find((message) => ids.includes(message.providerMessageId) || ids.includes(message.id));
  return hit ? book.threads.find((thread) => thread.id === hit.threadId) ?? null : null;
}

function threadByReference(book: EmailBook, subject: string, text: string) {
  const found = `${subject}\n${text}`.match(/AQ-ENQ-\d{4}/);
  if (!found) return null;
  return book.threads.find((thread) => thread.reference === found[0]) ?? null;
}

function applyFields(thread: EmailThread, incoming: InboundMail["fields"], book: EmailBook, at: string) {
  for (const [name, field] of Object.entries(incoming ?? {})) {
    const value = (field.value ?? "").trim();
    const current = thread.fields[name];
    if (current?.source === "corrected") continue;
    if (!value) {
      if (!current) thread.fields[name] = { value: "", source: "missing" };
      continue;
    }
    const before = current?.value ?? "";
    thread.fields[name] = { value, source: "extracted", confidence: field.confidence, evidence: field.evidence };
    if (before && before !== value) {
      audit(book, "n8n", "field.changed", thread.id, before, value, at);
      if (name === "product" || name === "specification" || name === "quantity" || name === "destination" || name === "dischargePort" || name === "packing" || name === "shipment") {
        thread.materialNote = `${name} changed from ${before} to ${value}`;
      }
    }
  }
}

export function correctField(book: EmailBook, threadId: string, name: string, value: string, actor: string, at: string) {
  const thread = book.threads.find((item) => item.id === threadId);
  if (!thread) return { ok: false as const, message: "That thread was not found." };
  const before = thread.fields[name]?.value ?? "";
  thread.fields[name] = { value: value.trim(), source: "corrected" };
  audit(book, actor, "field.corrected", thread.id, before, value.trim(), at);
  return { ok: true as const };
}

export function upsertInbound(book: EmailBook, mail: InboundMail): UpsertResult {
  const key = mail.idempotencyKey || mail.providerMessageId;
  if (!mail.from.includes("@")) return { outcome: "rejected", reason: "A from address is required." };
  if (!key) return { outcome: "rejected", reason: "An idempotency key or provider message id is required." };
  if (book.keys.includes(key)) {
    const existing = book.messages.find((message) => message.idempotencyKey === key);
    const thread = book.threads.find((item) => item.id === existing?.threadId);
    if (!thread) return { outcome: "rejected", reason: "That message was already recorded." };
    return { outcome: "duplicate", threadId: thread.id, reference: thread.reference, handlingMode: thread.handlingMode, approvalMode: approvalOf(book, thread) };
  }
  const at = mail.receivedAt || new Date().toISOString();
  const linked = threadByHeader(book, mail) ?? threadByReference(book, mail.subject, mail.text);
  const text = plainEmail(mail.html, mail.text);
  let thread = linked;
  let outcome: "created" | "matched" | "needs_review" = linked ? "matched" : "created";
  if (!thread && mail.ambiguous) outcome = "needs_review";
  if (!thread) {
    book.seq += 1;
    thread = {
      id: `eth-${book.seq}`,
      reference: refOf(book.seq),
      subject: mail.subject.trim() || "(no subject)",
      buyerEmail: mail.from.trim().toLowerCase(),
      buyerName: mail.fromName.trim(),
      company: mail.company.trim(),
      handlingMode: "ai",
      approvalMode: null,
      status: outcome === "needs_review" ? "needs_review" : "open",
      assignedTo: "",
      unread: true,
      lastAt: at,
      enquiryRef: "",
      rfqNote: "",
      fields: {},
      createdAt: at,
      mailClass: "",
      materialNote: "",
      followUpsPaused: false,
    };
    book.threads.unshift(thread);
    audit(book, "n8n", "thread.created", thread.id, "", thread.reference, at);
  }
  applyFields(thread, mail.fields, book, at);
  thread.lastAt = at;
  thread.unread = true;
  const place = book.threads.indexOf(thread);
  if (place > 0) {
    book.threads.splice(place, 1);
    book.threads.unshift(thread);
  }
  if (mail.ambiguous && outcome !== "created") {
    thread.status = "needs_review";
    outcome = "needs_review";
  }
  const message: EmailMessage = {
    id: `em-${book.messages.length + 1}`,
    threadId: thread.id,
    direction: "in",
    authorship: "buyer",
    actor: mail.fromName || mail.from,
    from: mail.from,
    to: mail.to,
    cc: mail.cc,
    subject: mail.subject,
    text,
    html: "",
    providerMessageId: mail.providerMessageId,
    inReplyTo: mail.inReplyTo,
    references: mail.references,
    at,
    delivery: "received",
    failure: "",
    idempotencyKey: key,
    attachments: (mail.attachmentNames ?? []).filter(Boolean),
  };
  book.messages.push(message);
  remember(book, key);
  audit(book, "n8n", "message.received", thread.id, "", message.id, at);
  return { outcome, threadId: thread.id, reference: thread.reference, handlingMode: thread.handlingMode, approvalMode: approvalOf(book, thread) };
}

export function submitDraft(book: EmailBook, input: { threadId: string; subject: string; text: string; answersMessageId?: string; at: string }) {
  const thread = book.threads.find((item) => item.id === input.threadId);
  if (!thread) return { ok: false as const, reason: "thread_not_found" };
  if (thread.handlingMode !== "ai") return { ok: false as const, reason: "handling_mode", state: "held" as const };
  if (book.killSwitch) return { ok: false as const, reason: "kill_switch", state: "held" as const };
  const commercial = COMMERCIAL.test(input.text);
  const mode = approvalOf(book, thread);
  const state = mode === "approve" || commercial ? "pending_approval" : "approved";
  const draft: EmailDraft = {
    id: `ed-${book.drafts.length + 1}`,
    threadId: thread.id,
    answersMessageId: input.answersMessageId ?? "",
    subject: input.subject.trim() || `Re: ${thread.subject}`,
    text: input.text.trim(),
    originalText: input.text.trim(),
    state,
    reason: commercial && mode === "auto" ? "commercial" : "",
    decidedBy: "",
    decidedAt: "",
    messageId: "",
  };
  book.drafts.push(draft);
  if (state === "pending_approval") thread.status = "awaiting_approval";
  audit(book, "n8n", "draft.created", thread.id, "", draft.id, input.at);
  return { ok: true as const, draftId: draft.id, state };
}

export function decideDraft(book: EmailBook, input: { draftId: string; decision: "approve" | "reject"; text?: string; actor: string; reason?: string; at: string }) {
  const draft = book.drafts.find((item) => item.id === input.draftId);
  const thread = draft ? book.threads.find((item) => item.id === draft.threadId) : undefined;
  if (!draft || !thread) return { ok: false as const, message: "That draft was not found." };
  if (draft.state !== "pending_approval" && draft.state !== "draft") return { ok: false as const, message: "That draft is no longer waiting." };
  if (input.decision === "reject") {
    draft.state = "rejected";
    draft.reason = (input.reason ?? "").trim();
    draft.decidedBy = input.actor;
    draft.decidedAt = input.at;
    thread.status = "open";
    audit(book, input.actor, "draft.rejected", thread.id, draft.originalText, draft.reason, input.at);
    return { ok: true as const, state: draft.state };
  }
  const edited = (input.text ?? "").trim();
  if (edited && edited !== draft.text) {
    audit(book, input.actor, "draft.edited", thread.id, draft.text, edited, input.at);
    draft.text = edited;
  }
  draft.state = "approved";
  draft.decidedBy = input.actor;
  draft.decidedAt = input.at;
  audit(book, input.actor, "draft.approved", thread.id, "", draft.id, input.at);
  return { ok: true as const, state: draft.state };
}

export function queueOutbound(book: EmailBook, input: { threadId: string; actor: string; authorship: "ai" | "human"; subject: string; text: string; draftId?: string; idempotencyKey: string; at: string }) {
  const thread = book.threads.find((item) => item.id === input.threadId);
  if (!thread) return { ok: false as const, message: "That thread was not found." };
  if (input.idempotencyKey && book.keys.includes(input.idempotencyKey)) {
    const existing = book.messages.find((message) => message.idempotencyKey === input.idempotencyKey);
    return { ok: true as const, duplicate: true as const, messageId: existing?.id ?? "" };
  }
  const lastIn = [...book.messages].reverse().find((message) => message.threadId === thread.id && message.direction === "in" && message.providerMessageId);
  const message: EmailMessage = {
    id: `em-${book.messages.length + 1}`,
    threadId: thread.id,
    direction: "out",
    authorship: input.authorship,
    actor: input.actor,
    from: "",
    to: thread.buyerEmail,
    cc: "",
    subject: input.subject,
    text: input.text,
    html: "",
    providerMessageId: "",
    inReplyTo: lastIn?.providerMessageId ?? "",
    references: lastIn?.providerMessageId ?? "",
    at: input.at,
    delivery: "queued",
    failure: "",
    idempotencyKey: input.idempotencyKey,
    attachments: [],
  };
  book.messages.push(message);
  remember(book, input.idempotencyKey);
  thread.lastAt = input.at;
  if (input.draftId) {
    const draft = book.drafts.find((item) => item.id === input.draftId);
    if (draft) {
      draft.state = "approved";
      draft.messageId = message.id;
    }
  }
  audit(book, input.actor, "message.queued", thread.id, "", message.id, input.at);
  return { ok: true as const, duplicate: false as const, messageId: message.id, inReplyTo: message.inReplyTo, references: message.references };
}

export function markDelivery(book: EmailBook, input: { messageId: string; status: "sent" | "failed" | "held"; providerMessageId?: string; reason?: string; at: string }) {
  const message = book.messages.find((item) => item.id === input.messageId);
  if (!message) return { ok: false as const, message: "That message was not found." };
  if (message.delivery === "sent" && input.status === "sent") return { ok: true as const, duplicate: true as const };
  message.delivery = input.status === "sent" ? "sent" : input.status === "held" ? "held" : "failed";
  message.failure = input.status === "sent" ? "" : input.reason || (input.status === "held" ? "Nothing was sent." : "The email could not be sent.");
  if (input.providerMessageId) message.providerMessageId = input.providerMessageId;
  const thread = book.threads.find((item) => item.id === message.threadId);
  if (thread) {
    thread.lastAt = input.at;
    if (input.status === "sent") thread.status = "awaiting_customer";
    else if (input.status === "failed") thread.status = "failed";
  }
  const draft = book.drafts.find((item) => item.messageId === message.id);
  if (draft && input.status !== "held") draft.state = input.status === "sent" ? "sent" : "send_failed";
  audit(book, "system", input.status === "sent" ? "message.sent" : input.status === "held" ? "message.held" : "message.failed", message.threadId, "", message.failure || message.providerMessageId, input.at);
  return { ok: true as const, duplicate: false as const };
}

export function setStage(book: EmailBook, stage: EnquiryStage, actor: string, at: string) {
  const before = book.stage;
  book.stage = stage;
  audit(book, actor, "stage.changed", "book", before, stage, at);
}

/** Shadow mode stores the reply and does not send it. The kill switch stops an AI send only. */
export function sendingAllowed(book: EmailBook, authorship: "ai" | "human") {
  if (book.stage === "shadow") return false;
  if (authorship === "ai" && book.killSwitch) return false;
  return true;
}

export function setHandling(book: EmailBook, threadId: string, mode: HandlingMode, actor: string, at: string) {
  const thread = book.threads.find((item) => item.id === threadId);
  if (!thread) return { ok: false as const, message: "That thread was not found." };
  const before = thread.handlingMode;
  thread.handlingMode = mode;
  audit(book, actor, "handling.changed", thread.id, before, mode, at);
  return { ok: true as const };
}

export function setKillSwitch(book: EmailBook, on: boolean, actor: string, at: string) {
  const before = book.killSwitch ? "on" : "off";
  book.killSwitch = on;
  audit(book, actor, "kill_switch", "book", before, on ? "on" : "off", at);
}

export function retryQueued(book: EmailBook, messageId: string) {
  const message = book.messages.find((item) => item.id === messageId);
  if (!message || message.direction !== "out") return { ok: false as const, message: "That message was not found." };
  if (message.delivery === "sent") return { ok: true as const, duplicate: true as const, messageId };
  message.delivery = "queued";
  message.failure = "";
  return { ok: true as const, duplicate: false as const, messageId };
}
