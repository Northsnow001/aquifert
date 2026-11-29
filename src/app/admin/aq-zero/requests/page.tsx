import { PageHeader, Card } from "@/components/admin/ui";
import { replyWindow } from "@/lib/aq-zero/admin-path";
import { requestStatusLabel } from "@/lib/aq-zero/labels";
import { formatWhen } from "@/lib/aq-zero/dates";
import { adminRequests } from "@/lib/aq-zero/members";
import { loadSettings } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

export default async function AdminRequestsPage() {
  const [requests, settings] = await Promise.all([adminRequests(), loadSettings()]);
  const hours = settings.settings.firmOfferReplyHours;
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Firm offer requests" description="Buyers ask at the published at-cost price. There is no margin and no indication step." />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="border-b border-border text-[11px] uppercase tracking-wide text-dim">
            <tr>
              {["Request", "Received", "Member", "Status", "Reply window"].map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 ? (
              <tr><td className="px-4 py-8 text-mid" colSpan={5}>No firm offer request yet.</td></tr>
            ) : requests.map((request) => (
              <tr key={String(request.id)} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-medium text-ink">{String(request.code)}</td>
                <td className="px-4 py-3 text-mid">{formatWhen(request.submitted_at ? String(request.submitted_at) : null)}</td>
                <td className="px-4 py-3 text-mid">{String(request.member_id)}</td>
                <td className="px-4 py-3 text-mid">{requestStatusLabel(String(request.status))}</td>
                <td className="px-4 py-3 text-mid">{["submitted", "sent"].includes(String(request.status)) ? replyWindow(request.submitted_at ? String(request.submitted_at) : null, hours) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
