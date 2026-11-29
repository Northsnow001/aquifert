import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Banknote, Building2, Clock, CreditCard, Download, ExternalLink, FileText, Mail, MessageSquare, Receipt, ShieldCheck } from "lucide-react";
import { btnPrimary, btnSecondary, noticeOk } from "@/components/app/form";
import { BillingNotice } from "@/components/hub/billing-notice";
import { ManageBillingForm } from "@/components/hub/subscribe-form";
import { AccountIntro, EmptyPanel, Panel, Tag, type TagTone } from "@/components/hub/kit";
import { longDay } from "@/components/hub/plans/shared";
import { cancelSubscription, resumeSubscription } from "@/app/hub/(one)/billing/actions";
import { getHubAccess } from "@/lib/aq-modules/access";
import { TIER_LABEL, isTier } from "@/lib/aq-modules/membership";
import { myMembershipRequests } from "@/lib/aq-modules/members";
import { PLAN_LABEL } from "@/lib/aq-modules/types";
import { memberBilling } from "@/lib/billing/stripe";
import { formatMoney, intervalLabel, invoiceStatusLabel, londonWhen, type InvoiceStatus, type InvoiceView } from "@/lib/billing/view";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Billing" };
export const dynamic = "force-dynamic";

const HOW = [
  { icon: Receipt, title: "Invoiced by Stripe", body: "AQ Analytics and AQ Zero are billed by Stripe. Each invoice is emailed, and the same invoice is listed here." },
  { icon: Banknote, title: "Ways to pay", body: "Pay by card on the Stripe checkout page. The membership opens as soon as the payment succeeds." },
  { icon: ShieldCheck, title: "Card details stay with Stripe", body: "Aquifert never sees or stores the card number. Update the card from the billing portal." },
  { icon: Building2, title: "Company and VAT details", body: "Tell billing your registered company name, address and VAT number and they appear on every invoice." },
];

const btnDanger =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-red-200 bg-white px-5 text-[15px] font-semibold text-danger no-underline transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-55";

function statusTone(status: InvoiceStatus): TagTone {
  if (status === "paid") return "green";
  if (status === "open") return "amber";
  if (status === "void" || status === "uncollectible") return "red";
  return "neutral";
}

