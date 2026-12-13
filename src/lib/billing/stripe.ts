import "server-only";

import { headers } from "next/headers";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SessionUser } from "@/lib/session-shared";
import { assignedPlanFromMetadata, planKeptByAdmin } from "@/lib/billing/assigned-plan";
import { checkoutCancelPath, isBillingOffer, offerAccess, offerForPrice, priceIdFor, productHome, type BillingOffer } from "@/lib/billing/catalog";
import { BILLING_EMPTY, offerName, reasonLabel, unixIso, type BillingView, type InvoiceStatus, type InvoiceView, type SubscriptionView } from "@/lib/billing/view";

export class BillingError extends Error {
  constructor(public code: "missing_key" | "missing_price" | "stripe" | "forbidden" | "incomplete" | "portal") {
    super(code);
  }
}

type BillingRow = {
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
};

function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new BillingError("missing_key");
  return new Stripe(key);
}

async function origin() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const proto = requestHeaders.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  if (host) return `${proto}://${host}`;
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function invoiceSubscriptionId(invoice: Stripe.Invoice) {
  const value = (invoice as Stripe.Invoice & { subscription?: string | { id?: string } | null }).subscription;
  if (!value) return null;
  return typeof value === "string" ? value : value.id ?? null;
}

function customerIdOf(customer: string | Stripe.Customer | Stripe.DeletedCustomer | null) {
  if (!customer) return null;
  return typeof customer === "string" ? customer : customer.id;
}

async function billingRow(userId: string): Promise<BillingRow | null> {
  const db = createAdminClient();
  if (!db) throw new BillingError("stripe");
  const { data, error } = await db.from("profiles").select("stripe_customer_id, stripe_subscription_id").eq("id", userId).maybeSingle();
  if (error) throw new BillingError("stripe");
  return data;
}

/** Opens the membership as soon as Stripe has an active subscription. Safe to call from the return page and the webhook. */
export async function grantSubscription(input: { userId: string; offer: BillingOffer; customerId: string; subscriptionId: string; periodEnd?: string | null }) {
  const db = createAdminClient();
  if (!db) throw new BillingError("stripe");
  const { error } = await db.from("profiles").update({ stripe_customer_id: input.customerId, stripe_subscription_id: input.subscriptionId }).eq("id", input.userId);
  if (error) throw new BillingError("stripe");
  await syncCustomerAccess(input.customerId, input.periodEnd ?? null);
}

function offerOf(subscription: Stripe.Subscription): BillingOffer | null {
  const priceId = subscription.items.data[0]?.price.id;
  const fromMeta = subscription.metadata?.offer;
  return (isBillingOffer(fromMeta) ? fromMeta : null) ?? (priceId ? offerForPrice(priceId) : null);
}

/** Rewrites the profile from the customer's active Stripe subscriptions. past_due does not keep access. */
export async function syncCustomerAccess(customerId: string, periodEnd: string | null = null) {
  const stripe = stripeClient();
  const db = createAdminClient();
  if (!db) throw new BillingError("stripe");
  const active = await stripe.subscriptions.list({ customer: customerId, status: "active", limit: 20 });
  const offers = active.data.map(offerOf).filter((offer): offer is BillingOffer => Boolean(offer));
  const zero = offers.find((offer) => offer !== "analytics") ?? null;
  const analytics = offers.includes("analytics");
  const stripePlan = zero ? "enterprise" : analytics ? "growth" : "core";
  const { data: holder } = await db.from("profiles").select("id").eq("stripe_customer_id", customerId).maybeSingle();
  let assigned = null as ReturnType<typeof assignedPlanFromMetadata>;
  if (holder?.id) {
    const { data: account } = await db.auth.admin.getUserById(holder.id);
    assigned = assignedPlanFromMetadata(account.user?.user_metadata);
  }
  const plan = planKeptByAdmin(stripePlan, assigned);
  const tier = plan === "enterprise" && zero ? offerAccess(zero).tier : null;
  const { data: profile, error } = await db
    .from("profiles")
    .update({ plan, membership_tier: tier, stripe_subscription_id: active.data[0]?.id ?? null })
    .eq("stripe_customer_id", customerId)
    .select("id")
    .maybeSingle();
  if (error) throw new BillingError("stripe");
  if (profile?.id) {
    const { rememberAqZeroBilling } = await import("@/lib/aq-zero/billing-sync");
    const status = assigned ? (plan === "enterprise" ? "active" : "none") : zero ? "active" : "canceled";
    await rememberAqZeroBilling(profile.id, status, plan === "enterprise" ? periodEnd : null);
  }
}

/** Drops a cancelled subscription back to whatever other active subscription remains. */
export async function revokeIfIdle(customerId: string) {
  await syncCustomerAccess(customerId, null);
}

