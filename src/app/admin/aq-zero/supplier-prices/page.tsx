import { PageHeader, Card, input, label, btnPrimary, btnSecondary } from "@/components/admin/ui";
import { bulkRejectAction, bulkReviewAction, manualQuoteAction, reviewQuoteAction } from "@/app/admin/aq-zero/actions";
import { REPLY_CHECK_LABEL, replyChecks } from "@/lib/aq-zero/admin-path";
import { quoteStatusLabel } from "@/lib/aq-zero/labels";
import { formatWhen } from "@/lib/aq-zero/dates";
import { formatTonnePrice, toMinor } from "@/lib/aq-zero/money";
import { currentWeek, listWeeklyQuotes, loadSettings, weekLabel } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

export default async function SupplierPricesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; quote?: string }> }) {
  const query = await searchParams;
  const [week, settings] = await Promise.all([currentWeek(), loadSettings()]);
  const quotes = await listWeeklyQuotes(week ? String(week.id) : undefined);
  const alert = settings.settings.priceAlertPercent;
  const status = query.status ?? "";
  const term = (query.q ?? "").trim().toLowerCase();
  const rows = quotes.filter((quote) => {
    if (status && quote.status !== status) return false;
    if (!term) return true;
    return `${quote.supplierName} ${quote.productLabel} ${quote.basis} ${quote.location}`.toLowerCase().includes(term);
  });
  const checksFor = (quote: (typeof rows)[number]) => replyChecks(quote, quotes, alert);
  const selected = quotes.find((quote) => quote.id === query.quote) ?? null;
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
      <form id="aqz-bulk" action={bulkReviewAction} className="mb-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="decision" value="accept" />
        <button className={`${btnSecondary} min-h-11`} type="submit">Accept selected</button>
        <button className={`${btnSecondary} min-h-11`} type="submit" formAction={bulkRejectAction}>Reject selected</button>
        <input className={input} name="reason" aria-label="Reason for rejecting the selected replies" placeholder="Reason, required to reject" />
      </form>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-[13px]">
          <thead className="border-b border-border text-[11px] uppercase tracking-wide text-dim">
            <tr>
              {["Select", "Received", "Supplier", "Checks", "Product", "Price", "Basis", "Location", "Source", "Status", "Actions"].map((heading) => (
                <th key={heading} className="px-3 py-3 font-semibold">{heading === "Select" || heading === "Actions" ? <span className="sr-only">{heading}</span> : heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td className="px-4 py-8 text-mid" colSpan={11}>No weekly supplier prices match this filter.</td></tr>
            ) : rows.map((quote) => (
              <tr key={quote.id} className="border-b border-border align-top last:border-0">
                <td className="px-3 py-3">{quote.status === "received" ? <input form="aqz-bulk" type="checkbox" name="quoteId" value={quote.id} aria-label={`Select ${quote.productLabel} from ${quote.supplierName}`} className="h-5 w-5" /> : null}</td>
                <td className="px-3 py-3 text-mid">{formatWhen(quote.receivedAt)}</td>
                <td className="px-3 py-3 text-ink">{quote.supplierName}{quote.unmatched ? " · Unmatched" : ""}{quote.late ? " · Late" : ""}</td>
                <td className="px-3 py-3 text-[13px] text-ink">{checksFor(quote).map((check) => REPLY_CHECK_LABEL[check]).join(", ") || "—"}</td>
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
                  <a className="mt-2 inline-flex min-h-11 items-center text-[13px] font-medium text-blue" href={`?quote=${quote.id}`}>Details</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card className="p-4">
        <h2 className="text-[14.5px] font-semibold text-ink">Reply</h2>
        {selected ? (
          <div className="mt-3 flex flex-col gap-2 text-[13px] text-ink">
            <p className="font-medium">{selected.supplierName} · {selected.productLabel}</p>
            <p>{selected.unitPrice != null ? `${formatTonnePrice(toMinor(selected.unitPrice, selected.currency), selected.currency).replace(" / t", " / MT")}` : "No price"}</p>
            <p>{selected.basis || "No basis"} · {selected.location || "No location"}</p>
            <p>{checksFor(selected).map((check) => REPLY_CHECK_LABEL[check]).join(", ") || "No check is raised."}</p>
            <p className="whitespace-pre-wrap text-mid">{selected.rawMessage || "No message was stored."}</p>
          </div>
        ) : <p className="mt-3 text-[13px] text-mid">Choose Details on a reply.</p>}
      </Card>
      </div>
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
