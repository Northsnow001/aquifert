import "server-only";

import nodemailer from "nodemailer";
import { clearRecords, getRecord, listRecords, putRecords } from "@/lib/data/records";
import { OUTBOX } from "@/lib/data/tables";
import type { DeliverySettings } from "@/lib/desk-settings/types";
import { enquiryMailboxAddress, enquiryMailboxLogin } from "@/lib/email-enquiries/mailbox-settings";
import { formatSender, mailFailureMessage, normaliseSmtpSecret, resendFailureMessage } from "@/lib/mail-failure";

export type MailKind =
  | "order-applicant"
  | "order-admin"
  | "zero-applicant"
  | "zero-admin"
  | "analytics-applicant"
  | "analytics-admin"
  | "contact-applicant"
  | "contact-admin"
  | "lead-admin"
  | "signup-admin"
  | "sign-in-code"
  | "membership-admin"
  | "pi-buyer"
  | "firm-offer-buyer"
  | "firm-offer-draft"
  | "firm-offer-mill"
  | "supplier-message"
  | "supplier-quality-request"
  | "supplier-final-quality-request"
  | "supplier-firm-offer-request"
  | "buyer-quality-docs"
  | "sales-contract-buyer"
  | "negotiation-desk"
  | "supplier-wechat-invite"
  | "buyer-whatsapp-invite"
  | "desk-shortlist-admin"
  | "buyer-chat-admin"
  | "buyer-enquiry"
  | "buyer-rfq-summary"
  | "indication-buyer"
  | "supplier-rfq"
  | "rfq-opened-admin"
  | "rfq-fanout-admin"
  | "supplier-match-admin"
  | "buyer-yes-admin"
  | "firm-offer-desk-admin"
  | "pi-desk-admin"
  | "supplier-quote-admin"
  | "aqz-prices"
  | "aqz-request"
  | "indication-sent-admin"
  | "firm-offer-sent-admin"
  | "pi-sent-admin"
  | "supplier-pack-admin"
  | "supplier-pack-mill"
  | "rfq-submitted-admin"
  | "desk-cadence"
  | "member-broadcast"
  | "billing-cancelled"
  | "billing-deleted"
  | "trade-book"
  | "test";

export type MailAttachment = { filename: string; content: Uint8Array | Buffer; contentType?: string; cid?: string };

type Message = { to: string; subject: string; html: string; text: string; cc?: string[]; attachments?: MailAttachment[]; inReplyTo?: string; references?: string; replyTo?: string };

export type OutboxEntry = {
  id: string;
  at: string;
  kind: MailKind;
  to: string;
  subject: string;
  /** Sent by the provider, refused by it, or kept here because no provider is connected. */
  status: "sent" | "failed" | "held";
  error?: string;
  html: string;
};

/** SMTP wins when SMTP_HOST is set; otherwise Resend; otherwise emails stay in the outbox. */
export function deliveryStatus() {
  const from = process.env.EMAIL_FROM?.trim() || null;
  const provider = !from ? null : process.env.SMTP_HOST?.trim() ? ("SMTP" as const) : process.env.RESEND_API_KEY?.trim() ? ("Resend" as const) : null;
  return { connected: provider !== null, provider, from };
}

/** A reply address that is the recipient itself makes some mail hosts drop the message as a loop. */
function replyAddress(delivery: DeliverySettings, to: string, override?: string) {
  const reply = (override ?? delivery.replyTo).trim();
  if (!reply || reply.toLowerCase() === to.trim().toLowerCase()) return undefined;
  return reply;
}

type SmtpAccount = { host: string; port: number; user: string; pass: string };

function smtpTransport(authMethod?: "LOGIN", account?: SmtpAccount) {
  const port = account?.port || Number(process.env.SMTP_PORT) || 587;
  const user = normaliseSmtpSecret(account?.user || process.env.SMTP_USER);
  const pass = normaliseSmtpSecret(account?.pass || process.env.SMTP_PASS);
  return nodemailer.createTransport({
    host: account?.host || process.env.SMTP_HOST?.trim(),
    port,
    secure: account ? port === 465 : process.env.SMTP_SECURE ? process.env.SMTP_SECURE.trim().toLowerCase() === "true" : port === 465,
    requireTLS: port === 587,
    auth: user ? { user, pass } : undefined,
    ...(authMethod ? { authMethod } : {}),
    connectionTimeout: 25_000,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
  });
}

function loginRejected(error: unknown) {
  if (!(error instanceof Error)) return false;
  return (error as { responseCode?: number }).responseCode === 535 || /\b535\b/.test(error.message);
}

