import { PlanWaitlistButton, type WaitlistButtonProps } from "@/components/hub/plans/plan-waitlist-button";

const cta = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#178F6B] px-6 text-[15px] font-semibold text-white shadow-[0_12px_28px_-16px_rgb(23_143_107/0.95)] transition hover:bg-[#147a5c] active:scale-[0.98]";
const ZERO_TIERS = ["sprout", "harvest", "scale"] as const;

const without = [
  "Prices gathered from different suppliers",
  "Terms compared by hand",
  "Documents handled separately",
  "Shipment followed up case by case",
  "A new process for every purchase",
];

const withZero = [
  "One relationship and one process",
  "Cost-to-cost pricing with a stated fee",
  "Documents prepared with the trade",
  "Execution followed through to delivery",
  "The same system on the next order",
];

const market = [
  "Product pricing across the products you buy",
  "Freight and destination costs before you commit",
  "What is loading, and where it is going",
  "A view of supply before you lock capital",
];

const how = [
  { n: "01", title: "Share your requirement", body: "Product, quantity, destination, and the timing you need." },
  { n: "02", title: "See the cost", body: "Supplier cost plus a stated fee, with the commercial terms in one place." },
  { n: "03", title: "Confirm the documents", body: "Contracts, quality documents, and shipping papers prepared with the trade." },
  { n: "04", title: "Execute the order", body: "Shipment, inspection, and payment followed through to delivery." },
];

const receive = [
  { title: "Market view", body: "See the market before you commit capital." },
  { title: "Cost-to-cost terms", body: "Supplier cost and a stated fee, without a hidden margin." },
  { title: "Supplier coordination", body: "One desk working the requirement with the supplier." },
  { title: "Trade execution", body: "The order followed from confirmation to delivery." },
  { title: "Documentation", body: "The papers the trade needs, prepared with the order." },
  { title: "Freight and payment support", body: "Shipping and payment terms handled as part of the same trade." },
];

const who = [
  { title: "Manufacturers", body: "Buying fertiliser as a raw material, on a repeating schedule." },
  { title: "Distributors", body: "Covering stock for a region and a customer book." },
  { title: "Traders and procurement", body: "Pricing, sourcing, and committing capital with a clear process." },
];

const prices = [
  { name: "Sprout", price: "$2,800", note: "Up to 200 tonnes / month" },
  { name: "Harvest", price: "$3,700", note: "201–600 tonnes / month" },
  { name: "Scale", price: "$7,000", note: "Unlimited tonnes / month" },
];

const promise = [
  { title: "A stated fee", body: "The fee is named. It is not buried in the price." },
  { title: "One process", body: "Requirement, documents, and execution stay on the same trade." },
  { title: "Documents with the order", body: "Quality and shipping papers move with the commitment." },
  { title: "Follow-through", body: "The desk stays on the shipment until it is delivered." },
];

const experience = [
  "More than 30 years of combined fertiliser-market experience",
  "Physical trade, freight, and documentation in one desk",
  "Coverage of nitrogen, phosphates, potash, and water-solubles",
  "Global coverage, excluding sanctioned or restricted regions",
];

function Join({ waitlist, label, light = false }: { waitlist: WaitlistButtonProps; label: string; light?: boolean }) {
  return (
    <PlanWaitlistButton
      {...waitlist}
      programme="sprout"
      only={[...ZERO_TIERS]}
      label={label}
      className={light ? `${cta} bg-white text-[#071E36] hover:bg-[#E8F6F1]` : cta}
    />
  );
}

