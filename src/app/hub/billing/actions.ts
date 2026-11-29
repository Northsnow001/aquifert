"use server";

import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { BillingError, beginCheckout, beginPortal, keepSubscription, scheduleCancellation } from "@/lib/billing/stripe";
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
  if (offer === "analytics" && !isAdminUser(user)) redirect(`${back}?billing=closed`);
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

/** Cancels AQ Analytics or AQ Zero at the end of the period already paid. */
export async function cancelSubscription(form: FormData) {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/account/billing");
  const id = subscriptionId(form);
  if (form.get("confirm") !== "yes" || !id) redirect("/hub/account/billing?billing=confirm");
  try {
    await scheduleCancellation(user.id, id);
  } catch (error) {
    if (redirectError(error)) throw error;
    redirect("/hub/account/billing?billing=stripe");
  }
  redirect("/hub/account/billing?billing=ending");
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
