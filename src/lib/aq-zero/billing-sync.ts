import "server-only";

import { dataClient, isMissingTable } from "@/lib/data/db";

export type AqzBillingStatus = "none" | "active" | "past_due" | "canceled" | "incomplete";

/** Records the AQ Zero subscription status. A missing column must not block the existing Stripe grant. */
export async function rememberAqZeroBilling(userId: string, status: AqzBillingStatus, periodEnd: string | null) {
  const db = dataClient();
  if (!db || !userId || userId === "demo") return;
  const patch: Record<string, unknown> = { aqz_subscription_status: status, aqz_current_period_end: periodEnd };
  if (status === "active") patch.aqz_subscribed_at = new Date().toISOString();
  const { error } = await db.from("profiles").update(patch).eq("id", userId);
  if (!error) return;
  if (isMissingTable(error) || /aqz_subscription_status|schema cache|column/i.test(error.message)) return;
  console.error("[aq-zero] billing status", error.code ?? "", error.message);
}
