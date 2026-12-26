import "server-only";

import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { ingestEnquiry } from "@/lib/email-enquiries/draft-reply";
import { freshUids, openingUid } from "@/lib/email-enquiries/mailbox-cursor";
import { enquiryMailboxAddress, enquiryMailboxLogin, mailboxMatches } from "@/lib/email-enquiries/mailbox-settings";
import { routeEnquiryMailboxMail } from "@/lib/email-enquiries/route-inbound";
import { changeEmailBook, readEmailBook } from "@/lib/email-enquiries/store";

export { enquiryMailboxAddress };

export function enquiryMailboxConfigured() {
  return Boolean(process.env.ENQUIRY_IMAP_PASS?.trim());
}

function safeError(error: unknown) {
  const raw = error instanceof Error ? error.message : "";
  if (/auth|login|credentials|535/i.test(raw)) return "The enquiry mailbox refused the login. Check the enquiry mailbox password in the hosting settings.";
  if (/timed out|timeout|ETIMEDOUT|ECONNREFUSED|ENOTFOUND/i.test(raw)) return "The enquiry mailbox did not answer. Try again in a moment.";
  if (/certificate|tls|ssl/i.test(raw)) return "The enquiry mailbox refused the secure connection. Try again in a moment.";
  return "The enquiry mailbox could not be read.";
}

function logMailboxError(error: unknown) {
  const raw = error instanceof Error ? error.message : "unknown";
  console.error("[enquiry-mailbox]", raw.replace(/pass(word)?[=:].*/i, "password hidden").slice(0, 180));
}

/** Reads new mail from the enquiry inbox and stores it on the desk. The first check skips mail that is already in the inbox. */
export async function checkEnquiryMailbox() {
  const settings = enquiryMailboxLogin();
  const at = new Date().toISOString();
  if (!settings) {
    const note = `Add ENQUIRY_IMAP_PASS in the hosting settings. Use the ${enquiryMailboxAddress()} mailbox password, then redeploy.`;
    await changeEmailBook((book) => {
      book.mailboxNote = note;
      book.mailboxCheckedAt = at;
      return { book, result: null };
    });
    return { ok: false as const, imported: 0, note };
  }

  const book = await readEmailBook();
  const client = new ImapFlow({
    host: settings.host,
    port: settings.port,
    secure: true,
    auth: { user: settings.user, pass: settings.pass },
    logger: false,
    connectionTimeout: 20_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
  let imported = 0;
  let note = "";
  try {
    await client.connect();
    const lock = await client.getMailboxLock("INBOX");
    try {
      if (!mailboxMatches(book, settings.host, settings.user)) {
        const status = await client.status("INBOX", { uidNext: true });
        const uid = openingUid(status && status.uidNext ? status.uidNext : 1);
        note = `The mailbox is connected. Mail already sitting in the inbox was left there. Send a new message to ${settings.user}, then check again.`;
        await changeEmailBook((current) => {
          current.mailboxReady = true;
          current.mailboxUid = uid;
          current.mailboxHost = settings.host;
          current.mailboxUser = settings.user;
          current.mailboxNote = note;
          current.mailboxCheckedAt = at;
          return { book: current, result: null };
        });
        return { ok: true as const, imported: 0, note };
      }
      const found: { uid: number; source: Buffer }[] = [];
      for await (const message of client.fetch(`${book.mailboxUid + 1}:*`, { uid: true, source: true }, { uid: true })) {
        if (!message.uid || message.uid <= book.mailboxUid || !message.source) continue;
        found.push({ uid: message.uid, source: message.source.length > 2_000_000 ? Buffer.alloc(0) : message.source });
        if (found.length >= 15) break;
      }
      const wanted = new Set(freshUids(book.mailboxUid, found.map((item) => item.uid)));
      let highest = book.mailboxUid;
      for (const item of found.filter((row) => wanted.has(row.uid))) {
        highest = Math.max(highest, item.uid);
        if (item.source.length === 0) continue;
        const parsed = await simpleParser(item.source);
        const from = parsed.from?.value?.[0]?.address?.trim() ?? "";
        if (!from || from.toLowerCase() === settings.user.toLowerCase()) continue;
        const references = Array.isArray(parsed.references) ? parsed.references.join(" ") : (parsed.references ?? "");
        const routed = await routeEnquiryMailboxMail({
          from,
          subject: parsed.subject ?? "",
          text: parsed.text ?? "",
          attachments: parsed.attachments.flatMap((file) => file.filename && file.content ? [{ filename: file.filename, content: file.content, contentType: file.contentType || "application/octet-stream" }] : []),
        }).catch(() => ({ handled: false as const }));
        if (routed.handled) {
          imported += 1;
          continue;
        }
        const saved = await changeEmailBook((current) => ({
          book: current,
          result: ingestEnquiry(current, {
            idempotencyKey: parsed.messageId || `imap-${item.uid}`,
            providerMessageId: parsed.messageId || `imap-${item.uid}`,
            inReplyTo: typeof parsed.inReplyTo === "string" ? parsed.inReplyTo : "",
            references,
            from,
            fromName: parsed.from?.value?.[0]?.name ?? "",
            company: "",
            to: settings.user,
            cc: "",
            subject: parsed.subject ?? "",
            text: parsed.text ?? "",
            html: typeof parsed.html === "string" ? parsed.html : "",
            receivedAt: parsed.date?.toISOString() || at,
            attachmentNames: parsed.attachments.map((file) => file.filename).filter((name): name is string => Boolean(name)),
          }),
        }));
        if (saved.outcome === "created" || saved.outcome === "matched" || saved.outcome === "needs_review") imported += 1;
      }
      note = imported === 0 ? "No new mail." : imported === 1 ? "1 new message is on the desk." : `${imported} new messages are on the desk.`;
      await changeEmailBook((current) => {
        current.mailboxUid = Math.max(current.mailboxUid, highest);
        current.mailboxReady = true;
        current.mailboxHost = settings.host;
        current.mailboxUser = settings.user;
        current.mailboxNote = note;
        current.mailboxCheckedAt = at;
        return { book: current, result: null };
      });
    } finally {
      lock.release();
    }
  } catch (error) {
    logMailboxError(error);
    note = safeError(error);
    await changeEmailBook((current) => {
      current.mailboxNote = note;
      current.mailboxCheckedAt = at;
      return { book: current, result: null };
    });
    return { ok: false as const, imported: 0, note };
  } finally {
    await client.logout().catch(() => undefined);
  }
  return { ok: true as const, imported, note };
}
