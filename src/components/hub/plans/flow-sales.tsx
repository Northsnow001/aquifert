import { PlanWaitlistButton, type WaitlistButtonProps } from "@/components/hub/plans/plan-waitlist-button";

const cta = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#178F6B] px-6 text-[15px] font-semibold text-white shadow-[0_12px_28px_-16px_rgb(23_143_107/0.95)] transition hover:bg-[#147a5c] active:scale-[0.98]";

const path = [
  { n: "01", title: "See the market", body: "Pricing, freight, trade flows, and what is loading for the destinations you follow." },
  { n: "02", title: "Understand the movement", body: "Why a price moved, and whether supply is tightening or increasing." },
  { n: "03", title: "Apply it to your business", body: "A view built around your products, origins, and destinations." },
  { n: "04", title: "Act with greater clarity", body: "Decide when to buy, sell, price, source, or commit capital." },
];

const questions = [
  "When should we buy or sell?",
  "How should we price?",
  "Where should we source?",
  "What is loading for our destination?",
  "Is supply tightening or increasing?",
  "What does the movement mean for our book?",
];

const steps = [
  { n: "01", title: "Define your profile", body: "Products, origins, destinations, and the decisions you make." },
  { n: "02", title: "Configure your access", body: "The coverage that matches that profile." },
  { n: "03", title: "Monitor relevant activity", body: "Pricing, freight, flows, and vessel loading that touch your book." },
  { n: "04", title: "Apply trader-level analysis", body: "What the movement means, from people who work in these markets." },
  { n: "05", title: "Receive ongoing updates", body: "A weekly update, a weekly call, and profile-based notes." },
];

const receive = [
  { title: "Personalised dashboard", body: "The products and destinations on your profile, in one view." },
  { title: "Weekly AQ Fertiliser Update", body: "A written view of what moved and why." },
  { title: "Weekly market call", body: "A call with the desk on the week in the market." },
  { title: "Profile-based updates", body: "Twice-weekly notes by email, WhatsApp, or Telegram." },
];

const coverage = ["Product pricing", "Freight pricing", "Paper-market pricing", "Futures", "Import and export", "Vessel loading", "Supply and demand", "Production and inventory", "Industry intelligence"];

const chips = [
  ["N", "Nitrogen"],
  ["P", "Phosphates"],
  ["WS", "Water-solubles"],
  ["K", "Potassium"],
  ["RM", "Key raw materials"],
];

const prices = [
  { name: "Market Access", price: "$3,200", note: "The market view for your products and destinations." },
  { name: "Professional", price: "$9,000", note: "The view, the weekly update, and the weekly call." },
  { name: "Strategic", price: "$80,000", note: "A working relationship for organisations that commit capital at scale." },
];

const vessels = [
  ["Granular urea", "Middle East", "West Africa", "Loading"],
  ["DAP", "Morocco", "India", "Loading"],
  ["Ammonium sulphate", "China", "SE Asia", "Loading"],
];

function Join({ waitlist, label, light = false }: { waitlist: WaitlistButtonProps; label: string; light?: boolean }) {
  return (
    <PlanWaitlistButton
      {...waitlist}
      programme="analytics"
      only={["analytics"]}
      label={label}
      className={light ? `${cta} bg-white text-[#071E36] hover:bg-[#E8F6F1]` : cta}
    />
  );
}

