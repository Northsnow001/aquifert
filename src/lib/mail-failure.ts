import type { DeliverySettings } from "@/lib/desk-settings/types";

/** A display name plus a bare address. An address that already has a name is not wrapped again. */
export function formatSender(delivery: DeliverySettings, from: string) {
  const name = delivery.fromName.trim().replace(/[\r\n]+/g, " ");
  if (!name) return from.trim();
  const email = (from.match(/<([^<>]+)>/)?.[1] || from).trim();
  if (/[",;<>]/.test(name)) return `"${name.replace(/["<>]/g, "")}" <${email}>`;
  return `${name} <${email}>`;
}

function providerLine(error: Error) {
  const response = (error as { response?: unknown }).response;
  const raw = typeof response === "string" && response.trim() ? response : error.message;
  return raw.replace(/\s+/g, " ").trim();
}

/** Trim a mailbox secret and drop the spaces or quotes a host shows around an app password. */
export function normaliseSmtpSecret(value: string | undefined) {
  let text = (value ?? "").trim();
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) text = text.slice(1, -1).trim();
  if (/^(?:[A-Za-z0-9]{4} ){2,7}[A-Za-z0-9]{4}$/.test(text)) text = text.replace(/ /g, "");
  return text;
}

/** A short reason for the desk. Passwords and keys stay out of the toast. */
export function mailFailureMessage(error: unknown) {
  if (!(error instanceof Error)) return "The email could not be sent. Check the sender settings and try again.";
  if (error.name === "TimeoutError" || error.name === "AbortError" || /timeout|timed out|aborted|ETIMEDOUT|ESOCKET|ECONNECTION|Greeting never received/i.test(error.message)) {
    return "The mail service did not answer in time. Try again in a moment.";
  }
  if ((error as { responseCode?: number }).responseCode === 535 || /\b535\b/.test(error.message)) {
    return "The mail host rejected the mailbox login. Nothing was sent. Check the mailbox address and password in the hosting settings, then try again.";
  }
  const line = providerLine(error);
  if (!line || line.length > 180 || /pass(word)?|secret|api[_-]?key|bearer\s/i.test(line)) {
    return "The email could not be sent. Check the sender settings and try again.";
  }
  return line;
}

/** Resend's JSON error, or a short slice of the body when it is not JSON. */
export function resendFailureMessage(detail: string) {
  const text = detail.trim();
  if (!text) return "The email service refused the message. Check the sender address, then try again.";
  try {
    const parsed = JSON.parse(text) as { message?: unknown };
    if (typeof parsed.message === "string" && parsed.message.trim()) return mailFailureMessage(new Error(parsed.message.trim()));
  } catch {
    /* plain text */
  }
  return mailFailureMessage(new Error(text.slice(0, 180)));
}
