import { PageHeader } from "@/components/admin/ui";
import { ProductBoard } from "@/components/admin/trade/product-board";
import { listCatalogueRows } from "@/lib/trade/product-catalogue-store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const rows = await listCatalogueRows().catch(() => []);
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        crumbs={[{ href: "/admin/trade", label: "Trade book" }]}
        title="Products"
        description="Product names, with fertiliser specifications under each name. Suppliers confirm the product name. Quote requests use that name, and the specification stays on the RFQ."
      />
      <ProductBoard initial={rows} />
    </div>
  );
}