async function sendWithSmtp(message: Message, delivery: DeliverySettings, from: string, account?: SmtpAccount) {
  const letter = {
    from: formatSender(delivery, from),
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
    ...(message.cc?.length ? { cc: message.cc } : {}),
    ...(message.inReplyTo ? { inReplyTo: message.inReplyTo, references: message.references || message.inReplyTo } : {}),
    ...(replyAddress(delivery, message.to, message.replyTo) ? { replyTo: replyAddress(delivery, message.to, message.replyTo) } : {}),
    ...(message.attachments?.length
      ? {
          attachments: message.attachments.map((file) => ({
            filename: file.filename,
            content: Buffer.from(file.content),
            contentType: file.contentType,
            ...(file.cid ? { cid: file.cid } : {}),
          })),
        }
      : {}),
  };
  try {
    await smtpTransport(undefined, account).sendMail(letter);
  } catch (error) {
    if (!loginRejected(error)) throw error;
    await smtpTransport("LOGIN", account).sendMail(letter);
  }
}

export const listOutbox = () => listRecords(OUTBOX) as Promise<OutboxEntry[]>;

export const getOutboxEntry = (id: string) => getRecord(OUTBOX, id) as Promise<OutboxEntry | null>;

export const clearOutbox = () => clearRecords(OUTBOX);

async function sendWithResend(message: Message, delivery: DeliverySettings, from: string): Promise<string | undefined> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: formatSender(delivery, from),
      to: [message.to],
      ...(message.cc?.length ? { cc: message.cc } : {}),
      ...(message.inReplyTo ? { headers: { "In-Reply-To": message.inReplyTo, References: message.references || message.inReplyTo } } : {}),
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(replyAddress(delivery, message.to, message.replyTo) ? { reply_to: replyAddress(delivery, message.to, message.replyTo) } : {}),
      ...(message.attachments?.length
        ? {
            attachments: message.attachments.map((file) => ({
              filename: file.filename,
              content: Buffer.from(file.content).toString("base64"),
            })),
          }
        : {}),
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("[mail] resend", response.status, detail.slice(0, 200));
    throw new Error(resendFailureMessage(detail));
  }
  const body = (await response.json().catch(() => null)) as { id?: unknown } | null;
  return typeof body?.id === "string" ? body.id : undefined;
}

/** Sends one email and records it in the outbox. Never throws, so a mail failure cannot lose a submission. */
export async function sendEmail(
  message: { kind: MailKind; to: string; subject: string; html: string; text: string; cc?: string[]; attachments?: MailAttachment[]; inReplyTo?: string; references?: string; replyTo?: string },
  delivery: DeliverySettings,
): Promise<OutboxEntry & { providerId?: string }> {
  const status = deliveryStatus();
  const entry: OutboxEntry = {
    id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    kind: message.kind,
    to: message.to,
    subject: message.subject,
    status: "held",
    html: message.html,
  };
  let providerId: string | undefined;
  if (status.provider && status.from) {
    try {
      if (status.provider === "SMTP") await sendWithSmtp(message, delivery, status.from);
      else providerId = await sendWithResend(message, delivery, status.from);
      entry.status = "sent";
    } catch (error) {
      entry.status = "failed";
      console.error("[mail]", error);
      entry.error = mailFailureMessage(error);
    }
  }
  try {
    await putRecords(OUTBOX, [entry]);
  } catch (error) {
    console.error("[mailer] could not record the email", error);
  }
  return providerId ? { ...entry, providerId } : entry;
}

/** Firm-offer request to a supplier. Sent from the enquiry mailbox, as a plain letter. */
export async function sendEnquiryMailboxEmail(message: {
  kind: MailKind;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<OutboxEntry> {
  const login = enquiryMailboxLogin();
  const from = enquiryMailboxAddress();
  const entry: OutboxEntry = {
    id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    kind: message.kind,
    to: message.to,
    subject: message.subject,
    status: "held",
    html: message.html,
  };
  if (!login) {
    entry.status = "failed";
    entry.error = "The enquiry mailbox password is not set. Nothing was sent.";
  } else {
    try {
      await sendWithSmtp(
        { ...message, replyTo: from },
        { fromName: "Aquifert", replyTo: from },
        from,
        { host: "smtp.hostinger.com", port: 465, user: login.user, pass: login.pass },
      );
      entry.status = "sent";
    } catch (error) {
      entry.status = "failed";
      console.error("[mail]", error);
      entry.error = mailFailureMessage(error);
    }
  }
  try {
    await putRecords(OUTBOX, [entry]);
  } catch (error) {
    console.error("[mailer] could not record the email", error);
  }
  return entry;
}

/** Resend's latest event for a message it already accepted. Null when the provider has no update yet. */
export async function resendDelivery(id: string): Promise<string | null> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  const response = await fetch(`https://api.resend.com/emails/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return null;
  const body = (await response.json().catch(() => null)) as { last_event?: unknown } | null;
  return typeof body?.last_event === "string" ? body.last_event : null;
}