export async function beginCheckout(user: SessionUser, offer: BillingOffer) {
  const price = priceIdFor(offer);
  if (!price) throw new BillingError("missing_price");
  const stripe = stripeClient();
  const row = await billingRow(user.id);
  const site = await origin();
  const metadata = { userId: user.id, offer };
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    client_reference_id: user.id,
    ...(row?.stripe_customer_id ? { customer: row.stripe_customer_id } : { customer_email: user.email }),
    line_items: [{ price, quantity: 1 }],
    allow_promotion_codes: true,
    metadata,
    subscription_data: { metadata },
    success_url: `${site}/hub/billing/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}${checkoutCancelPath(offer)}`,
  });
  if (!session.url) throw new BillingError("stripe");
  return session.url;
}

/** Confirms a Checkout Session belongs to this member and opens the product. */
export async function fulfillCheckoutSession(userId: string, sessionId: string) {
  const stripe = stripeClient();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.client_reference_id !== userId) throw new BillingError("forbidden");
  if (session.status !== "complete") throw new BillingError("incomplete");
  const offer = session.metadata?.offer;
  const customerId = customerIdOf(session.customer);
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  if (!isBillingOffer(offer) || !customerId || !subscriptionId) throw new BillingError("incomplete");
  await grantSubscription({ userId, offer, customerId, subscriptionId });
  return productHome(offer);
}

export async function applySubscriptionEvent(subscription: Stripe.Subscription) {
  const customerId = customerIdOf(subscription.customer);
  if (!customerId) return;
  const periodEnd = periodBound(subscription, "current_period_end");
  const offer = offerOf(subscription);
  const userId = subscription.metadata?.userId;
  const alive = subscription.status === "active" || subscription.status === "trialing";
  if (!alive) {
    if (subscription.status === "past_due" && userId && offer && offer !== "analytics") {
      const { rememberAqZeroBilling } = await import("@/lib/aq-zero/billing-sync");
      await rememberAqZeroBilling(userId, "past_due", periodEnd);
    }
    if (subscription.status === "canceled" || subscription.status === "unpaid" || subscription.status === "incomplete_expired" || subscription.status === "past_due") {
      await syncCustomerAccess(customerId, periodEnd);
    }
    return;
  }
  if (!offer || !userId) return;
  await grantSubscription({ userId, offer, customerId, subscriptionId: subscription.id, periodEnd });
}

const LIVE = new Set(["active", "trialing", "past_due"]);

function asInvoiceStatus(status: string | null): InvoiceStatus {
  if (status === "paid" || status === "open" || status === "void" || status === "uncollectible" || status === "draft") return status;
  return "draft";
}

function periodBound(subscription: Stripe.Subscription, key: "current_period_start" | "current_period_end") {
  const item = subscription.items.data[0] as { current_period_start?: number; current_period_end?: number } | undefined;
  const own = subscription as Stripe.Subscription & { current_period_start?: number; current_period_end?: number };
  const seconds = item?.[key] ?? own[key];
  return typeof seconds === "number" ? unixIso(seconds) : null;
}

function mapInvoice(invoice: Stripe.Invoice, product = "Subscription"): InvoiceView {
  const line = invoice.lines?.data?.[0]?.description?.trim();
  return {
    id: invoice.id,
    number: invoice.number ?? invoice.id,
    created: unixIso(invoice.created),
    periodStart: unixIso(invoice.period_start),
    periodEnd: unixIso(invoice.period_end),
    currency: invoice.currency,
    total: invoice.total,
    status: asInvoiceStatus(invoice.status),
    description: line || reasonLabel(invoice.billing_reason),
    product,
    hostedUrl: invoice.hosted_invoice_url ?? null,
    pdfUrl: invoice.invoice_pdf ?? null,
  };
}

function subscriptionStatus(status: string): SubscriptionView["status"] {
  if (status === "active" || status === "trialing" || status === "past_due" || status === "canceled") return status;
  return "other";
}

function mapSubscription(subscription: Stripe.Subscription, invoices: InvoiceView[]): SubscriptionView {
  const item = subscription.items.data[0];
  const price = item?.price;
  const offer = offerOf(subscription);
  const latestId = typeof subscription.latest_invoice === "string" ? subscription.latest_invoice : subscription.latest_invoice?.id;
  const latest = (latestId ? invoices.find((invoice) => invoice.id === latestId) : null) ?? (subscription.latest_invoice && typeof subscription.latest_invoice !== "string" ? mapInvoice(subscription.latest_invoice, offerName(offer)) : null);
  return {
    id: subscription.id,
    offer,
    name: offerName(offer, price?.nickname || "Subscription"),
    status: subscriptionStatus(subscription.status),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    periodStart: periodBound(subscription, "current_period_start"),
    periodEnd: periodBound(subscription, "current_period_end"),
    canceledAt: subscription.canceled_at ? unixIso(subscription.canceled_at) : null,
    amount: price?.unit_amount ?? null,
    currency: price?.currency ?? subscription.currency,
    interval: price?.recurring?.interval ?? null,
    invoice: latest && latest.status !== "draft" ? latest : null,
  };
}

