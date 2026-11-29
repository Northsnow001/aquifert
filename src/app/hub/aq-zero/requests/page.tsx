import { btnSecondary } from "@/components/app/form";
import { formatWhen } from "@/lib/aq-zero/dates";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { requestStatusLabel } from "@/lib/aq-zero/labels";
import { memberRequests } from "@/lib/aq-zero/members";
import { withdrawAction } from "@/app/hub/aq-zero/actions";

export const dynamic = "force-dynamic";

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { user } = await aqZeroGate("/hub/aq-zero/requests");
  const { sent } = await searchParams;
  const requests = await memberRequests(user.id);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <h1 className="text-[26px] font-semibold text-ink">Firm offer requests</h1>
      {sent ? <p className="rounded-xl border border-[#cdebd8] bg-[#f1faf4] px-4 py-3 text-[15px] text-[#1f7a45]">Request {sent} has been sent to the desk.</p> : null}
      <div className="aq-card overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[14px]">
          <thead className="border-b border-border text-[12px] uppercase tracking-wide text-dim">
            <tr>{["Request", "Date", "Status", ""].map((heading) => <th key={heading || "action"} className="px-4 py-3 font-semibold">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {requests.length === 0 ? (
              <tr><td className="px-4 py-8 text-mid" colSpan={4}>You have not sent a firm offer request yet.</td></tr>
            ) : requests.map((request) => (
              <tr key={String(request.id)} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-medium text-ink">{String(request.code)}</td>
                <td className="px-4 py-3 text-mid">{formatWhen(request.submitted_at ? String(request.submitted_at) : null)}</td>
                <td className="px-4 py-3 text-mid">{requestStatusLabel(String(request.status))}</td>
                <td className="px-4 py-3">
                  {String(request.status) === "submitted" ? (
                    <form action={withdrawAction}>
                      <input type="hidden" name="requestId" value={String(request.id)} />
                      <button className={btnSecondary} type="submit">Withdraw</button>
                    </form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
