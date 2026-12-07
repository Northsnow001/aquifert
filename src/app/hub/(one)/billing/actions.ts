"use server";

import { redirect } from "next/navigation";
import { BillingError, beginCheckout, beginPortal, cancelSubscriptionNow, keepSubscription } from "@/lib/billing/stripe";
import { recordBillingAudit, sendBillingEmail } from "@/lib/billing/audit";
import { isAdminUser } from "@/lib/admin-access";
import { checkoutCancelPath, isBillingOffer } from "@/lib/billing/catalog";
import { getSession } from "@/lib/session";

function redirectError(error: unknown) {
  return typeof error === "object" && error !== null && "digest" in error && String((error as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT");
}

/** Sends the member to Stripe Checkout for AQ Analytics or an AQ Zero tier. */
export async function startCheckout(form: FormData) {
  const raw = String(form.get("offer") ?? "");
  const offer = isBillingOffer(raw) ? raw : null;
  const back = offer ? checkoutCancelPath(offer) : "/hub/account/membership";
  const user = await getSession();
  if (!user) redirect(`/login?redirect_to=${encodeURIComponent(back)}`);
  if (!offer) redirect("/hub/account/membership?billing=invalid");
  if (offer !== "analytics" && !isAdminUser(user)) redirect("/hub/contact?topic=AQ%20Zero");
  try {
    const url = await beginCheckout(user, offer);
    redirect(url);
  } catch (error) {
    if (redirectError(error)) throw error;
    const code = error instanceof BillingError ? error.code : "stripe";
    redirect(`${back}?billing=${code}`);
  }
}

function subscriptionId(form: FormData) {
  const id = String(form.get("subscription") ?? "");
  return id.startsWith("sub_") ? id : "";
}

const recentCancels = new Map<string, number[]>();

function limited(userId: string) {
  const now = Date.now();
  const stamps = (recentCancels.get(userId) ?? []).filter((stamp) => now - stamp < 60 * 60 * 1000);
  if (stamps.length >= 5) return true;
  stamps.push(now);
  recentCancels.set(userId, stamps);
  return false;
}

/** Cancels one subscription immediately in Stripe and removes that product's access. */
export async function cancelSubscription(form: FormData) {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/account/billing");
  const id = subscriptionId(form);
  if (form.get("confirm") !== "yes" || !id) redirect("/hub/account/billing?billing=confirm");
  if (limited(user.id)) redirect("/hub/account/billing?billing=rate");
  try {
    const result = await cancelSubscriptionNow(user.id, id);
    await recordBillingAudit({ userId: user.id, email: user.email, action: "subscription.canceled", detail: `${result.name} ${id} at ${result.canceledAt}` });
    await sendBillingEmail({
      to: user.email,
      kind: "billing-cancelled",
      subject: `${result.name} is cancelled`,
      text: `Your ${result.name} subscription was cancelled on ${result.canceledAt}. Access ended immediately. AQ ONE stays on the account, and you can subscribe again from the plan page.`,
    });
    redirect(`/hub/account/billing?billing=cancelled&at=${encodeURIComponent(result.canceledAt)}`);
  } catch (error) {
    if (redirectError(error)) throw error;
    redirect("/hub/account/billing?billing=stripe");
  }
}

/** Keeps a subscription that was set to end, while the paid period is still running. */
export async function resumeSubscription(form: FormData) {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/account/billing");
  const id = subscriptionId(form);
  if (!id) redirect("/hub/account/billing?billing=stripe");
  try {
    await keepSubscription(user.id, id);
  } catch (error) {
    if (redirectError(error)) throw error;
    redirect("/hub/account/billing?billing=stripe");
  }
  redirect("/hub/account/billing?billing=kept");
}

/** Opens Stripe's customer portal so the member can update the card. */
export async function openBillingPortal() {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/account/billing");
  try {
    redirect(await beginPortal(user.id));
  } catch (error) {
    if (redirectError(error)) throw error;
    redirect("/hub/account/billing?billing=portal");
  }
}