function InvoiceLinks({ invoice, compact = false }: { invoice: InvoiceView; compact?: boolean }) {
  const cls = compact ? "text-[13.5px] font-semibold text-blue no-underline hover:underline" : btnSecondary;
  return (
    <div className="flex flex-wrap gap-2">
      {invoice.hostedUrl ? (
        <a href={invoice.hostedUrl} target="_blank" rel="noopener noreferrer" className={cls}>
          View invoice {compact ? null : <ExternalLink className="h-4 w-4" />}
        </a>
      ) : null}
      {invoice.pdfUrl ? (
        <a href={invoice.pdfUrl} target="_blank" rel="noopener noreferrer" className={cls}>
          Download PDF {compact ? null : <Download className="h-4 w-4" />}
        </a>
      ) : null}
    </div>
  );
}

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ billing?: string; at?: string; product?: string; status?: string }> }) {
  const { billing, at, product, status } = await searchParams;
  const { user, admin } = await getHubAccess();
  const supabase = await createClient();
  const [requests, view, profile] = await Promise.all([
    myMembershipRequests(user),
    memberBilling(user.id),
    supabase ? supabase.from("profiles").select("membership_tier").eq("id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const open = [...requests].sort((a, b) => b.at.localeCompare(a.at)).find((item) => item.status !== "done");
  const address = [user.address1, user.address2, user.city, user.country].map((line) => line?.trim()).filter(Boolean);
  const tier = isTier(profile.data?.membership_tier) ? profile.data.membership_tier : null;
  const subscription = view.subscription;
  const planName = subscription?.name ?? (tier ? TIER_LABEL[tier] : PLAN_LABEL[user.plan]);
  const paid = user.plan === "growth" || user.plan === "enterprise" || Boolean(subscription && subscription.status !== "canceled");
  const every = intervalLabel(subscription?.interval ?? null);
  const ends = subscription?.periodEnd ? longDay(subscription.periodEnd) : null;
  const cancelledAt = at ? londonWhen(at) : null;
  const invoices = view.invoices.filter((invoice) => {
    const productOk = !product || product === "all" || invoice.product === product;
    const statusOk = !status || status === "all" || invoice.status === status;
    return productOk && statusOk;
  });
  const products = [...new Set(view.invoices.map((invoice) => invoice.product))];
  const pastDue = view.subscriptions.some((item) => item.status === "past_due");

  return (
    <div className="flex flex-col gap-6 pb-2">
      <AccountIntro
        description="The invoice for your AQ Analytics or AQ Zero subscription, the payments already taken, and cancellation when you want the plan to end."
        actions={
          <Link href="/hub/contact?topic=Billing" className={btnSecondary}>
            <MessageSquare className="h-4 w-4" /> Talk to billing
          </Link>
        }
      />

      {billing === "cancelled" ? <p className={noticeOk}>The subscription was cancelled on {cancelledAt ?? "the time Stripe returned"}. Access to that product has ended. AQ ONE stays on the account, and you can subscribe again from the plan page.</p> : null}
      {billing === "ending" ? <p className={noticeOk}>The subscription will end on {ends ?? "the last day already paid"}. AQ ONE stays on the account after that.</p> : null}
      {pastDue ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[14.5px] leading-relaxed text-amber-950">
          A payment failed. Update the card in the billing portal. Access stays off until Stripe marks the subscription active again.
        </p>
      ) : null}
      {billing === "kept" ? <p className={noticeOk}>The subscription stays active and will renew as usual.</p> : null}
      {billing !== "ending" && billing !== "kept" ? <BillingNotice code={billing} /> : null}
      {!view.configured ? <BillingNotice code="missing_key" /> : null}
      {view.unavailable ? <BillingNotice code="stripe" /> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="aq-card aq-rise flex flex-col p-5 md:p-6" aria-labelledby="plan-title">
          <div className="flex items-center gap-3">
            <span className="aq-chip flex h-10 w-10 items-center justify-center rounded-xl text-white">
              <CreditCard className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-teal-700">Current plan</p>
              <h2 id="plan-title" className="text-[20px] font-semibold leading-tight text-ink">
                {planName}
              </h2>
            </div>
            <Tag tone={subscription?.cancelAtPeriodEnd || subscription?.status === "past_due" ? "amber" : "green"} className="ml-auto">
              {subscription?.cancelAtPeriodEnd ? "Ending" : subscription?.status === "past_due" ? "Payment due" : "Active"}
            </Tag>
          </div>
          <p className="mt-4 text-[14.5px] text-mid">
            {subscription && subscription.amount != null
              ? `${formatMoney(subscription.amount, subscription.currency)}${every ? ` ${every}` : ""}${ends ? `. ${subscription.cancelAtPeriodEnd ? "Access runs until" : "Renews on"} ${ends}` : ""}.`
              : user.plan === "core"
                ? "AQ ONE is free. AQ Analytics and AQ Zero are paid subscriptions."
                : "This plan is not on a Stripe subscription yet. The invoice and payment history appear after the first payment."}
          </p>
          {open ? (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-[#fff4df] px-3.5 py-2.5 text-[13.5px] text-[#9a5b00]">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Your request to move to {PLAN_LABEL[open.requestedPlan]} was sent on {longDay(open.at)}. Billing updates once the desk confirms it.
            </p>
          ) : null}
          {admin ? <p className="mt-4 rounded-xl bg-blue-light px-3.5 py-2.5 text-[13.5px] text-blue">Admin accounts pay through the same Stripe checkout. The plan changes when the payment succeeds.</p> : null}
          <div className="mt-auto flex flex-wrap gap-2 pt-5">
            {subscription ? (
              <ManageBillingForm className={btnPrimary}>
                Update card <ArrowRight className="h-4 w-4" />
              </ManageBillingForm>
            ) : (
              <Link href="/hub/account/membership" className={btnPrimary}>
                {paid ? "Change plan" : "See paid plans"} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Link href="/hub/account/usage" className={btnSecondary}>
              Plan & usage
            </Link>
          </div>
        </section>

        <section className="aq-card aq-rise flex flex-col p-5 md:p-6" aria-labelledby="contact-title">
          <div className="flex items-center gap-3">
            <span className="aq-chip aq-chip-blue flex h-10 w-10 items-center justify-center rounded-xl text-white">
              <Mail className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-teal-700">Billing contact</p>
              <h2 id="contact-title" className="text-[17px] font-semibold text-ink">
                Who the invoice is addressed to
              </h2>
            </div>
          </div>
          <dl className="mt-4 divide-y divide-border text-[15px]">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-dim">Name</dt>
              <dd translate={user.name ? "no" : undefined} className="min-w-0 truncate text-right font-medium text-ink">
                {user.name || "Not set"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-dim">Email</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ink">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-dim">Address</dt>
              <dd className="min-w-0 text-right font-medium text-ink">
                {address.length ? (
                  address.map((line) => (
                    <span key={line} translate="no" className="block">
                      {line}
                    </span>
                  ))
                ) : (
                  <span className="font-normal text-dim">No address on file yet</span>
                )}
              </dd>
            </div>
          </dl>
          <p className="mt-auto pt-4 text-[13.5px] text-mid">
            Update your name and address in{" "}
            <Link href="/hub/account/profile" className="font-semibold text-blue no-underline hover:underline">
              Profile
            </Link>
            . For a different billing email or company details,{" "}
            <Link href="/hub/contact?topic=Billing" className="font-semibold text-blue no-underline hover:underline">
              tell billing
            </Link>
            .
          </p>
        </section>
      </div>

      <Panel title="Subscription invoice" sub={subscription ? planName : "AQ Analytics and AQ Zero"} icon={FileText} bodyClassName="p-4 sm:p-5">
        {subscription?.invoice ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <dl className="grid flex-1 gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-[12.5px] font-semibold uppercase tracking-[0.08em] text-dim">Invoice</dt>
                <dd className="mt-1 font-semibold text-ink">{subscription.invoice.number}</dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-semibold uppercase tracking-[0.08em] text-dim">Amount</dt>
                <dd className="mt-1 font-semibold text-ink">{formatMoney(subscription.invoice.total, subscription.invoice.currency)}</dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-semibold uppercase tracking-[0.08em] text-dim">Period</dt>
                <dd className="mt-1 text-ink">
                  {longDay(subscription.invoice.periodStart)} – {longDay(subscription.invoice.periodEnd)}
                </dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-semibold uppercase tracking-[0.08em] text-dim">Status</dt>
                <dd className="mt-1">
                  <Tag tone={statusTone(subscription.invoice.status)}>{invoiceStatusLabel(subscription.invoice.status)}</Tag>
                </dd>
              </div>
            </dl>
            <InvoiceLinks invoice={subscription.invoice} />
          </div>
        ) : (
          <EmptyPanel
            title={view.configured ? (paid ? "No subscription invoice yet" : "No subscription invoice") : "Invoices are not connected"}
            body={
              !view.configured
                ? "The subscription invoice loads here once Stripe is connected on this server."
                : paid
                  ? "The invoice appears here once Stripe has issued it for this subscription. It is also emailed to you."
                  : "AQ ONE is free. A subscription invoice appears here after you start AQ Analytics or AQ Zero."
            }
            action={
              paid ? undefined : (
                <Link href="/hub/account/membership" className={btnSecondary}>
                  See paid plans
                </Link>
              )
            }
          />
        )}
      </Panel>

      <Panel title="Billing history" sub="Every invoice for AQ Analytics and AQ Zero" icon={Receipt} bodyClassName="p-0">
        <form className="flex flex-wrap gap-2 border-b border-border px-4 py-3" method="get">
          <label className="text-[13px] text-mid">
            Product
            <select name="product" defaultValue={product ?? "all"} className="ml-2 h-11 rounded-xl border border-border bg-white px-2 text-[14px] text-ink">
              <option value="all">All</option>
              {products.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
          <label className="text-[13px] text-mid">
            Status
            <select name="status" defaultValue={status ?? "all"} className="ml-2 h-11 rounded-xl border border-border bg-white px-2 text-[14px] text-ink">
              <option value="all">All</option>
              <option value="paid">Paid</option>
              <option value="open">Open</option>
              <option value="uncollectible">Failed</option>
              <option value="void">Void</option>
            </select>
          </label>
          <button type="submit" className={btnSecondary}>Filter</button>
        </form>
        {invoices.length ? (
          <>
            <ul className="divide-y divide-border md:hidden">
              {invoices.map((invoice) => (
                <li key={invoice.id} className="flex flex-col gap-2 px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{invoice.number}</p>
                      <p className="text-[13.5px] text-mid">{invoice.description}</p>
                      <p className="text-[13px] text-dim">{longDay(invoice.created)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-ink">{formatMoney(invoice.total, invoice.currency)}</p>
                      <Tag tone={statusTone(invoice.status)} className="mt-1">
                        {invoiceStatusLabel(invoice.status)}
                      </Tag>
                    </div>
                  </div>
                  <InvoiceLinks invoice={invoice} compact />
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-left text-[14.5px]">
                <thead className="border-b border-border text-[12px] uppercase tracking-[0.08em] text-dim">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-3 py-3 font-semibold">Invoice</th>
                    <th className="px-3 py-3 font-semibold">Product</th>
                    <th className="px-3 py-3 font-semibold">Description</th>
                    <th className="px-3 py-3 font-semibold">Amount</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold"> </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="whitespace-nowrap px-5 py-3 text-ink">{longDay(invoice.created)}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium text-ink">{invoice.number}</td>
                      <td className="px-3 py-3 text-mid">{invoice.product}</td>
                      <td className="px-3 py-3 text-mid">{invoice.description}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium text-ink">{formatMoney(invoice.total, invoice.currency)}</td>
                      <td className="px-3 py-3">
                        <Tag tone={statusTone(invoice.status)}>{invoiceStatusLabel(invoice.status)}</Tag>
                      </td>
                      <td className="px-5 py-3">
                        <InvoiceLinks invoice={invoice} compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="p-4">
            <EmptyPanel
              title="No payments yet"
              body={
                view.configured ? (
                  <>
                    Invoices appear here after the first AQ Analytics or AQ Zero payment. Each one is also emailed to <strong className="font-semibold text-ink">{user.email}</strong>.
                  </>
                ) : (
                  "Payment history loads from Stripe once this server is connected."
                )
              }
            />
          </div>
        )}
      </Panel>

      {view.subscriptions.some((item) => item.status === "active" || item.status === "past_due" || item.status === "trialing" || item.cancelAtPeriodEnd) ? (
        <section className="aq-card p-5 md:p-6" aria-labelledby="cancel-title">
          <h2 id="cancel-title" className="text-[18px] font-semibold text-ink">
            Subscriptions
          </h2>
          <ul className="mt-3 flex flex-col gap-4">
            {view.subscriptions
              .filter((item) => item.status !== "canceled" && item.status !== "other")
              .map((item) => (
                <li key={item.id} className="rounded-2xl border border-border p-4">
                  <p className="font-semibold text-ink">{item.name}</p>
                  <p className="mt-1 text-[14px] text-mid">
                    {item.amount != null ? `${formatMoney(item.amount, item.currency)} ${intervalLabel(item.interval) ?? ""}`.trim() : "Price on the Stripe invoice"}
                    {item.status === "past_due" ? " · payment due" : ""}
                    {item.canceledAt ? ` · cancelled ${londonWhen(item.canceledAt)}` : ""}
                  </p>
                  {item.cancelAtPeriodEnd ? (
                    <form action={resumeSubscription} className="mt-3">
                      <input type="hidden" name="subscription" value={item.id} />
                      <button type="submit" className={btnSecondary}>
                        Keep this plan
                      </button>
                    </form>
                  ) : (
                    <form action={cancelSubscription} className="mt-3 max-w-2xl">
                      <p className="text-[15px] leading-relaxed text-mid">
                        Cancelling {item.name} takes effect immediately. The dashboard for that product closes and the menu opens the sales page. AQ ONE stays. Stripe does not refund the current period.
                      </p>
                      <label className="mt-4 flex items-start gap-2.5 text-[14.5px] text-ink">
                        <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
                        I want {item.name} to end now.
                      </label>
                      <input type="hidden" name="subscription" value={item.id} />
                      <button type="submit" className={`${btnDanger} mt-4`}>
                        Cancel {item.name}
                      </button>
                    </form>
                  )}
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="how-title">
        <h2 id="how-title" className="mb-3 text-[18px] font-semibold tracking-[-0.01em] text-ink">
          How billing works
        </h2>
        <div className="aq-stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {HOW.map((item) => (
            <div key={item.title} className="aq-card p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                <item.icon className="h-[18px] w-[18px]" />
              </span>
              <p className="mt-3 text-[15.5px] font-semibold text-ink">{item.title}</p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-mid">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
