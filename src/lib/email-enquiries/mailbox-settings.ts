/** Hostinger inbox that receives enquiry mail. The password stays in the hosting settings. */

export const ENQUIRY_MAILBOX_HOST = "imap.hostinger.com";
export const ENQUIRY_MAILBOX_PORT = 993;
export const ENQUIRY_MAILBOX_USER = "info@aquifert.co";

type Env = Record<string, string | undefined>;

export function enquiryMailboxAddress(env: Env = process.env) {
  return env.ENQUIRY_IMAP_USER?.trim() || ENQUIRY_MAILBOX_USER;
}

export function enquiryMailboxHost(env: Env = process.env) {
  return env.ENQUIRY_IMAP_HOST?.trim() || ENQUIRY_MAILBOX_HOST;
}

export function enquiryMailboxPort(env: Env = process.env) {
  const port = Number(env.ENQUIRY_IMAP_PORT);
  return Number.isFinite(port) && port > 0 ? port : ENQUIRY_MAILBOX_PORT;
}

export function enquiryMailboxLogin(env: Env = process.env) {
  const pass = env.ENQUIRY_IMAP_PASS?.trim() ?? "";
  if (!pass) return null;
  return {
    host: enquiryMailboxHost(env),
    port: enquiryMailboxPort(env),
    user: enquiryMailboxAddress(env),
    pass,
  };
}

/** A stored marker belongs to one inbox. A different host or address starts again. */
export function mailboxMatches(
  book: { mailboxReady: boolean; mailboxHost: string; mailboxUser: string },
  host: string,
  user: string,
) {
  return book.mailboxReady && book.mailboxHost === host && book.mailboxUser.toLowerCase() === user.toLowerCase();
}
