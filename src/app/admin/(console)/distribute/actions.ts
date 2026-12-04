"use server";

import { isAdminUser } from "@/lib/admin-access";
import { getAqModules } from "@/lib/aq-modules/store";
import { telexHeadline } from "@/lib/content-types";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { WEEKLY_REPORT_TITLE, distributeEmail } from "@/lib/email/distribute";
import { getHubContent } from "@/lib/hub-content";
import { sendEmail, deliveryStatus } from "@/lib/mailer";
import { getSession } from "@/lib/session";
import type { ShareKind } from "@/lib/share-links";
import { listTradeBuyers } from "@/lib/trade/store";

export type MailBuyer = { id: string; name: string; company: string; email: string };

export type BuyerMailDraft =
  | { ok: true; buyers: MailBuyer[]; subject: string; body: string }
  | { ok: false; message: string };

export type BuyerMailSendResult =
  | { ok: true; sent: number; failed: number; held: number; recipients: number }
  | { ok: false; message: string };

async function requireAdmin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return null;
  return user;
}

export async function prepareBuyerMailAction(input: { kind: ShareKind; key: string }): Promise<BuyerMailDraft> {
  if (!(await requireAdmin())) return { ok: false, message: "Sign in as an admin to send this." };
  const article = await loadArticle(input.kind, input.key.trim());
  if (!article) return { ok: false, message: "Publish the article before sending it." };
  let buyers: MailBuyer[] = [];
  try {
    buyers = await buyerRecipients();
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The buyer list could not be loaded." };
  }
  if (!buyers.length) return { ok: false, message: "No buyers with an email address are on the buyer list." };
  return { ok: true, buyers, subject: WEEKLY_REPORT_TITLE, body: article.body };
}

export async function previewBuyerMailAction(input: { kind: ShareKind; key: string; subject: string; body: string }): Promise<{ ok: true; html: string } | { ok: false; message: string }> {
  if (!(await requireAdmin())) return { ok: false, message: "Sign in as an admin to preview this." };
  const article = await loadArticle(input.kind, input.key.trim());
  if (!article) return { ok: false, message: "Publish the article before previewing the email." };
  const settings = await getDeskSettings();
  const email = distributeEmail({
    kind: article.kind,
    key: article.key,
    subject: clip(input.subject, 180) || WEEKLY_REPORT_TITLE,
    body: clip(input.body, 20_000),
    name: "Buyer",
    deskEmail: settings.delivery.replyTo,
  });
  return { ok: true, html: email.html };
}

export async function sendBuyerMailAction(input: { kind: ShareKind; key: string; buyerIds: string[]; subject: string; body: string }): Promise<BuyerMailSendResult> {
  if (!(await requireAdmin())) return { ok: false, message: "Sign in as an admin to send this." };
  const article = await loadArticle(input.kind, input.key.trim());
  if (!article) return { ok: false, message: "Publish the article before sending it." };

  const status = deliveryStatus();
  if (!status.connected || !status.from) {
    return { ok: false, message: "Nothing was sent. Aquifert mail is not connected. Set EMAIL_FROM and the mail provider, then try again." };
  }

  const wanted = new Set(input.buyerIds.map((id) => id.trim()).filter(Boolean));
  if (!wanted.size) return { ok: false, message: "Choose at least one buyer." };
  let buyers: MailBuyer[] = [];
  try {
    buyers = (await buyerRecipients()).filter((buyer) => wanted.has(buyer.id));
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The buyer list could not be loaded." };
  }
  if (!buyers.length) return { ok: false, message: "None of the selected buyers have an email address." };

  const settings = await getDeskSettings();
  const subject = clip(input.subject, 180) || WEEKLY_REPORT_TITLE;
  const body = clip(input.body, 20_000);
  let sent = 0;
  let failed = 0;
  let held = 0;
  const queue = [...buyers];
  const workers = Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const buyer = queue.shift();
      if (!buyer) return;
      const email = distributeEmail({ kind: article.kind, key: article.key, subject, body, name: buyer.name, deskEmail: settings.delivery.replyTo });
      const result = await sendEmail({ kind: "member-broadcast", to: buyer.email, ...email }, settings.delivery);
      if (result.status === "sent") sent += 1;
      else if (result.status === "failed") failed += 1;
      else held += 1;
    }
  });
  await Promise.all(workers);
  return { ok: true, sent, failed, held, recipients: buyers.length };
}

async function buyerRecipients(): Promise<MailBuyer[]> {
  const rows = await listTradeBuyers();
  const seen = new Set<string>();
  const buyers: MailBuyer[] = [];
  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    if (!email.includes("@") || seen.has(email)) continue;
    seen.add(email);
    buyers.push({
      id: row.id,
      name: row.contactName.trim() || row.companyName.trim() || email,
      company: row.companyName.trim(),
      email,
    });
  }
  return buyers.sort((a, b) => a.name.localeCompare(b.name));
}

async function loadArticle(kind: ShareKind, key: string): Promise<{ kind: ShareKind; key: string; title: string; body: string } | null> {
  if (!key) return null;
  if (kind === "telex") {
    const item = (await getHubContent()).telex.find((entry) => entry.id === key);
    if (!item || item.status !== "published") return null;
    const title = telexHeadline(item);
    const text = item.paragraphs.join("\n\n").trim();
    return { kind, key, title, body: text.startsWith(title) ? text : `${title}\n\n${text}`.trim() };
  }
  const note = (await getAqModules()).analysis.find((entry) => entry.slug === key);
  if (!note || note.status !== "published") return null;
  const title = note.title.trim() || "AQ View";
  const text = note.body.trim();
  return { kind, key, title, body: text.startsWith(title) ? text : `${title}\n\n${text}`.trim() };
}

function clip(value: string, max: number) {
  return value.trim().slice(0, max);
}