export function ZeroSalesPage({ waitlist }: { waitlist: WaitlistButtonProps }) {
  return (
    <div className="-mx-3 bg-[#F3F6F8] text-[#10253C] sm:-mx-6 lg:-mx-8">
      <section className="bg-[#071E36] text-white">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:py-20">
          <div>
            <p className="text-[13px] font-semibold tracking-[0.16em] text-[#7DDBB8] uppercase">AQ ZERO by Aquifert</p>
            <h1 className="mt-4 max-w-xl text-[34px] leading-[1.12] font-semibold sm:text-[44px]">Know the market before you commit. Let AQ ZERO use your commitment to secure the trade.</h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/78">One system from requirement to delivery. Cost-to-cost pricing, the documents the trade needs, and execution followed through to the ship.</p>
            <div className="mt-8">
              <Join waitlist={waitlist} label="Join the AQ ZERO waitlist" light />
            </div>
            <p className="mt-4 max-w-md text-[13px] leading-relaxed text-white/60">No payment on this page. We will contact you to understand your volume and requirements.</p>
          </div>
          <ol className="grid gap-3">
            {["Enquiry", "Quotation", "Documentation", "Execution"].map((step, index) => (
              <li key={step} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/6 px-4 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#178F6B] text-[13px] font-semibold">{String(index + 1).padStart(2, "0")}</span>
                <span className="text-[16px] font-medium">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
        <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">One system from requirement to delivery</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {how.map((step) => (
            <article key={step.n} className="rounded-2xl border border-[#E3EAEF] bg-white p-5">
              <p className="text-[13px] font-semibold tracking-wide text-[#178F6B]">{step.n}</p>
              <h3 className="mt-2 text-[17px] font-semibold">{step.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[#5C6E7C]">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
          <h2 className="max-w-3xl text-[28px] font-semibold tracking-tight sm:text-[32px]">Fertiliser procurement is a recurring decision, not a one-time transaction.</h2>
          <div className="mt-8 overflow-hidden rounded-2xl border border-[#E3EAEF]">
            <div className="grid grid-cols-2 bg-[#F7FAFB] text-[13px] font-semibold tracking-wide text-[#5C6E7C] uppercase">
              <p className="px-5 py-3">Without AQ ZERO</p>
              <p className="px-5 py-3">With AQ ZERO</p>
            </div>
            {without.map((line, index) => (
              <div key={line} className="grid grid-cols-2 border-t border-[#E3EAEF] text-[15px] leading-relaxed">
                <p className="px-5 py-4 text-[#5C6E7C]">{line}</p>
                <p className="bg-[#F3FBF7] px-5 py-4 font-medium text-[#0E3B2E]">{withZero[index]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-2">
        <div>
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">See the market before you commit capital.</h2>
          <ul className="mt-6 space-y-3">
            {market.map((line) => (
              <li key={line} className="flex gap-3 text-[16px] leading-relaxed">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#178F6B]" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-[#E3EAEF] bg-white p-6">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-[#178F6B] uppercase">Illustrative market view</p>
          <p className="mt-3 text-[18px] font-semibold">Urea · destination indication</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5C6E7C]">Supplier cost, freight, and the stated fee on one line, before the commitment is made.</p>
          <div className="mt-5 grid grid-cols-3 gap-3 text-[13px]">
            {[["Supplier", "USD 340"], ["Freight", "USD 42"], ["Fee", "Stated"]].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#F3F6F8] px-3 py-3">
                <p className="text-[#5C6E7C]">{label}</p>
                <p className="mt-1 font-semibold">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">What you receive with AQ ZERO</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {receive.map((item) => (
              <article key={item.title} className="rounded-2xl border border-[#E3EAEF] p-5">
                <h3 className="text-[17px] font-semibold">{item.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#5C6E7C]">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
        <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">Who AQ ZERO is for</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {who.map((item) => (
            <article key={item.title} className="rounded-2xl bg-[#071E36] p-6 text-white">
              <h3 className="text-[18px] font-semibold">{item.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-white/72">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">AQ ZERO pricing</h2>
          <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-[#5C6E7C]">Annual figures for a 12-month commitment. Joining the waitlist does not start a payment.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {prices.map((tier) => (
              <article key={tier.name} className="rounded-2xl border border-[#E3EAEF] p-6">
                <h3 className="text-[18px] font-semibold">{tier.name}</h3>
                <p className="mt-3 text-[36px] font-semibold tracking-tight">{tier.price}</p>
                <p className="text-[14px] text-[#5C6E7C]">per year</p>
                <p className="mt-4 text-[14px] leading-relaxed text-[#5C6E7C]">{tier.note}</p>
              </article>
            ))}
          </div>
          <div className="mt-8">
            <Join waitlist={waitlist} label="Join the AQ ZERO waitlist" />
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-2">
        <div>
          <h2 className="text-[28px] font-semibold tracking-tight">Our service commitment</h2>
          <ul className="mt-6 space-y-4">
            {promise.map((item) => (
              <li key={item.title}>
                <p className="font-semibold">{item.title}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-[#5C6E7C]">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-[28px] font-semibold tracking-tight">Built on fertiliser-market experience</h2>
          <ul className="mt-6 space-y-3">
            {experience.map((line) => (
              <li key={line} className="rounded-xl bg-white px-4 py-3 text-[15px] leading-relaxed">{line}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-[#071E36] text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-5 py-16 sm:px-8">
          <h2 className="text-[32px] font-semibold tracking-tight">Be first to access AQ ZERO</h2>
          <p className="max-w-xl text-[16px] leading-relaxed text-white/72">Join the waitlist. We will write when a place opens and confirm the volume that fits your business.</p>
          <Join waitlist={waitlist} label="Join the AQ ZERO waitlist" light />
        </div>
      </section>
    </div>
  );
}
