import type { ReactNode } from "react";
import { BadgeCheck, Route, ShieldCheck, Timer, Wallet } from "lucide-react";
import { Faq, type FaqItem } from "@/marketing/components/shared/Faq";
import { FramedVideo } from "@/marketing/components/shared/VideoHero";

/** The AQ Zero sales story shared by the public Platform page and the in-app plan page. */
export const AQ_ZERO_FAQ: FaqItem[] = [
  {
    q: "What is Aquifert Zero?",
    a: "AQ Zero is supplier-cost fertiliser with a stated operations fee. You see the product, the freight and the work, and you pay for the work of moving the shipment rather than a trader’s spread on the commodity.",
  },
  {
    q: "How do you make money if there is no spread?",
    a: "The desk earns a fixed operations fee for qualification, documents, logistics and tracking. The product price stays at supplier cost, and the fee is agreed before the purchase order.",
  },
  {
    q: "What is Earned Expense?",
    a: "The operations fee is earned as the shipment moves through the ten-step SOP. If a committed step is not delivered, that part of the fee is credited back.",
  },
  {
    q: "How does the 12-week pilot work?",
    a: "The first lane runs for about twelve weeks, from purchase-order intake to final documents, so you can see one shipment end to end before you scale volume.",
  },
  {
    q: "What guarantees do we offer?",
    a: "The fee schedule is agreed up front. If a committed step is missed, you are credited. Documents stay on the shipment record, and nothing in the fee changes after the purchase order without you agreeing it.",
  },
];

const PILLARS = [
  {
    icon: Wallet,
    title: "Transparent cost",
    body: "Product at supplier cost, freight passed through, and a stated operations fee. No hidden spread on the commodity.",
  },
  {
    icon: Route,
    title: "Orchestrated execution",
    body: "One desk runs the shipment from purchase-order intake to final documents, with every step visible on the record.",
  },
  {
    icon: BadgeCheck,
    title: "Earned expense",
    body: "The fee is earned as the work is delivered. If a committed step is missed, that part is credited back.",
  },
];

const STEPS = [
  "PO intake & qualification",
  "Contract & pricing",
  "Production coordination",
  "Packing & marking",
  "Pre-shipment inspection",
  "Logistics booking",
  "Port clearance & export",
  "Ocean freight & tracking",
  "Arrival & customs",
  "Final docs & delivery",
];

const LIGHT = [
  { title: "Higher-tier margin", body: "The operations fee stays a fee. It does not grow into a margin on the commodity as volume rises." },
  { title: "Faster rolling forecast", body: "Live milestones and revised ETAs land on the shipment record before you have to chase them." },
  { title: "Post-shipment close", body: "Final documents, invoices and the earned-fee statement close on the same record as the cargo." },
];

const GUARANTEES = [
  { icon: ShieldCheck, title: "Transparency by default", body: "Landed cost, fee and documents sit on the shipment before you commit." },
  { icon: BadgeCheck, title: "Credit if we miss", body: "A committed step that is not delivered is credited back against the fee." },
  { icon: Timer, title: "Speed, or a credit", body: "The lane is tracked against the SOP. A missed window is credited, not explained away." },
  { icon: Wallet, title: "No surprise clauses", body: "The fee agreed at the purchase order is the fee on the invoice." },
];

const STATS = [
  { value: "1,000+ MT/yr", label: "Active flow" },
  { value: "Zero", label: "Added spread" },
  { value: "10 steps", label: "Tracked, not a black box" },
  { value: "12 weeks", label: "Pilot to first lane" },
];

export type StreamVideo = { src: string; poster: string; label: string; caption?: string };

const btn = "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-[14px] font-semibold no-underline transition active:scale-[0.98]";

