import { PageHeader, Card, btnPrimary, btnSecondary } from "@/components/admin/ui";
import { weekStatusLabel } from "@/lib/aq-zero/labels";
import { listPriceWeeks, listWeeklyQuotes, weekLabel, weekWhen } from "@/lib/aq-zero/store";
import { openWeekAction, sendRequestAction } from "@/app/admin/aq-zero/actions";

export const dynamic = "force-dynamic";

export default async function PriceWeeksPage() {
  const [weeks, quotes] = await Promise.all([listPriceWeeks(), listWeeklyQuotes()]);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Price weeks"
        description="A week collects supplier replies in supplier quotes, then you publish one at-cost price per product line."
        actions={<form action={openWeekAction}><button className={btnPrimary} type="submit">Open next week</button></form>}
      />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-[13px]">
          <thead className="border-b border-border text-[11px] uppercase tracking-wide text-dim">
            <tr>
              <th className="px-4 py-3 font-semibold">Week</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Deadline</th>
              <th className="px-4 py-3 font-semibold">Replies</th>
              <th className="px-4 py-3 font-semibold">Send</th>
            </tr>
          </thead>
          <tbody>
            {weeks.length === 0 ? (
              <tr><td className="px-4 py-8 text-mid" colSpan={5}>No price week yet. Open one when you are ready to ask suppliers.</td></tr>
            ) : weeks.map((week) => {
              const id = String(week.id);
              const when = weekWhen(week);
              const count = quotes.filter((quote) => quote.weekId === id || !quote.weekId).length;
              return (
                <tr key={id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-ink">{weekLabel(week)}</td>
                  <td className="px-4 py-3 text-mid">{weekStatusLabel(String(week.status))}</td>
                  <td className="px-4 py-3 text-mid">{when.deadline} UK</td>
                  <td className="px-4 py-3 text-mid">{count}</td>
                  <td className="px-4 py-3">
                    <form action={sendRequestAction}>
                      <input type="hidden" name="weekId" value={id} />
                      <button className={btnSecondary} type="submit">Send WeChat price request</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <p className="mt-3 text-[12.5px] text-dim">Nothing is sent until you press Send. Each supplier with a WeChat contact receives only the products listed on their supplier record. Replies are saved in supplier quotes with kind Weekly.</p>
    </div>
  );
}