export function FlowSalesPage({ waitlist }: { waitlist: WaitlistButtonProps }) {
  return (
    <div className="-mx-3 bg-[#F3F6F8] text-[#10253C] sm:-mx-6 lg:-mx-8">
      <section className="bg-[#071E36] text-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
          <p className="text-[13px] font-semibold tracking-[0.16em] text-[#7DDBB8] uppercase">AQ FLOW by Aquifert</p>
          <h1 className="mt-4 max-w-3xl text-[34px] leading-[1.12] font-semibold sm:text-[44px]">See what is happening in the fertiliser market before you buy, sell, price, source, or commit capital.</h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-white/78">AQ FLOW combines fertiliser pricing, freight, trade flows, supply and demand signals, and trader-level analysis into a personalised market view. Know what is moving, understand why it is moving, and make better-informed commercial decisions.</p>
          <div className="mt-8">
            <Join waitlist={waitlist} label="Join the AQ FLOW waitlist" light />
          </div>
          <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-white/60">For manufacturers, distributors, traders, procurement managers, and management. Coverage of nitrogen, phosphates, water-solubles, potassium, and key raw materials, excluding sanctioned or restricted regions.</p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
        <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">From market signal to commercial decision</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {path.map((step) => (
            <article key={step.n} className="rounded-2xl border border-[#E3EAEF] bg-white p-5">
              <p className="text-[13px] font-semibold tracking-wide text-[#178F6B]">{step.n}</p>
              <h3 className="mt-2 text-[17px] font-semibold">{step.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[#5C6E7C]">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-2">
          <div>
            <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">The market is moving. The question is whether you can see what is driving it.</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-[#5C6E7C]">The problem is not simply access to more data. It is understanding which information matters, what it means, and how it applies to the decision in front of you.</p>
          </div>
          <ul className="grid content-start gap-3">
            {questions.map((line) => (
              <li key={line} className="rounded-xl border border-[#E3EAEF] px-4 py-3 text-[15px]">{line}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
        <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">See what is loading for your destination</h2>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E3EAEF] bg-white">
          <table className="w-full min-w-[640px] text-left text-[14px]">
            <thead className="bg-[#F7FAFB] text-[12px] tracking-wide text-[#5C6E7C] uppercase">
              <tr>
                {["Product", "Origin", "Destination", "Market indication"].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vessels.map((row) => (
                <tr key={row[0]} className="border-t border-[#E3EAEF]">
                  {row.map((cell) => (
                    <td key={cell} className="px-4 py-3">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[13px] text-[#5C6E7C]">Illustrative example. Current vessel-loading information is part of AQ FLOW once your access is open.</p>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">How AQ FLOW works</h2>
          <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-[#5C6E7C]">Built on more than 30 years of combined fertiliser-market experience.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-5">
            {steps.map((step) => (
              <article key={step.n} className="rounded-2xl border border-[#E3EAEF] p-4">
                <p className="text-[13px] font-semibold text-[#178F6B]">{step.n}</p>
                <h3 className="mt-2 text-[16px] font-semibold">{step.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#5C6E7C]">{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
        <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">What you receive with AQ FLOW</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {receive.map((item) => (
            <article key={item.title} className="rounded-2xl border border-[#E3EAEF] bg-white p-5">
              <h3 className="text-[17px] font-semibold">{item.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[#5C6E7C]">{item.body}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 rounded-2xl bg-[#071E36] p-6 text-white">
          <h3 className="text-[17px] font-semibold">Market coverage</h3>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {coverage.map((item) => (
              <li key={item} className="text-[14px] text-white/80">{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">Who it is for</h2>
          <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-[#5C6E7C]">Manufacturers, distributors, traders, procurement managers, and management.</p>
          <ul className="mt-6 flex flex-wrap gap-3">
            {chips.map(([mark, name]) => (
              <li key={mark} className="inline-flex items-center gap-2 rounded-full border border-[#E3EAEF] bg-[#F7FAFB] px-4 py-2 text-[14px]">
                <span className="font-semibold text-[#178F6B]">{mark}</span>
                {name}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1.4fr_0.6fr] lg:items-center">
        <div>
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">Built by people who work in these markets</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-[#5C6E7C]">We do not claim to predict the future. We show what is moving, why it is moving, and how that applies to the commercial decision in front of you.</p>
        </div>
        <p className="rounded-2xl bg-[#071E36] px-6 py-8 text-white">
          <span className="block text-[40px] font-semibold">30+</span>
          <span className="mt-1 block text-[15px] leading-relaxed text-white/75">years of combined fertiliser-market experience</span>
        </p>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">AQ FLOW pricing</h2>
          <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-[#5C6E7C]">A 12-month commitment, with cancellation available after six months. Joining the waitlist does not start a payment.</p>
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
            <Join waitlist={waitlist} label="Join the AQ FLOW waitlist" />
          </div>
        </div>
      </section>

      <section className="bg-[#071E36] text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-5 py-16 sm:px-8">
          <h2 className="max-w-2xl text-[32px] font-semibold tracking-tight">Be first to access AQ FLOW</h2>
          <p className="max-w-xl text-[16px] leading-relaxed text-white/72">Join the waitlist. We will write when a place opens. There is no subscription to start from this page.</p>
          <Join waitlist={waitlist} label="Join the AQ FLOW waitlist" light />
          <p className="text-[12px] leading-relaxed text-white/50">AQ FLOW by Aquifert Limited (Co. No. 14506592) · 71-75 Shelton Street, London WC2H 9JQ · Global coverage excluding sanctioned or restricted regions.</p>
        </div>
      </section>
    </div>
  );
}
