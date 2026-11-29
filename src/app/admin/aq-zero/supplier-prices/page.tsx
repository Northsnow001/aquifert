import { PageHeader, Card, input, label, btnPrimary, btnSecondary } from "@/components/admin/ui";
import { quoteStatusLabel } from "@/lib/aq-zero/labels";
import { formatWhen } from "@/lib/aq-zero/dates";
import { formatTonnePrice, toMinor } from "@/lib/aq-zero/money";
import { currentWeek, listWeeklyQuotes, weekLabel } from "@/lib/aq-zero/store";
import { manualQuoteAction, reviewQuoteAction } from "@/app/admin/aq-zero/actions";

export const dynamic = "force-dynamic";

export default async function SupplierPricesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const query = await searchParams;
  const week = await currentWeek();
  const quotes = await listWeeklyQuotes(week ? String(week.id) : undefined);
  const status = query.status ?? "";
  const term = (query.q ?? "").trim().toLowerCase();
  const rows = quotes.filter((quote) => {
    if (status && quote.status !== status) return false;
    if (!term) return true;
    return `${quote.supplierName} ${quote.productLabel} ${quote.basis} ${quote.location}`.toLowerCase().includes(term);
  });
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Supplier prices"
        description={week ? `${weekLabel(week)}. Weekly replies and hand-entered prices both live in supplier quotes.` : "Weekly replies and hand-entered prices both live in supplier quotes."}
      />
      <form className="mb-4 flex flex-wrap items-end gap-3" method="get">
        <label className={label}>Search
          <input className={`${input} mt-1`} name="q" defaultValue={query.q ?? ""} placeholder="Product or supplier" />
        </label>
        <label className={label}>Status
          <select className={`${input} mt-1`} name="status" defaultValue={status}>
            <option value="">All</option>
            <option value="received">Needs check</option>
            <option value="firm">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="superseded">Superseded</option>
          </select>
        </label>
        <button className={btnSecondary} type="submit">Filter</button>
      </form>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-[13px]">
          <thead className="border-b border-border text-[11px] uppercase tracking-wide text-dim">
            <tr>
              {["Received", "Supplier", "Response", "Product", "Price", "Basis", "Location", "Source", "Status", ""].map((heading) => (
                <th key={heading || "actions"} className="px-3 py-3 font-semibold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td className="px-4 py-8 text-mid" colSpan={10}>No weekly supplier prices match this filter.</td></tr>
            ) : rows.map((quote) => (
              <tr key={quote.id} className="border-b border-border align-top last:border-0">
                <td className="px-3 py-3 text-mid">{formatWhen(quote.receivedAt)}</td>
                <td className="px-3 py-3 text-ink">{quote.supplierName}{quote.unmatched ? " · Unmatched" : ""}{quote.late ? " · Late" : ""}</td>
                <td className="max-w-md whitespace-pre-wrap px-3 py-3 text-[13px] text-ink">{quote.rawMessage || "—"}</td>
                <td className="px-3 py-3 text-ink">{quote.productLabel}</td>
                <td className="px-3 py-3 text-ink">{quote.unitPrice != null ? formatTonnePrice(toMinor(quote.unitPrice, quote.currency), quote.currency) : "—"}</td>
                <td className="px-3 py-3 text-mid">{quote.basis || "—"}</td>
                <td className="px-3 py-3 text-mid">{quote.location || "—"}</td>
                <td className="px-3 py-3 text-mid">{quote.source}</td>
                <td className="px-3 py-3 text-mid">{quoteStatusLabel(quote.status)}{quote.flags.includes("big_move") ? " · Big move" : ""}</td>
                <td className="px-3 py-3">
                  {quote.status === "received" ? (
                    <div className="flex flex-col gap-2">
                      <form action={reviewQuoteAction}>
                        <input type="hidden" name="quoteId" value={quote.id} />
                        <input type="hidden" name="decision" value="accept" />
                        <button className={btnSecondary} type="submit">Accept</button>
                      </form>
                      <form action={reviewQuoteAction} className="flex gap-2">
                        <input type="hidden" name="quoteId" value={quote.id} />
                        <input type="hidden" name="decision" value="reject" />
                        <input className={input} name="reason" aria-label="Rejection reason" placeholder="Reason" required />
                        <button className={btnSecondary} type="submit">Reject</button>
                      </form>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card className="mt-4 p-5">
        <h2 className="text-[14.5px] font-semibold text-ink">Add price by hand</h2>
        <p className="mt-1 text-[12.5px] text-dim">A manual price does not need a supplier. It is accepted on save and written into supplier quotes.</p>
        <form action={manualQuoteAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className={label}>Product<input className={`${input} mt-1`} name="product" required /></label>
          <label className={label}>Price per tonne<input className={`${input} mt-1`} name="unitPrice" type="number" min="0" step="0.01" required /></label>
          <label className={label}>Currency<input className={`${input} mt-1`} name="currency" defaultValue="USD" /></label>
          <label className={label}>Basis<input className={`${input} mt-1`} name="basis" placeholder="CFR" /></label>
          <label className={label}>Port or location<input className={`${input} mt-1`} name="location" /></label>
          <label className={label}>Minimum tonnes<input className={`${input} mt-1`} name="minQty" type="number" min="0" step="1" /></label>
          <label className={label}>Packing<input className={`${input} mt-1`} name="packing" /></label>
          <label className={label}>Note<input className={`${input} mt-1`} name="note" placeholder="Agreed by phone" /></label>
          <div className="sm:col-span-2"><button className={btnPrimary} type="submit">Save manual price</button></div>
        </form>
      </Card>
    </div>
  );
}
