import "server-only";

import { forgetAnalysisReads } from "@/lib/analysis-reads/store";
import { recordBillingAudit, sendBillingEmail } from "@/lib/billing/audit";
import { cancelForAccountDeletion } from "@/lib/billing/stripe";
import { isMissingTable } from "@/lib/data/db";
import { createAdminClient } from "@/lib/supabase/admin";

/** Member-owned rows. Trade contracts stay; these are the account's own records. */
const BY_USER = [
  "freight_calc_logs",
  "netback_calc_logs",
  "nitrogen_reports",
  "community_call_registrations",
  "member_alerts",
  "member_prefs",
  "membership_requests",
  "telex_reads",
  "aquibot_sessions",
  "aquibot_usage",
  "zero_waitlist",
  "zero_registrations",
  "calculation_logs",
] as const;

const BY_EMAIL = ["desk_inbox", "zero_waitlist", "membership_requests", "nitrogen_reports", "member_alerts", "member_prefs", "community_call_registrations", "telex_reads"] as const;

async function drop(table: string, column: string, value: string) {
  const db = createAdminClient();
  if (!db || !value) return;
  const { error } = await db.from(table).delete().eq(column, value);
  if (error && !isMissingTable(error)) console.error(`[account] delete ${table}`, error.code ?? "", error.message);
}

/** Cancels billing, removes the member's records, then deletes the login. */
export async function deleteMemberAccount(userId: string, email: string) {
  const db = createAdminClient();
  if (!db) throw new Error("Account deletion is not available right now. Try again in a moment.");
  await cancelForAccountDeletion(userId);
  const address = email.trim().toLowerCase();
  await sendBillingEmail({
    to: address,
    kind: "billing-deleted",
    subject: "Your Aquifert account has been deleted",
    text: "Your Aquifert login has been deleted and any AQ Flow or AQ Zero subscription was cancelled immediately. Invoice records are kept for tax without your profile. You cannot sign in with this account again.",
  });
  await recordBillingAudit({ userId, email: address, action: "account.deleted", detail: "Subscriptions cancelled, then the login was removed." });
  await Promise.all([...BY_USER.map((table) => drop(table, "user_id", userId)), ...BY_EMAIL.map((table) => drop(table, "email", address))]);
  await forgetAnalysisReads(userId).catch((error) => console.error("[account] analysis reads", error instanceof Error ? error.message : error));
  await drop("notifications", "userId", userId);
  await drop("users", "id", userId);
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error && !/not found/i.test(error.message)) throw new Error(error.message);
}
