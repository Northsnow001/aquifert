import type { Metadata } from "next";
import { AppHeading } from "@/components/hub/app-heading";
import { Disclaimer } from "@/components/hub/kit";
import { NitrogenUsage } from "@/components/hub/nitrogen/usage-meter";
import { NitrogenWorkspace, type ReportRow } from "@/components/hub/nitrogen/workspace";
import { longDay, shortDay } from "@/components/hub/plans/shared";
import { getHubAccess } from "@/lib/aq-modules/access";
import { listNitrogenReports, nitrogenReportsThisMonth } from "@/lib/aq-modules/members";
import { limitFor } from "@/lib/aq-modules/types";
import { activePorts, getFreightDesk, nextReset } from "@/lib/freight-desk/store";
import { reportTopic } from "@/lib/nitrogen/engine";
import { fill } from "@/lib/site-content/app-sections";
import { getSiteContent } from "@/lib/site-content/store";

export const metadata: Metadata = { title: "Nitrogen Report" };
export const dynamic = "force-dynamic";
/** Generating a report waits for the knowledge search and the AI writer, which can take up to 90 seconds. */
export const maxDuration = 120;

export default async function NitrogenReportPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const [{ user, admin, modules }, query, site] = await Promise.all([getHubAccess(), searchParams, getSiteContent()]);
  const copy = site.hubNitrogen;
  const [reports, used, freight] = await Promise.all([listNitrogenReports(user), nitrogenReportsThisMonth(user), getFreightDesk()]);
  const limit = admin ? 0 : limitFor(modules.limits.nitrogenReports, user.plan);
  const keep = admin ? 0 : limitFor(modules.limits.savedReports, user.plan);
  const resets = shortDay(nextReset());
  const rows: ReportRow[] = reports.map((item) => ({
    id: item.id,
    refNo: item.refNo,
    topic: reportTopic(item.answers),
    country: item.answers?.destinationCountry ?? "",
    date: longDay(item.at),
  }));

  return (
    <div className="flex flex-col gap-5 pb-2">
      <AppHeading page="hubNitrogen" guide="nitrogen" />
      <NitrogenUsage used={used} limit={limit} resets={resets} copy={copy.allowance} />
      <NitrogenWorkspace
        reports={rows}
        ports={activePorts(freight)}
        limitReached={limit > 0 && used >= limit}
        startOpen={query.new === "1" && !(limit > 0 && used >= limit)}
        limitNote={fill(copy.notes.limit, { limit, date: resets })}
        keepNote={keep > 0 ? fill(copy.notes.keep, { keep }) : copy.notes.keepAll}
        copy={copy.reports}
        form={{ hero: copy.hero, destination: copy.destination, programme: copy.programme, shipment: copy.shipment, actions: copy.actions }}
      />
      <Disclaimer>{copy.notes.disclaimer}</Disclaimer>
    </div>
  );
}
