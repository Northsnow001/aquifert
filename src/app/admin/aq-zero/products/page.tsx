import { PageHeader, Card, input, btnSecondary } from "@/components/admin/ui";
import { listCatalogueProducts } from "@/lib/aq-zero/store";
import { productsAction } from "@/app/admin/aq-zero/actions";

export const dynamic = "force-dynamic";

const CATEGORIES = ["Nitrogen", "Phosphate", "Potash", "Compound NPK", "Sulphur", "Speciality"];

export default async function AqZeroProductsPage() {
  const products = await listCatalogueProducts();
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Product catalogue" description="Tick the products subscribers can follow. Names and grades stay in the trade book." />
      <form action={productsAction}>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[13px]">
          <thead className="border-b border-border text-[11px] uppercase tracking-wide text-dim">
            <tr>
              {["Product", "Category", "Minimum MT", "Visible"].map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr><td className="px-4 py-8 text-mid" colSpan={4}>No products are in the trade book yet.</td></tr>
            ) : products.slice(0, 80).map((product) => (
              <tr key={String(product.id)} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <input type="hidden" name="productId" value={String(product.id)} />
                  <p className="font-medium text-ink">{String(product.name)}</p>
                  <p className="text-[12px] text-dim">{String(product.grade || product.code || "")}</p>
                </td>
                <td className="px-4 py-3">
                  <select className={input} name="category" defaultValue={String(product.category || "")} aria-label={`Category for ${String(product.name)}`}>
                    <option value="">Choose</option>
                    {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <input className={input} name="minOrder" type="number" min="0" step="1" defaultValue={product.default_min_order_t == null ? "" : String(product.default_min_order_t)} aria-label={`Minimum order for ${String(product.name)}`} />
                </td>
                <td className="px-4 py-3">
                  <input type="checkbox" name={`visible_${String(product.id)}`} defaultChecked={Boolean(product.aqz_visible)} aria-label={`Visible on AQ Zero: ${String(product.name)}`} className="h-5 w-5" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {products.length ? <button className={`${btnSecondary} mt-4 min-h-11`} type="submit">Save all changes</button> : null}
      </form>
    </div>
  );
}
