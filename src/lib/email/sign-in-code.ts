import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { DEFAULT_DESK_SETTINGS } from "@/lib/desk-settings/types";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { verificationCodeEmail } from "@/lib/email/templates";
import { sendEmail } from "@/lib/mailer";
import { friendlyAuthError } from "@/marketing/lib/auth-errors";
import { createAdminClient } from "@/lib/supabase/admin";

const PAGE = 1000;

/**
 * Emails a one-time code without asking Supabase to send mail.
 * generateLink only returns the code. Supabase's Magic Link template, the plain "Your sign-in link" message, is never used.
 */
export async function sendBrandedSignInCode(email: string, name?: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const db = createAdminClient();
  if (!db) return { ok: false, message: "The email could not be sent. The server is missing SUPABASE_SERVICE_ROLE_KEY." };

  const link = await db.auth.admin.generateLink({ type: "magiclink", email });
  const code = link.data?.properties?.email_otp?.trim();
  if (link.error || !code) {
    return { ok: false, message: friendlyAuthError(link.error?.message || "The email could not be sent.", "login") };
  }

  const stored = typeof link.data.user?.user_metadata?.name === "string" ? link.data.user.user_metadata.name : "";
  const message = verificationCodeEmail({ name: name?.trim() || stored, email, code });
  if (message.html.includes("ConfirmationURL") || message.html.includes(">Sign in<") || message.text.includes("Follow the link below")) {
    return { ok: false, message: "The email could not be sent." };
  }
  const delivery = await getDeskSettings()
    .then((settings) => settings.delivery)
    .catch(() => DEFAULT_DESK_SETTINGS.delivery);
  const sent = await sendEmail({ kind: "sign-in-code", to: email, subject: message.subject, html: message.html, text: message.text }, delivery);
  if (sent.status !== "sent") {
    console.error("[sign-in-code] branded code was not delivered", sent.status);
    return { ok: false, message: "The email could not be sent. Wait a minute and try again." };
  }
  return { ok: true };
}

export async function findAuthUserByEmail(db: SupabaseClient, email: string): Promise<{ user: User | null; error: string | null }> {
  const address = email.trim().toLowerCase();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: PAGE });
    if (error) return { user: null, error: error.message };
    const match = data.users.find((user) => user.email?.toLowerCase() === address);
    if (match) return { user: match, error: null };
    if (data.users.length < PAGE) break;
  }
  return { user: null, error: null };
}