/** The member's subscription invoice and the invoices Stripe has issued for that customer. */
export async function memberBilling(userId: string): Promise<BillingView> {
  let stripe: Stripe;
  try {
    stripe = stripeClient();
  } catch (error) {
    if (error instanceof BillingError && error.code === "missing_key") return { ...BILLING_EMPTY, configured: false };
    return { ...BILLING_EMPTY, unavailable: true };
  }
  try {
    const row = await billingRow(userId);
    if (!row?.stripe_customer_id) return BILLING_EMPTY;
    const [listed, listedSubs] = await Promise.all([
      stripe.invoices.list({ customer: row.stripe_customer_id, limit: 100 }),
      stripe.subscriptions.list({ customer: row.stripe_customer_id, status: "all", limit: 20, expand: ["data.latest_invoice"] }),
    ]);
    const subscriptions = listedSubs.data.map((subscription) => mapSubscription(subscription, [])).sort((a, b) => (b.periodStart ?? "").localeCompare(a.periodStart ?? ""));
    const productFor = new Map(subscriptions.map((subscription) => [subscription.id, subscription.name]));
    const invoices = listed.data
      .map((invoice) => {
        const subscriptionId = invoiceSubscriptionId(invoice);
        return mapInvoice(invoice, subscriptionId ? productFor.get(subscriptionId) ?? "Subscription" : "Subscription");
      })
      .filter((invoice) => invoice.status !== "draft");
    const subscription = subscriptions.find((item) => item.status === "active" || item.status === "past_due" || item.status === "trialing") ?? null;
    return { configured: true, unavailable: false, subscription, subscriptions, invoices };
  } catch {
    return { ...BILLING_EMPTY, unavailable: true };
  }
}

async function ownedByMember(userId: string, subscriptionId: string) {
  const stripe = stripeClient();
  const row = await billingRow(userId);
  if (!row?.stripe_customer_id || !subscriptionId.startsWith("sub_")) throw new BillingError("forbidden");
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  if (customerIdOf(subscription.customer) !== row.stripe_customer_id) throw new BillingError("forbidden");
  if (!LIVE.has(subscription.status)) throw new BillingError("incomplete");
  return { stripe, subscription };
}

/** Stops every live subscription before the login is removed. A Stripe failure stops the deletion. */
export async function cancelForAccountDeletion(userId: string) {
  const stripe = stripeClient();
  const row = await billingRow(userId);
  if (!row?.stripe_customer_id) return;
  const listed = await stripe.subscriptions.list({ customer: row.stripe_customer_id, status: "all", limit: 20 });
  const live = listed.data.filter((subscription) => LIVE.has(subscription.status));
  await Promise.all(live.map((subscription) => stripe.subscriptions.cancel(subscription.id, { prorate: false, invoice_now: false })));
  if (live.length) await syncCustomerAccess(row.stripe_customer_id, null);
}

/** Cancels immediately. Stripe does not credit unused time unless prorate is set, and it is not. */
export async function cancelSubscriptionNow(userId: string, subscriptionId: string) {
  const { stripe, subscription } = await ownedByMember(userId, subscriptionId);
  const canceled = await stripe.subscriptions.cancel(subscription.id, { prorate: false, invoice_now: false });
  const customerId = customerIdOf(canceled.customer);
  if (customerId) await syncCustomerAccess(customerId, null);
  const when = canceled.canceled_at ? unixIso(canceled.canceled_at) : new Date().toISOString();
  return { canceledAt: when, name: offerName(offerOf(canceled)) };
}

/** Withdraws a cancellation that has not reached the end of the period. */
export async function keepSubscription(userId: string, subscriptionId: string) {
  const { stripe, subscription } = await ownedByMember(userId, subscriptionId);
  if (subscription.cancel_at_period_end) {
    await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: false });
  }
}

export async function beginPortal(userId: string) {
  const stripe = stripeClient();
  const row = await billingRow(userId);
  if (!row?.stripe_customer_id) throw new BillingError("portal");
  const site = await origin();
  const session = await stripe.billingPortal.sessions.create({
    customer: row.stripe_customer_id,
    return_url: `${site}/hub/account/billing`,
  });
  return session.url;
}
