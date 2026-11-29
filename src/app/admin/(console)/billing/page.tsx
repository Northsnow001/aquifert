import { PageHeader } from "@/components/admin/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { londonWhen } from "@/lib/billing/view";

export const dynamic = "force-dynamic";

export default async function AdminBillingPage() {
  const db = createAdminClient();
  const audit = db ? await db.from("billing_audit").select("id, email, action, detail, created_at").order("created_at", { ascending: false }).limit(100) : { data: null, error: { message: "No database" } };
  const rows = audit.data ?? [];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Billing" description="Cancellations and account deletions. Invoice files stay in Stripe." crumbs={[{ href: "/admin/members", label: "Members" }]} />
      {audit.error ? <p className="mb-4 text-[13.5px] text-mid">The billing audit table is not available yet. Run supabase/migrations/022_billing_audit.sql.</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-border bg-white">
        <table className="w-full min-w-[720px] text-left text-[13.5px]">
          <thead className="border-b border-border bg-s2/60 text-[11px] uppercase tracking-wide text-dim">
            <tr>
              <th className="px-4 py-2 font-semibold">When</th>
              <th className="px-4 py-2 font-semibold">Who</th>
              <th className="px-4 py-2 font-semibold">Action</th>
              <th className="px-4 py-2 font-semibold">Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-mid" colSpan={4}>No billing events yet.</td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={String(row.id)} className="border-b border-border last:border-b-0">
                  <td className="whitespace-nowrap px-4 py-2.5 text-ink">{row.created_at ? londonWhen(String(row.created_at)) : "—"}</td>
                  <td className="px-4 py-2.5 text-ink">{row.email || "—"}</td>
                  <td className="px-4 py-2.5 text-mid">{row.action}</td>
                  <td className="px-4 py-2.5 text-mid">{row.detail}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
