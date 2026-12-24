"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  deleteBookRowAction,
  deleteCatalogueProductAction,
  renameCatalogueProductAction,
  saveCatalogueProductAction,
} from "@/app/admin/(console)/trade/actions";
import { EmptyState, btnDanger, btnGhost, btnPrimary, btnSecondary, input, label, textarea } from "@/components/admin/ui";
import { groupCatalogue, type CatalogueGroup, type CatalogueRow } from "@/lib/trade/product-family";

type Sheet =
  | { kind: "product" }
  | { kind: "rename"; product: string }
  | { kind: "spec"; product: string; id: string | null; specification: string; notes: string };

const iconBtn = `${btnGhost} h-8 w-8 px-0`;

export function ProductBoard({ initial }: { initial: CatalogueRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string>("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [product, setProduct] = useState("");
  const [specification, setSpecification] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();
  const groups = useMemo(() => groupCatalogue(initial), [initial]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return groups;
    return groups.filter((group) => {
      if (group.product.toLowerCase().includes(needle)) return true;
      return group.specifications.some((item) => `${item.specification} ${item.code} ${item.notes}`.toLowerCase().includes(needle));
    });
  }, [groups, query]);

  const openProduct = () => {
    setProduct("");
    setSpecification("");
    setNotes("");
    setSheet({ kind: "product" });
  };

  const openRename = (group: CatalogueGroup) => {
    setProduct(group.product);
    setSheet({ kind: "rename", product: group.product });
  };

  const openSpec = (group: CatalogueGroup, spec?: CatalogueGroup["specifications"][number]) => {
    setProduct(group.product);
    setSpecification(spec?.specification ?? "");
    setNotes(spec?.notes ?? "");
    setSheet({ kind: "spec", product: group.product, id: spec?.id ?? null, specification: spec?.specification ?? "", notes: spec?.notes ?? "" });
  };

  const save = () => {
    start(async () => {
      if (!sheet) return;
      if (sheet.kind === "rename") {
        const result = await renameCatalogueProductAction(sheet.product, product);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success("Saved");
        setSheet(null);
        router.refresh();
        return;
      }
      const result = await saveCatalogueProductAction({
        id: sheet.kind === "spec" ? sheet.id : null,
        product,
        specification,
        notes,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Saved");
      setOpen(product.trim());
      setSheet(null);
      router.refresh();
    });
  };

  const removeSpec = (id: string) => {
    if (!window.confirm("Delete this specification? This cannot be undone.")) return;
    start(async () => {
      const result = await deleteBookRowAction("products", id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Deleted");
      router.refresh();
    });
  };

  const removeProduct = (name: string) => {
    if (!window.confirm(`Delete ${name} and its specifications? This cannot be undone.`)) return;
    start(async () => {
      const result = await deleteCatalogueProductAction(name);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Deleted");
      router.refresh();
    });
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[160px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" />
          <input
            className={`${input} pl-9`}
            placeholder="Search products or specifications"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <button type="button" className={btnPrimary} onClick={openProduct}>
          <Plus className="h-4 w-4" />
          Add product
        </button>
      </div>
      <div className="aq-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No products yet" body="Add a product name. Specifications can be added under it." />
        ) : (
          <ul>
            {filtered.map((group) => {
              const expanded = open === group.product || Boolean(query.trim());
              const count = group.specifications.length;
              return (
                <li key={group.product} className="border-b border-border last:border-b-0">
                  <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => setOpen(expanded && !query.trim() ? "" : group.product)}
                    >
                      <p className="text-[14px] font-semibold text-ink">{group.product}</p>
                      <p className="text-[12px] text-dim">
                        {count ? `${count} specification${count === 1 ? "" : "s"}` : "No specification listed"}
                      </p>
                    </button>
                    <button type="button" className={iconBtn} onClick={() => openSpec(group)} aria-label={`Add specification to ${group.product}`} title="Add specification">
                      <Plus className="h-4 w-4" />
                    </button>
                    <button type="button" className={iconBtn} onClick={() => openRename(group)} aria-label={`Rename ${group.product}`} title="Rename">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" className={iconBtn} onClick={() => removeProduct(group.product)} aria-label={`Delete ${group.product}`} title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {expanded ? (
                    <div className="bg-s2/40 px-4 pb-3">
                      {count === 0 ? (
                        <p className="py-2 text-[13px] text-mid">Suppliers confirm {group.product}. A grade or form can be added here when you have one.</p>
                      ) : (
                        <ul className="divide-y divide-border rounded-xl border border-border bg-white">
                          {group.specifications.map((item) => (
                            <li key={item.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-[13.5px] font-medium text-ink">
                                  {group.specifications.filter((other) => other.specification === item.specification).length > 1 ? item.name : item.specification}
                                </p>
                                <p className="text-[12px] text-dim">{[item.code, item.notes].filter(Boolean).join(" · ") || "—"}</p>
                              </div>
                              <button type="button" className={iconBtn} onClick={() => openSpec(group, item)} aria-label={`Edit ${item.specification}`} title="Edit">
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button type="button" className={iconBtn} onClick={() => removeSpec(item.id)} aria-label={`Delete ${item.specification}`} title="Delete">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <p className="border-t border-border px-4 py-3 text-[13px] text-mid">
          {`${filtered.length} ${filtered.length === 1 ? "product" : "products"} · ${initial.length} catalogue ${initial.length === 1 ? "row" : "rows"}`}
        </p>
      </div>
      {sheet ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={() => setSheet(null)}>
          <aside className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <p className="text-[15px] font-semibold">
                {sheet.kind === "product" ? "New product" : sheet.kind === "rename" ? "Rename product" : sheet.id ? "Edit specification" : "Add specification"}
              </p>
              <button type="button" className={btnSecondary} onClick={() => setSheet(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              <div>
                <label htmlFor="catalogue-product" className={label}>
                  Product name *
                </label>
                <input
                  id="catalogue-product"
                  className={`${input} mt-1.5`}
                  value={product}
                  onChange={(event) => setProduct(event.target.value)}
                  readOnly={sheet.kind === "spec"}
                />
              </div>
              {sheet.kind !== "rename" ? (
                <>
                  <div>
                    <label htmlFor="catalogue-spec" className={label}>
                      Specification{sheet.kind === "spec" ? " *" : ""}
                    </label>
                    <input
                      id="catalogue-spec"
                      className={`${input} mt-1.5`}
                      value={specification}
                      onChange={(event) => setSpecification(event.target.value)}
                      placeholder="15-15-15, 21%, Granular"
                    />
                  </div>
                  <div>
                    <label htmlFor="catalogue-notes" className={label}>
                      Notes
                    </label>
                    <textarea id="catalogue-notes" className={`${textarea} mt-1.5`} value={notes} onChange={(event) => setNotes(event.target.value)} />
                  </div>
                </>
              ) : null}
            </div>
            <div className="flex justify-end gap-2 border-t border-border px-5 py-4">
              {sheet.kind === "spec" && sheet.id ? (
                <button type="button" className={btnDanger} disabled={pending} onClick={() => removeSpec(sheet.id!)}>
                  Delete
                </button>
              ) : null}
              <button type="button" className={btnPrimary} disabled={pending || !product.trim() || (sheet.kind === "spec" && !specification.trim())} onClick={save}>
                Save
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
