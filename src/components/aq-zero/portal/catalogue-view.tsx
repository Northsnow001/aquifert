"use client";

import { useMemo, useState } from "react";
import { CatalogueToolbar, type CatalogueView } from "@/components/aq-zero-design/features/zero/catalogue/CatalogueToolbar";
import { ProductTable } from "@/components/aq-zero-design/features/zero/catalogue/ProductTable";
import { ProductTile } from "@/components/aq-zero-design/features/zero/catalogue/ProductTile";
import { PageHeader } from "@/components/aq-zero-design/ui/page-header";
import { EmptyState } from "@/components/aq-zero-design/ui/states";
import type { CatalogueProduct, ProductCategory } from "@/components/aq-zero-design/types";

export function CatalogueView({
  products,
  mine,
  eyebrow,
  initialQuery = "",
}: {
  products: CatalogueProduct[];
  mine: string[];
  eyebrow: string;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<ProductCategory | "All">("All");
  const [mineOnly, setMineOnly] = useState(false);
  const [view, setView] = useState<CatalogueView>("grid");
  const chosen = useMemo(() => new Set(mine.map((name) => name.toLowerCase())), [mine]);
  const isMine = (product: CatalogueProduct) => chosen.has(product.name.toLowerCase());
  const items = products.filter((product) => {
    const text = `${product.name} ${product.spec} ${product.origin}`.toLowerCase();
    return (category === "All" || product.category === category)
      && (!mineOnly || isMine(product))
      && (!query.trim() || text.includes(query.trim().toLowerCase()));
  });
  return (
    <>
      <PageHeader
        eyebrow={eyebrow}
        title="Catalogue"
        description="Products the desk has made visible for AQ Zero, with this week’s published at-cost price."
        actions={<span className="text-sm font-semibold text-ink-muted">{items.length} of {products.length} products</span>}
      />
      <CatalogueToolbar query={query} onQuery={setQuery} category={category} onCategory={setCategory} mineOnly={mineOnly} onMineOnly={setMineOnly} view={view} onView={setView} />
      {items.length === 0 ? (
        <div className="rounded-card border border-line bg-white"><EmptyState title="No product matches that search" description="Try another name or clear the filters." /></div>
      ) : null}
      {items.length > 0 && view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {items.map((product) => <ProductTile key={product.id} product={product} mine={isMine(product)} />)}
        </div>
      ) : null}
      {items.length > 0 && view === "list" ? <ProductTable products={items} isMine={isMine} /> : null}
      <p className="text-xs text-ink-subtle">Prices are at cost, as quoted by suppliers and published by the desk. No margin is added.</p>
    </>
  );
}
