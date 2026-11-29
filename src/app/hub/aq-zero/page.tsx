import Link from "next/link";
import { btnPrimary, btnSecondary, fieldClass, labelClass } from "@/components/app/form";
import { formatDeadline } from "@/lib/aq-zero/dates";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { formatTonnePrice, priceMove } from "@/lib/aq-zero/money";
import { dashboardPrices, lineCanBuy } from "@/lib/aq-zero/members";
import { loadSettings } from "@/lib/aq-zero/store";
import { requestOfferAction } from "@/app/hub/aq-zero/actions";

export const dynamic = "force-dynamic";

export default async function AqZeroDashboardPage() {
  const { user, access } = await aqZeroGate("/hub/aq-zero");
  const [{ rows }, { settings }] = await Promise.all([dashboardPrices(user.id), loadSettings()]);
  const first = user.firstName || user.name.split(" ")[0] || "there";
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Good morning, {first}</h1>
        <p className="mt-1 text-[14.5px] text-mid">AQ Zero prices are the published at-cost prices. No margin is added.</p>
      </header>
      {access === "past_due" ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[14.5px] text-danger">Payment is past due. You can read prices, and firm offer requests stay closed until payment is updated. <Link className="font-semibold text-ink" href="/hub/account/billing">Update payment</Link></p>
      ) : null}
      {rows.length === 0 ? (
        <section className="aq-card p-5 text-[15px] text-mid">
          No published price is on your list yet. <Link className="font-semibold text-ink" href="/hub/aq-zero/onboarding">Choose your products</Link> or <Link className="font-semibold text-ink" href="/hub/aq-zero/catalogue">browse the catalogue</Link>.
        </section>
      ) : rows.map(({ price, costs }) => {
        const minor = Number(price.price_minor) || 0;
        const currency = String(price.currency || "USD");
        const move = priceMove(minor, price.change_minor == null ? null : minor - Number(price.change_minor));
        const buy = lineCanBuy(access, price);
        return (
          <article key={String(price.id)} className="aq-card flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-semibold text-ink">{String(price.product_label)}</h2>
                <p className="text-[14.5px] text-mid">{formatTonnePrice(minor, currency)} {String(price.basis || "")} {String(price.location || "")}</p>
                <p className="text-[13.5px] text-mid">Change versus last week: {move.words}{move.direction === "flat" ? "" : ` ${formatTonnePrice(Math.abs(move.amountMinor), currency)}`}. Valid until {formatDeadline(price.valid_until ? String(price.valid_until) : null)}.</p>
              </div>
              <p className="text-[12.5px] font-semibold uppercase tracking-wide text-dim">{String(price.status) === "LIVE" ? "Priced" : "No price this week"}</p>
            </div>
            <details>
              <summary className="cursor-pointer text-[14px] font-semibold text-ink">See cost breakdown</summary>
              <ul className="mt-2 text-[14px] text-mid">
                {costs.map((cost) => <li key={String(cost.id)}>{String(cost.label)}: {formatTonnePrice(Number(cost.amount_minor) || 0, currency)}</li>)}
              </ul>
              <p className="mt-1 text-[13px] text-dim">All costs shown at cost. No margin added.</p>
            </details>
            {buy ? (
              <form action={requestOfferAction} className="grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="priceId" value={String(price.id)} />
                <label className={labelClass}>Quantity, tonnes<input className={fieldClass} name="quantity" type="number" min={Number(price.min_order_t) || 1} step="1" required defaultValue={Number(price.min_order_t) || 1} /></label>
                <label className={labelClass}>Destination<input className={fieldClass} name="destination" defaultValue={String(price.location || "")} required /></label>
                <label className={labelClass}>Packing<input className={fieldClass} name="packing" /></label>
                <label className={labelClass}>Delivery window<input className={fieldClass} name="window" placeholder="March 2027" /></label>
                <label className={`${labelClass} sm:col-span-2`}>Payment terms<input className={fieldClass} name="paymentTerms" placeholder="LC at sight" /></label>
                <label className={`${labelClass} sm:col-span-2 flex items-start gap-2`}>
                  <input className="mt-1" type="checkbox" name="terms" required />
                  <span>I accept the firm offer terms. {settings.firmOfferTerms || "The desk has not published the terms text yet."}</span>
                </label>
                <button className={btnPrimary} type="submit">Request firm offer</button>
              </form>
            ) : (
              <Link className={btnSecondary} href="/hub/contact">Request a price on WhatsApp</Link>
            )}
          </article>
        );
      })}
    </div>
  );
}