export function AqZeroStream({
  framed = false,
  videos = [],
  sprout,
  harvest,
  scale,
  registerHref,
  talkHref,
  closingHref = registerHref,
  closingLabel = "Start with Sprout",
  badges,
}: {
  framed?: boolean;
  videos?: StreamVideo[];
  sprout: ReactNode;
  harvest: ReactNode;
  scale: ReactNode;
  registerHref: string;
  talkHref: string;
  closingHref?: string;
  closingLabel?: string;
  badges?: Partial<Record<"sprout" | "harvest" | "scale", string>>;
}) {
  const band = (tone: string) => (framed ? `rounded-[22px] ${tone}` : tone);
  const shell = (narrow = false) => (framed ? `px-5 py-8 sm:px-8 sm:py-10 ${narrow ? "mx-auto max-w-3xl" : ""}` : `mx-auto ${narrow ? "max-w-3xl" : "max-w-6xl"} px-4 py-16 sm:px-6 sm:py-20`);

  return (
    <div className={framed ? "flex flex-col gap-6" : "flex flex-col"}>
      <section className={band("border border-border bg-surface")} aria-label="AQ Zero at a glance">
        <dl className={`${shell()} grid grid-cols-2 gap-6 sm:grid-cols-4`}>
          {STATS.map((stat) => (
            <div key={stat.value}>
              <dt className="text-[22px] font-extrabold tracking-[-0.02em] text-ink sm:text-[28px]">{stat.value}</dt>
              <dd className="mt-1 text-[13px] leading-snug text-mid">{stat.label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {videos.length ? (
        <section className={band("bg-background")} aria-label="Shipment footage">
          <div className={`${shell(videos.length === 1)} grid gap-6 ${videos.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {videos.map((video) => (
              <FramedVideo key={video.src} src={video.src} poster={video.poster} label={video.label} caption={video.caption} ratio="aspect-video" />
            ))}
          </div>
        </section>
      ) : null}

      <section className={band("")} aria-labelledby="aq-pillars">
        <div className={shell()}>
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-teal-700">What Aquifert Zero</p>
          <h2 id="aq-pillars" className="mt-2 text-[28px] font-bold tracking-[-0.02em] text-ink sm:text-[34px]">
            The three pillars we’re built on
          </h2>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-mid">Priced on the work we do, not on the commodity value you buy.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {PILLARS.map((pillar) => (
              <article key={pillar.title} className="rounded-3xl border border-border bg-surface p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                  <pillar.icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-[17px] font-semibold text-ink">{pillar.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-mid">{pillar.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={band("bg-navy-900 text-white")} aria-labelledby="aq-sop">
        <div className={shell()}>
          <h2 id="aq-sop" className="text-center text-[28px] font-bold tracking-[-0.02em] sm:text-[34px]">
            One 10-step SOP from PO intake to final docs
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-[15px] leading-relaxed text-white/75">
            Every shipment follows the same record, from the purchase order to the documents that close it.
          </p>
          <ol className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {STEPS.map((step, index) => (
              <li key={step} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4">
                <span className="font-mono text-[12px] font-bold text-teal-300">{String(index + 1).padStart(2, "0")}</span>
                <p className="mt-2 text-[14px] font-semibold leading-snug">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={band("")} aria-labelledby="aq-green">
        <div className={`${shell()} grid items-center gap-10 lg:grid-cols-2`}>
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-teal-700">Unlock speed</p>
            <h2 id="aq-green" className="mt-2 text-[28px] font-bold tracking-[-0.02em] text-ink sm:text-[34px]">
              Green Light unlocks the fast lane
            </h2>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-mid">
              Once the desk has cleared the lane, the shipment moves on the same SOP with the milestones in front of you.
            </p>
            <a href={registerHref} className={`${btn} mt-6 bg-navy-800 text-white hover:bg-navy-700`}>
              Register for Green Light
            </a>
          </div>
          <ul className="space-y-4">
            {LIGHT.map((item) => (
              <li key={item.title} className="rounded-2xl border border-border bg-surface px-5 py-4">
                <p className="text-[15px] font-semibold text-ink">{item.title}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-mid">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="plans" className={band("scroll-mt-24 bg-s2")} aria-labelledby="aq-pricing">
        <div className={shell()}>
          <p className="text-center text-[12px] font-bold uppercase tracking-[0.16em] text-teal-700">Activity-based pricing</p>
          <h2 id="aq-pricing" className="mt-2 text-center text-[28px] font-bold tracking-[-0.02em] text-ink sm:text-[34px]">
            You pay for work, not for commodity value
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-[15px] leading-relaxed text-mid">
            The operations fee is confirmed by the desk for your lane. There is no spread on the fertiliser.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <TierCard name="Sprout" who="Up to 200 tonnes / month" summary="Prove the model on your first lanes." points={["Supplier-cost product", "Stated operations fee", "Ten-step shipment record"]} action={sprout} badge={badges?.sprout} />
            <TierCard
              name="Harvest"
              who="201–600 tonnes / month"
              summary="Regular programmes that need financing and speed."
              points={["Everything in Sprout", "Invoice financing", "Priority desk support"]}
              action={harvest}
              badge={badges?.harvest ?? "Most chosen"}
              featured
            />
            <TierCard name="Scale" who="Unlimited tonnes / month" summary="The full stream, with the desk on the account." points={["Everything in Harvest", "Dedicated account coverage", "Fee agreed for the book"]} action={scale} badge={badges?.scale} />
          </div>
        </div>
      </section>

      <section className={band("")} aria-labelledby="aq-credit">
        <div className={shell()}>
          <p className="text-center text-[12px] font-bold uppercase tracking-[0.16em] text-teal-700">The guarantee</p>
          <h2 id="aq-credit" className="mt-2 text-center text-[28px] font-bold tracking-[-0.02em] text-ink sm:text-[34px]">
            If we don’t deliver, you get credited
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-[15px] leading-relaxed text-mid">Accountability is written into the fee, not added as a marketing claim.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GUARANTEES.map((item) => (
              <article key={item.title} className="rounded-3xl border border-border bg-surface p-5">
                <item.icon className="h-5 w-5 text-teal-700" aria-hidden />
                <h3 className="mt-3 text-[15px] font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-mid">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={band("")} aria-labelledby="aq-faq">
        <div className={shell(true)}>
          <p className="text-center text-[12px] font-bold uppercase tracking-[0.16em] text-teal-700">FAQ</p>
          <h2 id="aq-faq" className="mt-2 text-center text-[28px] font-bold tracking-[-0.02em] text-ink sm:text-[34px]">
            Answers before you ask
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-[15px] leading-relaxed text-mid">What Aquifert Zero is, how the fee works, and what happens if a step is missed.</p>
          <div className="mt-8">
            <Faq items={AQ_ZERO_FAQ} />
          </div>
        </div>
      </section>

      <section className={band("bg-navy-900 text-white")}>
        <div className={`${shell()} text-center`}>
          <h2 className="text-[28px] font-bold tracking-[-0.02em] sm:text-[34px]">Ready to see your next shipment tracked end-to-end?</h2>
          <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-white/75">One lane, ten steps, and the documents that close it.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a href={closingHref} className={`${btn} bg-teal-500 text-white hover:bg-teal-400`}>
              {closingLabel}
            </a>
            <a href={talkHref} className={`${btn} border border-white/40 text-white hover:bg-white/10`}>
              Talk to the desk
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

function TierCard({
  name,
  who,
  summary,
  points,
  action,
  badge,
  featured = false,
}: {
  name: string;
  who: string;
  summary: string;
  points: string[];
  action: ReactNode;
  badge?: string;
  featured?: boolean;
}) {
  return (
    <article className={`relative flex flex-col rounded-3xl border bg-surface p-6 ${featured ? "border-2 border-teal-500 shadow-[0_18px_40px_-22px_rgb(79_127_114/0.7)]" : "border-border"}`}>
      {badge ? <span className="absolute right-4 top-4 rounded-full bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white">{badge}</span> : null}
      <h3 className="text-[20px] font-bold text-ink">{name}</h3>
      <p className="mt-1 text-[13px] text-dim">{who}</p>
      <p className="mt-3 text-[14px] leading-relaxed text-mid">{summary}</p>
      <ul className="mt-5 flex-1 space-y-2 text-[14px] text-ink">
        {points.map((point) => (
          <li key={point} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" aria-hidden />
            {point}
          </li>
        ))}
      </ul>
      <div className="mt-6">{action}</div>
    </article>
  );
}

export const tierButton = "inline-flex min-h-11 w-full items-center justify-center rounded-full bg-navy-800 px-4 text-[14px] font-semibold text-white no-underline transition hover:bg-navy-700 active:scale-[0.98]";
export const tierButtonFeatured = "inline-flex min-h-11 w-full items-center justify-center rounded-full bg-teal-600 px-4 text-[14px] font-semibold text-white no-underline transition hover:bg-teal-500 active:scale-[0.98]";
export const tierButtonQuiet = "inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#2fa865] bg-[#f1faf4] px-4 text-[14px] font-semibold text-[#1f7a45] no-underline transition hover:bg-[#e3f5ea]";
