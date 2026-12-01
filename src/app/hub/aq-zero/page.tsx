import Link from "next/link";
import { AskAquibot } from "@/components/aq-zero-design/features/zero/this-week/AskAquibot";
import { MarketUpdates } from "@/components/aq-zero-design/features/zero/this-week/MarketUpdates";
import { OffersWaiting } from "@/components/aq-zero-design/features/zero/this-week/OffersWaiting";
import { PriceBoard } from "@/components/aq-zero-design/features/zero/this-week/PriceBoard";
import { WeekHero } from "@/components/aq-zero-design/features/zero/this-week/WeekHero";
import type { FirmOfferRequest, Incoterm, NewsItem, PriceTile } from "@/components/aq-zero-design/types";
import { isAdminUser } from "@/lib/admin-access";
import { publishedTelex } from "@/lib/aq-modules/telex";
import { productThumb } from "@/lib/aq-modules/types";
import { formatDeadline, formatWhen } from "@/lib/aq-zero/dates";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { fromMinor } from "@/lib/aq-zero/money";
import { dashboardPrices, memberProfile, memberRequestLines } from "@/lib/aq-zero/members";
import { loadSettings } from "@/lib/aq-zero/store";
import { nextReleaseLabel, productImage, sectionOn, welcomeFromAnswers } from "@/lib/aq-zero/welcome";
import { getHubContent } from "@/lib/hub-content";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { tradeFlags } from "@/lib/trade-execution/flags";

export const dynamic = "force-dynamic";

function termOf(value: string): Incoterm {
  const text = value.toUpperCase();
  if (text.startsWith("CFR") || text.startsWith("CIF") || text.startsWith("FCA") || text.startsWith("DAP") || text.startsWith("FOB")) return text.slice(0, 3) as Incoterm;
  return "FOB";
}

export default async function AqZeroDashboardPage() {
  const { user, access } = await aqZeroGate("/hub/aq-zero");
  const [{ rows }, profile, requestLines, { settings }, content] = await Promise.all([
    dashboardPrices(user.id),
    memberProfile(user.id),
    memberRequestLines(user.id),
    loadSettings(),
    getHubContent().catch(() => null),
  ]);
  const requests = requestLines.map((row) => row.request);
  const answers = welcomeFromAnswers(profile?.answers);
  const chosen = new Set(answers.prod.map((name) => name.toLowerCase()));
  const prices = chosen.size ? rows.filter(({ price }) => chosen.has(String(price.product_label).toLowerCase())) : rows;
  const first = user.firstName || user.name.split(" ")[0] || "there";
  const openTrades = requests.filter((request) => ["awarded", "execution", "shipped"].includes(String(request.status))).length;
  const offers = requests.filter((request) => String(request.status) === "offers");
  const show = (id: string) => !answers.mod.length || sectionOn(answers, id);
  const showTrades = isAdminUser(user) || tradeFlags().buyerTrades;
  const until = prices.find(({ price }) => price.valid_until)?.price.valid_until;
  const tiles: PriceTile[] = prices.map(({ price }) => {
    const currency = String(price.currency || "USD");
    const amount = fromMinor(Number(price.price_minor) || 0, currency);
    const known = price.change_minor != null;
    return {
      id: String(price.id),
      name: String(price.product_label || "Product"),
      origin: String(price.location || "Location to confirm"),
      incoterm: termOf(String(price.basis || "")),
      image: productImage(String(price.product_label || "")),
      price: amount,
      unit: `${currency} per MT · ${String(price.basis || "Basis to confirm")}`,
      change: known ? fromMinor(Number(price.change_minor), currency) : 0,
      changeKnown: known,
      history: [amount],
    };
  });
  const offerCards: FirmOfferRequest[] = requestLines
    .filter(({ request }) => ["submitted", "sent", "offers"].includes(String(request.status)))
    .map(({ request, lines }) => {
      const status = String(request.status);
      const first = lines[0];
      const product = String(first?.product_label || "Firm offer");
      return {
        id: displayRfqCode(String(request.code || request.id)),
        product,
        quantity: first?.quantity_t != null ? `${first.quantity_t} MT` : "Quantity to confirm",
        destination: String(first?.destination || "Destination to confirm"),
        image: productImage(product),
        requestedOn: formatWhen(request.submitted_at ? String(request.submitted_at) : null),
        state: status === "offers" ? "offer" : "progress",
        stage: status === "offers" ? 3 : status === "sent" ? 1 : 0,
        note: status === "offers" ? "Offer issued" : "With the desk",
        stepDates: [],
        terms: [],
      };
    });
  const news: NewsItem[] = content ? publishedTelex(content.telex, isAdminUser(user) ? "all" : user.plan).filter((item) => item.readable).slice(0, 4).map((item) => ({
    id: item.id,
    tag: item.product,
    title: item.headline,
    meta: formatWhen(item.publishedAt),
    image: item.thumb || productThumb(item.product, item.pick),
    href: `/hub/telex/${item.id}`,
  })) : [];
  const next = nextReleaseLabel(settings.updateDays, settings.timeZone) || "To confirm";
  return (
    <>
      <WeekHero
        label={until ? `Prices valid until ${formatDeadline(String(until))}` : "At-cost prices · no margin"}
        firstName={first}
        image={tiles.find((tile) => tile.image)?.image}
        stats={[
          { label: "Open trades", value: String(openTrades) },
          { label: "Offers for you", value: String(offers.length) },
          { label: "Documents due", value: "0" },
          { label: "Next prices", value: next },
        ]}
      />
      {access === "past_due" ? (
        <p className="rounded-card border border-orange-line bg-orange-tint p-4 text-sm">Payment is past due. You can read prices, and firm offer requests stay closed until payment is updated. <Link href="/hub/account/billing" className="font-bold text-blue">Update payment</Link></p>
      ) : null}
      {show("prices") ? <PriceBoard tiles={tiles} /> : null}
      {show("tracker") || show("docs") ? (
        <section className="rounded-card border border-line bg-white p-5">
          <p className="text-eyebrow uppercase text-blue">Trade execution</p>
          <h2 className="text-xl font-bold">Where your trades are</h2>
          <p className="mt-2 text-sm text-ink-muted">
            {openTrades === 0
              ? "No accepted trade is on your account yet. A trade appears here after the desk awards the firm offer."
              : `${openTrades} open ${openTrades === 1 ? "trade" : "trades"}. Vessel and ETA are shown when the desk records them.`}
            {showTrades && openTrades > 0 ? <> <Link href="/hub/trade" className="font-bold text-blue">Open trades</Link></> : null}
          </p>
          {show("docs") ? <p className="mt-3 text-sm text-ink-muted">No shipment document is on file yet.</p> : null}
        </section>
      ) : null}
      {show("offers") || show("news") ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          {show("news") ? <MarketUpdates items={news} /> : <div />}
          <div className="flex flex-col gap-6">
            {show("offers") ? <OffersWaiting offers={offerCards} /> : null}
            <AskAquibot />
          </div>
        </div>
      ) : <AskAquibot />}
    </>
  );
}
