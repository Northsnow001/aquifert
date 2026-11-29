import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { sendEmail, type MailKind } from "@/lib/mailer";

export async function recordBillingAudit(input: { userId: string | null; email: string; action: string; detail: string }) {
  const db = createAdminClient();
  if (!db) return;
  const { error } = await db.from("billing_audit").insert({
    user_id: input.userId,
    email: input.email,
    action: input.action,
    detail: input.detail,
  });
  if (error) console.error("[billing] audit", error.code ?? "", error.message);
}

export async function sendBillingEmail(input: { to: string; kind: MailKind; subject: string; text: string }) {
  if (!input.to.includes("@")) return;
  try {
    const { delivery } = await getDeskSettings();
    const html = `<p>${input.text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll("\n", "<br/>")}</p>`;
    await sendEmail({ kind: input.kind, to: input.to, subject: input.subject, text: input.text, html }, delivery);
  } catch (error) {
    console.error("[billing] email", error);
  }
}

export async function claimWebhookEvent(id: string, type: string) {
  const db = createAdminClient();
  if (!db) return "ok" as const;
  const { error } = await db.from("billing_events").insert({ id, type });
  if (!error) return "ok" as const;
  if (error.code === "23505") return "duplicate" as const;
  if (/billing_events|schema cache|relation/i.test(error.message)) return "ok" as const;
  console.error("[billing] webhook event", error.code ?? "", error.message);
  return "ok" as const;
}
