import Link from "next/link";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { formatDeadline } from "@/lib/aq-zero/dates";
import { fromMinor } from "@/lib/aq-zero/money";
import { dashboardPrices, lineCanBuy, memberProfile, memberRequests } from "@/lib/aq-zero/members";
import { loadSettings } from "@/lib/aq-zero/store";
import { nextReleaseLabel, productImage, sectionOn, welcomeFromAnswers } from "@/lib/aq-zero/welcome";
import { requestOfferAction } from "@/app/hub/aq-zero/actions";

export const dynamic = "force-dynamic";

function money(minor: number, currency: string) {
  const digits = currency.toUpperCase() === "JPY" ? 0 : 2;
  return `${currency} ${fromMinor(minor, currency).toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export default async function AqZeroDashboardPage() {
  const { user, access } = await aqZeroGate("/hub/aq-zero");
  const [{ rows }, profile, requests, { settings }] = await Promise.all([
    dashboardPrices(user.id),
    memberProfile(user.id),
    memberRequests(user.id),
    loadSettings(),
  ]);
  const answers = welcomeFromAnswers(profile?.answers);
  const chosen = new Set(answers.prod.map((name) => name.toLowerCase()));
  const prices = chosen.size ? rows.filter(({ price }) => chosen.has(String(price.product_label).toLowerCase())) : rows;
  const first = user.firstName || user.name.split(" ")[0] || "there";
  const openTrades = requests.filter((request) => ["awarded", "execution", "shipped"].includes(String(request.status))).length;
  const offers = requests.filter((request) => String(request.status) === "offers").length;
  const show = (id: string) => !answers.mod.length || sectionOn(answers, id);
  return (
    <>
      <section className="aqz-hero">
        <div className="aqz-eyb" style={{ color: "#7fc9a0" }}>AT-COST PRICES · NO MARGIN</div>
        <h2 style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-0.02em", margin: "10px 0 8px" }}>Good morning, {first}</h2>
        <p style={{ color: "#c3ccd9", maxWidth: 560 }}>AQ Zero prices are the published at-cost prices. No margin is added. Here&apos;s your week across prices, trades and documents.</p>
        <div className="aqz-grid" style={{ marginTop: 18 }}>
          <Stat label="Open trades" value={String(openTrades)} />
          <Stat label="Offers for you" value={String(offers)} />
          <Stat label="Documents due" value="0" />
          <Stat label="Next prices" value={nextReleaseLabel(settings.updateDays, settings.timeZone) || "To confirm"} />
        </div>
      </section>
      {access === "past_due" ? <p className="aqz-card" style={{ padding: 16 }}>Payment is past due. You can read prices, and firm offer requests stay closed until payment is updated. <Link href="/hub/account/billing">Update payment</Link></p> : null}
      {show("prices") ? (
        <section>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
            <div><div className="aqz-eyb">YOUR PRICE BOARD</div><h2 style={{ fontSize: 20, fontWeight: 800 }}>Your products this week</h2></div>
            <div style={{ display: "flex", gap: 16 }}><Link href="/hub/aq-zero/preferences">Edit products</Link><Link href="/hub/aq-zero/catalogue">Browse catalogue →</Link></div>
          </div>
          {prices.length === 0 ? <p className="aqz-card" style={{ padding: 18 }}>No published price is on your list yet.</p> : (
            <div className="aqz-grid">
              {prices.map(({ price, costs }) => {
                const minor = Number(price.price_minor) || 0;
                const currency = String(price.currency || "USD");
                const change = price.change_minor == null ? null : Number(price.change_minor);
                const image = productImage(String(price.product_label));
                const buy = lineCanBuy(access, price);
                return (
                  <article key={String(price.id)} className="aqz-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                      {image ? <img src={image} alt="" width={46} height={46} style={{ width: 46, height: 46, borderRadius: 12, objectFit: "cover" }} /> : null}
                      <div><strong>{String(price.product_label)}</strong><div style={{ color: "var(--aqz-muted)", fontSize: 12 }}>{String(price.location || "Location to confirm")}</div></div>
                    </div>
                    <div className="aqz-mono" style={{ fontSize: 28, fontWeight: 700 }}>{money(minor, currency)}</div>
                    <div style={{ fontSize: 12, color: "var(--aqz-muted)" }}>{currency} per MT · {String(price.basis || "Basis to confirm")}</div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{change == null ? "No earlier price" : change === 0 ? "No change" : `${change > 0 ? "Up" : "Down"} ${money(Math.abs(change), currency)}`}</div>
                    <p style={{ fontSize: 13, color: "var(--aqz-muted)" }}>Valid until {formatDeadline(price.valid_until ? String(price.valid_until) : null)}. {costs.length ? `${costs.length} cost lines, at cost.` : "No cost lines stored."}</p>
                    {buy ? (
                      <form action={requestOfferAction} style={{ display: "grid", gap: 8 }}>
                        <input type="hidden" name="priceId" value={String(price.id)} />
                        <label>Quantity, MT<input name="quantity" type="number" min={Number(price.min_order_t) || 1} required defaultValue={Number(price.min_order_t) || 1} style={{ width: "100%", minHeight: 44, borderRadius: 12, border: "1.5px solid var(--aqz-input)", padding: "0 12px" }} /></label>
                        <label>Destination<input name="destination" required defaultValue={String(price.location || "")} style={{ width: "100%", minHeight: 44, borderRadius: 12, border: "1.5px solid var(--aqz-input)", padding: "0 12px" }} /></label>
                        <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}><input type="checkbox" name="terms" required /><span>I accept the firm offer terms. {settings.firmOfferTerms || "The desk has not published the terms text yet."}</span></label>
                        <button className="aqz-btn" type="submit">Request firm offer</button>
                      </form>
                    ) : <Link className="aqz-btn aqz-btn-ghost" href="/hub/contact">Request a price on WhatsApp</Link>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null}
      {show("tracker") ? (
        <section>
          <div className="aqz-eyb">TRADE TRACKER</div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Where your trades are</h2>
          {openTrades === 0 ? <p className="aqz-card" style={{ padding: 18, marginTop: 12 }}>No accepted trade is on your account yet. A trade appears here after the desk awards the firm offer.</p> : <p className="aqz-card" style={{ padding: 18, marginTop: 12 }}>{openTrades} open {openTrades === 1 ? "trade" : "trades"}. Vessel and ETA are shown when the desk records them.</p>}
        </section>
      ) : null}
      {show("docs") ? (
        <section>
          <div className="aqz-eyb">SHIPMENT AND DOCUMENTS</div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Documents</h2>
          <p className="aqz-card" style={{ padding: 18, marginTop: 12 }}>No shipment document is on file yet.</p>
        </section>
      ) : null}
      {show("offers") ? (
        <section>
          <div className="aqz-eyb">FIRM OFFERS</div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Waiting on you</h2>
          <p style={{ marginTop: 8 }}>{offers === 0 ? "No firm offer is waiting." : `${offers} offer${offers === 1 ? "" : "s"} to review.`}</p>
          <Link href="/hub/aq-zero/requests">Open firm offers</Link>
        </section>
      ) : null}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div style={{ background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.12)", borderRadius: 14, padding: 14 }}><div style={{ fontSize: 12, color: "#9aa8bc" }}>{label}</div><div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{value}</div></div>;
}
