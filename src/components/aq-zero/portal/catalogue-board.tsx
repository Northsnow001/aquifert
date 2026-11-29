"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { productImage, visibleCatalogue, type CatalogueProduct } from "@/lib/aq-zero/welcome";

export function CatalogueBoard({ products, mine }: { products: (CatalogueProduct & { price: string })[]; mine: string[] }) {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const categories = useMemo(() => ["All", ...Array.from(new Set(products.map((product) => product.category).filter(Boolean)))], [products]);
  const rows = visibleCatalogue(products, { query, category, mineOnly, mine });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <label className="aqz-search" style={{ background: "#fff", borderColor: "var(--aqz-input)", color: "var(--aqz-ink)", width: "min(420px, 100%)" }}>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by product, grade or origin" aria-label="Search the catalogue" style={{ color: "var(--aqz-ink)" }} />
        </label>
        <button type="button" className="aqz-chip" aria-pressed={mineOnly} onClick={() => setMineOnly(!mineOnly)}>My products only</button>
        <button type="button" className="aqz-chip" aria-pressed={view === "grid"} onClick={() => setView("grid")}>Tiles</button>
        <button type="button" className="aqz-chip" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {categories.map((item) => <button key={item} type="button" className="aqz-chip" aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      {rows.length === 0 ? <p className="aqz-card" style={{ padding: 18 }}>No AQ Zero product matches.</p> : view === "grid" ? (
        <div className="aqz-grid">
          {rows.map((product) => <Product key={product.id} product={product} />)}
        </div>
      ) : (
        <div className="aqz-card aqz-scroll">
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
            <thead><tr>{["Product", "Grade", "Origin", "Price"].map((heading) => <th key={heading} style={{ textAlign: "left", padding: 12, fontSize: 11, letterSpacing: "0.08em", color: "var(--aqz-muted)" }}>{heading.toUpperCase()}</th>)}</tr></thead>
            <tbody>
              {rows.map((product) => (
                <tr key={product.id}><td style={{ padding: 12 }}>{product.name}</td><td style={{ padding: 12 }}>{product.grade || "—"}</td><td style={{ padding: 12 }}>{product.origin || "—"}</td><td style={{ padding: 12 }}>{product.price}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Product({ product }: { product: CatalogueProduct & { price: string } }) {
  const image = productImage(product.name);
  return (
    <article className="aqz-card" style={{ padding: 16 }}>
      {image ? <img src={image} alt="" width={72} height={72} style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 12 }} /> : null}
      <h2 style={{ fontSize: 16, fontWeight: 800, marginTop: 10 }}>{product.name}</h2>
      <p style={{ color: "var(--aqz-muted)" }}>{[product.grade, product.origin].filter(Boolean).join(" · ") || product.category}</p>
      <p style={{ marginTop: 8, fontWeight: 700 }}>{product.price}</p>
      <Link href="/hub/aq-zero">View on my week</Link>
    </article>
  );
}
