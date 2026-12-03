"use server";

import { isAdminUser } from "@/lib/admin-access";
import { getAqModules } from "@/lib/aq-modules/store";
import { telexHeadline } from "@/lib/content-types";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { distributeEmail } from "@/lib/email/distribute";
import { getHubContent } from "@/lib/hub-content";
import { sendEmail, deliveryStatus } from "@/lib/mailer";
import { listMembers } from "@/lib/members";
import { getSession } from "@/lib/session";
import type { ShareKind } from "@/lib/share-links";

export type DistributeResult = { ok: true; sent: number; failed: number; held: number; recipients: number } | { ok: false; message: string };

export async function distributeArticleAction(input: { kind: ShareKind; key: string }): Promise<DistributeResult> {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return { ok: false, message: "Sign in as an admin to send this." };

  const article = await loadArticle(input.kind, input.key.trim());
  if (!article) return { ok: false, message: "Publish the article before sending it." };

  const status = deliveryStatus();
  if (!status.connected || !status.from) {
    return { ok: false, message: "Nothing was sent. Aquifert mail is not connected. Set EMAIL_FROM and the mail provider, then try again." };
  }

  const list = await listMembers();
  if (!list.available) return { ok: false, message: list.reason };
  const recipients = list.members.filter((member, index, all) => member.email && !member.banned && all.findIndex((item) => item.email === member.email) === index);
  if (!recipients.length) return { ok: false, message: "There are no member email addresses to send to." };

  const settings = await getDeskSettings();
  let sent = 0;
  let failed = 0;
  let held = 0;
  const queue = [...recipients];
  const workers = Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const member = queue.shift();
      if (!member) return;
      const email = distributeEmail({ ...article, name: member.name, deskEmail: settings.delivery.replyTo });
      const result = await sendEmail({ kind: "member-broadcast", to: member.email, ...email }, settings.delivery);
      if (result.status === "sent") sent += 1;
      else if (result.status === "failed") failed += 1;
      else held += 1;
    }
  });
  await Promise.all(workers);
  return { ok: true, sent, failed, held, recipients: recipients.length };
}

async function loadArticle(kind: ShareKind, key: string): Promise<{ kind: ShareKind; key: string; title: string; body: string } | null> {
  if (!key) return null;
  if (kind === "telex") {
    const item = (await getHubContent()).telex.find((entry) => entry.id === key);
    if (!item || item.status !== "published") return null;
    return { kind, key, title: telexHeadline(item), body: item.paragraphs.join("\n\n") };
  }
  const note = (await getAqModules()).analysis.find((entry) => entry.slug === key);
  if (!note || note.status !== "published") return null;
  return { kind, key, title: note.title.trim() || "AQ View", body: note.body };
}
