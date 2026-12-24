import Link from "next/link";
import { CmsSectionField } from "@/components/cms-preview";
import { myRegistrations } from "@/lib/aq-modules/members";
import { upcomingCalls } from "@/lib/aq-modules/store";
import type { AqModules } from "@/lib/aq-modules/types";
import { listRecords } from "@/lib/data/records";
import { INBOX } from "@/lib/data/tables";
import { isAdminUser } from "@/lib/admin-access";
import type { SessionUser } from "@/lib/session-shared";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

type FreeCard = { eyebrow: string; title: string; body: string; button: string; link: string };
type FreeCopy = { title: string; subtitle: string; cards: FreeCard[] };
type RailCopy = {
  ordersTitle: string;
  ordersBody: string;
  ordersEmpty: string;
  ordersButton: string;
  ordersLink: string;
  callEyebrow: string;
  callTitle: string;
  callFallback: string;
  callButton: string;
  callRegistered: string;
  callLink: string;
  depthTitle: string;
  analyticsLabel: string;
  analyticsBody: string;
  analyticsLink: string;
  zeroLabel: string;
  zeroBody: string;
  zeroLink: string;
};

export function HubFreeStrip({ copy }: { copy: FreeCopy }) {
  return (
    <section className="aq-card min-w-0 px-4 py-5 sm:px-7 sm:py-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 sm:mb-5">
        <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink sm:text-[24px]">
          <CmsSectionField section="free" field="title" text={copy.title} as="span" />
        </h2>
        <CmsSectionField section="free" field="subtitle" text={copy.subtitle} as="p" className="text-[14px] text-mid sm:text-[14.5px]" />
      </div>
      <div className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-5">
        {copy.cards.map((card) => {
          const accent = card.link.includes("order-desk");
          const outline = card.link.includes("community-call");
          return (
            <article
              key={card.link || card.title}
              className={`flex w-[min(78vw,280px)] shrink-0 snap-start flex-col gap-2 rounded-xl border p-4 sm:p-5 md:w-auto md:min-h-[190px] ${
                accent ? "border-2 border-amber-400 bg-amber-50" : "border-border bg-white"
              }`}
            >
              <p className={`text-[11px] font-bold uppercase tracking-[0.1em] ${accent ? "text-amber-800" : "text-teal-700"}`}>{card.eyebrow}</p>
              <h3 className="text-[18px] font-bold text-ink">{card.title}</h3>
              {card.body ? <p className="text-[14px] leading-relaxed text-mid">{card.body}</p> : null}
              <Link
                href={card.link || "/hub"}
                className={`mt-auto inline-flex w-fit text-[15px] font-bold no-underline ${
                  accent ? "rounded-lg bg-amber-600 px-4 py-2.5 text-white hover:bg-amber-700" : outline ? "rounded-lg border border-blue px-3.5 py-2 text-blue" : "text-blue hover:underline"
                }`}
              >
                {card.button}
                {accent || outline ? "" : " →"}
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
}

export async function HubRail({ user, modules, copy, className = "" }: { user: SessionUser; modules: AqModules; copy: RailCopy; className?: string }) {
  const [registrations, requests] = await Promise.all([myRegistrations(user), listRecords(INBOX, { email: user.email, limit: 8 })]);
  const orders = requests.filter((item) => item.table === "order_enquiries").slice(0, 3);
  const trades = isAdminUser(user);
  const { next } = upcomingCalls(modules);
  const registered = Boolean(next && registrations.some((row) => row.callId === next.id && row.status === "registered"));

  return (
    <aside className={`flex w-full min-w-0 flex-col gap-5 lg:w-[300px] lg:shrink-0 ${className}`}>
      {trades ? <section className="aq-card p-5">
        <h2 className="text-[18px] font-bold text-ink"><CmsSectionField section="rail" field="ordersTitle" text={copy.ordersTitle} as="span" /></h2>
        <CmsSectionField section="rail" field="ordersBody" text={copy.ordersBody} as="p" className="mt-1 text-[14.5px] leading-relaxed text-mid" />
        {orders.length ? (
          <ul className="mt-4 flex flex-col gap-2">
            {orders.map((item) => (
              <li key={item.id}>
                <Link href="/hub/trade" className="block rounded-xl border border-border px-3 py-2.5 no-underline hover:border-blue/30">
                  <p className="text-[14.5px] font-semibold text-ink">
                    {item.payload.quantity ? `${item.payload.quantity} t ` : ""}
                    {item.payload.product || "Enquiry"}
                  </p>
                  <p className="text-[13px] text-mid">Specification: {shownSpecification(item.payload.product || "", item.payload.specification || item.payload.grade || "") || "to confirm"}</p>
                  <p className="text-[13px] text-mid">{item.payload.destination || "With the desk"}</p>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 rounded-[10px] border border-dashed border-border px-4 py-4 text-center text-[15px]">
            <CmsSectionField section="rail" field="ordersEmpty" text={copy.ordersEmpty} as="p" className="text-mid" />
            <Link href={copy.ordersLink || "/hub/order-desk?tab=desk"} className="font-bold text-blue no-underline hover:underline">
              <CmsSectionField section="rail" field="ordersButton" text={copy.ordersButton} as="span" /> →
            </Link>
          </div>
        )}
      </section> : null}

      <section className="rounded-2xl bg-[#0C1C2E] p-6 text-white">
        <CmsSectionField section="rail" field="callEyebrow" text={copy.callEyebrow} as="p" className="text-[12px] font-bold uppercase tracking-[0.1em] text-teal-300" />
        <h2 className="mt-2 text-[20px] font-bold"><CmsSectionField section="rail" field="callTitle" text={copy.callTitle} as="span" /></h2>
        <p className="mt-1 text-[14.5px] text-slate-200">
          {next ? `${when(next.startsAt)} UTC · ${next.durationMinutes} min · Free` : copy.callFallback}
        </p>
        <Link href={copy.callLink || "/hub/community-call"} className="mt-4 flex h-11 items-center justify-center rounded-lg bg-blue text-[16px] font-bold text-white no-underline hover:bg-blue-dim">
          <CmsSectionField section="rail" field={registered ? "callRegistered" : "callButton"} text={registered ? copy.callRegistered : copy.callButton} as="span" />
        </Link>
      </section>

      <section className="aq-card p-5">
        <h2 className="text-[18px] font-bold text-ink"><CmsSectionField section="rail" field="depthTitle" text={copy.depthTitle} as="span" /></h2>
        <Link href={copy.analyticsLink || "/hub/plans/aq-analytics"} className="mt-4 block text-[17px] font-semibold text-blue no-underline hover:underline">
          <CmsSectionField section="rail" field="analyticsLabel" text={copy.analyticsLabel} as="span" /> →
        </Link>
        <CmsSectionField section="rail" field="analyticsBody" text={copy.analyticsBody} as="p" className="text-[14px] text-mid" />
        <div className="my-3 h-px bg-border" />
        <Link href={copy.zeroLink || "/hub/plans/aq-zero"} className="block text-[17px] font-semibold text-blue no-underline hover:underline">
          <CmsSectionField section="rail" field="zeroLabel" text={copy.zeroLabel} as="span" /> →
        </Link>
        <CmsSectionField section="rail" field="zeroBody" text={copy.zeroBody} as="p" className="text-[14px] text-mid" />
      </section>
    </aside>
  );
}
