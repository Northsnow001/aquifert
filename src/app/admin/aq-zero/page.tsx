import Link from "next/link";
import { PageHeader, Card, CardHeader, btnPrimary } from "@/components/admin/ui";
import { nextAdminStep } from "@/lib/aq-zero/admin-path";
import { quoteStatusLabel, weekStatusLabel } from "@/lib/aq-zero/labels";
import { formatTonnePrice, toMinor } from "@/lib/aq-zero/money";
import { currentWeek, listLivePrices, listWeeklyQuotes, loadSettings, weekLabel, weekWhen } from "@/lib/aq-zero/store";
import { openWeekAction } from "@/app/admin/aq-zero/actions";

export const dynamic = "force-dynamic";

export default async function AqZeroOverviewPage() {
  const [{ settings, ready }, week, quotes, prices] = await Promise.all([
    loadSettings(),
    currentWeek(),
    listWeeklyQuotes(),
    listLivePrices(),
  ]);
  const when = week ? weekWhen(week) : null;
  const needsCheck = quotes.filter((quote) => quote.status === "received").length;
  const accepted = quotes.filter((quote) => quote.status === "firm").length;
  const open = Boolean(week && ["draft", "collecting", "reviewing", "scheduled"].includes(String(week.status)));
  const next = nextAdminStep({ weekOpen: open, received: needsCheck, accepted, live: prices.length });
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="AQ Zero"
        description="Weekly supplier prices are stored in supplier quotes. The price you publish is the price subscribers see. No margin is added."
        actions={<Link href="/admin/aq-zero/supplier-prices" className={btnPrimary}>Supplier prices</Link>}
      />
      {!ready ? (
        <Card className="mb-4 p-5 text-[13.5px] text-mid">Run the database migration supabase/migrations/021_aq_zero.sql before prices can be saved. Until then this menu is ready and existing trade quotes are unchanged.</Card>
      ) : null}
      {!settings.enabled || process.env.AQ_ZERO_ENABLED === "false" ? (
        <Card className="mb-4 p-5 text-[13.5px] text-mid">AQ Zero is switched off for members. Turn it on in Settings, or remove AQ_ZERO_ENABLED=false.</Card>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Weekly replies", String(quotes.length)],
          ["Needs check", String(needsCheck)],
          ["Live prices", String(prices.length)],
          ["This week", week ? weekStatusLabel(String(week.status)) : "Not opened"],
        ].map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-[12px] font-medium text-dim">{label}</p>
            <p className="mt-1 text-[22px] font-semibold text-ink">{value}</p>
          </Card>
        ))}
      </div>
      <Card className="mt-4 p-5">
        <h2 className="text-[16px] font-semibold text-ink">What to do next</h2>
        <p className="mt-1 text-[13.5px] text-mid">{next.detail}</p>
        <Link href={next.href} className={`${btnPrimary} mt-3 inline-flex min-h-11 items-center`}>{next.label}</Link>
        {when ? (
          <ol className="mt-4 grid gap-2 sm:grid-cols-4">
            {[["Request", when.request], ["Deadline", when.deadline], ["Publish", when.publish], ["Valid until", when.valid]].map(([label, value]) => (
              <li key={label} className="rounded-xl border border-border px-3 py-3">
                <p className="text-[12px] font-medium text-dim">{label}</p>
                <p className="mt-1 text-[13.5px] text-ink">{value}</p>
              </li>
            ))}
          </ol>
        ) : null}
      </Card>
      <Card className="mt-4">
        <CardHeader title={week ? weekLabel(week) : "Price week"} meta="Suppliers reply on WeChat. Those replies are saved as weekly supplier quotes." />
        <div className="flex flex-col gap-3 px-5 py-4 text-[13.5px] text-mid">
          {when ? (
            <p>Request {when.request} UK. Deadline {when.deadline} UK. Publish {when.publish} UK. Valid until {when.valid} UK.</p>
          ) : (
            <p>No price week is open yet.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <form action={openWeekAction}><button className={btnPrimary} type="submit">Open price week</button></form>
            <Link href="/admin/aq-zero/publish" className={btnPrimary}>Review and publish</Link>
          </div>
          {quotes[0] ? (
            <p>Latest reply: {quotes[0].supplierName}, {quotes[0].productLabel}, {quotes[0].unitPrice != null ? formatTonnePrice(toMinor(quotes[0].unitPrice, quotes[0].currency), quotes[0].currency) : "no price"}, {quoteStatusLabel(quotes[0].status)}.</p>
          ) : (
            <p>No weekly supplier quote has arrived yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
