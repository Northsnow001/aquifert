import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import { emptyBook, type EmailBook, type EnquiryStage } from "@/lib/email-enquiries/logic";

function bookOf(raw: unknown): EmailBook {
  const blank = emptyBook();
  if (!raw || typeof raw !== "object") return blank;
  const book = raw as Partial<EmailBook>;
  return {
    threads: Array.isArray(book.threads) ? book.threads : [],
    messages: Array.isArray(book.messages) ? book.messages : [],
    drafts: Array.isArray(book.drafts) ? book.drafts : [],
    audits: Array.isArray(book.audits) ? book.audits : [],
    keys: Array.isArray(book.keys) ? book.keys.filter((key) => typeof key === "string") : [],
    approvalMode: book.approvalMode === "auto" ? "auto" : "approve",
    stage: book.stage === "approval" || book.stage === "auto_low_risk" ? (book.stage as EnquiryStage) : "shadow",
    killSwitch: book.killSwitch === true,
    seq: typeof book.seq === "number" ? book.seq : 0,
    mailboxUid: typeof book.mailboxUid === "number" && book.mailboxUid > 0 ? book.mailboxUid : 0,
    mailboxReady: book.mailboxReady === true,
    mailboxHost: typeof book.mailboxHost === "string" ? book.mailboxHost : "",
    mailboxUser: typeof book.mailboxUser === "string" ? book.mailboxUser : "",
    mailboxNote: typeof book.mailboxNote === "string" ? book.mailboxNote : "",
    mailboxCheckedAt: typeof book.mailboxCheckedAt === "string" ? book.mailboxCheckedAt : "",
  };
}

export function readEmailBook() {
  return readDocument("email-enquiries").then(bookOf);
}

export async function changeEmailBook<T>(change: (book: EmailBook) => { book: EmailBook; result: T } | Promise<{ book: EmailBook; result: T }>) {
  let result = undefined as T;
  await updateDocument("email-enquiries", async (current) => {
    const next = await change(bookOf(current));
    result = next.result;
    return next.book;
  });
  return result;
}
