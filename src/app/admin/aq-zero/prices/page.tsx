import { PageHeader, Card } from "@/components/admin/ui";
import { formatDeadline } from "@/lib/aq-zero/dates";
import { formatTonnePrice } from "@/lib/aq-zero/money";
import { listCostLines, listLivePrices } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

export default async function PublishedPricesPage() {
  const prices = await listLivePrices();
  const lines = [];
  for (const price of prices) lines.push({ price, costs: await listCostLines(String(price.id)) });
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Published prices" description="These are the at-cost prices subscribers see. Each total is the sum of its cost lines." />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-[13px]">
          <thead className="border-b border-border text-[11px] uppercase tracking-wide text-dim">
            <tr>
              {["Product", "Basis", "Location", "Price", "Source", "Valid until"].map((heading) => (
                <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 ? (
              <tr><td className="px-4 py-8 text-mid" colSpan={6}>No live AQ Zero price yet.</td></tr>
            ) : lines.map(({ price, costs }) => (
              <tr key={String(price.id)} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-medium text-ink">{String(price.product_label)}</td>
                <td className="px-4 py-3 text-mid">{String(price.basis || "—")}</td>
                <td className="px-4 py-3 text-mid">{String(price.location || "—")}</td>
                <td className="px-4 py-3 text-ink">
                  {formatTonnePrice(Number(price.price_minor) || 0, String(price.currency || "USD"))}
                  <span className="mt-1 block text-[12px] text-dim">{costs.map((cost) => `${String(cost.label)} ${formatTonnePrice(Number(cost.amount_minor) || 0, String(cost.currency || price.currency || "USD"))}`).join(" · ") || "All costs shown at cost. No margin added."}</span>
                </td>
                <td className="px-4 py-3 text-mid">{String(price.source) === "SUPPLIER" ? "Supplier quote" : "Manual"}</td>
                <td className="px-4 py-3 text-mid">{formatDeadline(price.valid_until ? String(price.valid_until) : null)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
