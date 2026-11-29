import { TIER_LABEL } from "@/lib/aq-modules/membership";
import type { BillingOffer } from "@/lib/billing/catalog";

/** Stripe amounts for these currencies are already in the major unit. */
const ZERO_DECIMAL = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"]);

export type InvoiceStatus = "paid" | "open" | "void" | "uncollectible" | "draft";

export type InvoiceView = {
  id: string;
  number: string;
  created: string;
  periodStart: string;
  periodEnd: string;
  currency: string;
  total: number;
  status: InvoiceStatus;
  description: string;
  product: string;
  hostedUrl: string | null;
  pdfUrl: string | null;
};

export type SubscriptionView = {
  id: string;
  offer: BillingOffer | null;
  name: string;
  status: "active" | "trialing" | "past_due" | "canceled" | "other";
  cancelAtPeriodEnd: boolean;
  periodStart: string | null;
  periodEnd: string | null;
  canceledAt: string | null;
  amount: number | null;
  currency: string;
  interval: string | null;
  invoice: InvoiceView | null;
};

export type BillingView = {
  configured: boolean;
  unavailable: boolean;
  subscription: SubscriptionView | null;
  subscriptions: SubscriptionView[];
  invoices: InvoiceView[];
};

export const BILLING_EMPTY: BillingView = { configured: true, unavailable: false, subscription: null, subscriptions: [], invoices: [] };

/** UK date and time from a real ISO timestamp. Europe/London, never a fixed day. */
export function londonWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  }).format(date);
}

export function formatMoney(amount: number, currency: string) {
  const code = currency.toLowerCase();
  const major = ZERO_DECIMAL.has(code) ? amount : amount / 100;
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: code.toUpperCase() }).format(major);
}

export function unixIso(seconds: number) {
  return new Date(seconds * 1000).toISOString();
}

export function offerName(offer: BillingOffer | null, fallback = "Subscription") {
  if (offer === "analytics") return "AQ Analytics";
  if (offer === "sprout" || offer === "harvest" || offer === "scale") return TIER_LABEL[offer];
  return fallback;
}

export function intervalLabel(interval: string | null) {
  if (interval === "month") return "per month";
  if (interval === "year") return "per year";
  if (interval === "week") return "per week";
  if (interval === "day") return "per day";
  return null;
}

export function invoiceStatusLabel(status: InvoiceStatus) {
  if (status === "paid") return "Paid";
  if (status === "open") return "Due";
  if (status === "void") return "Void";
  if (status === "uncollectible") return "Uncollectible";
  return "Draft";
}

export function reasonLabel(reason: string | null) {
  if (reason === "subscription_create") return "Subscription started";
  if (reason === "subscription_cycle") return "Renewal";
  if (reason === "subscription_update") return "Plan change";
  if (reason === "subscription_threshold") return "Usage invoice";
  return "Invoice";
}
