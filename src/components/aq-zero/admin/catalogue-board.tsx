"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { CatalogueRow } from "@/components/aq-zero-design/features/admin/catalogue/CatalogueRow";
import { SaveBar } from "@/components/aq-zero-design/features/admin/catalogue/SaveBar";
import { EmptyState } from "@/components/aq-zero-design/ui/states";
import { Table, TableScroll, Th } from "@/components/aq-zero-design/ui/table";
import type { AdminCatalogueProduct } from "@/components/aq-zero-design/types";
import { productsAction } from "@/app/admin/aq-zero/actions";

const CATEGORIES = ["Nitrogen", "Phosphate", "Potash", "Compound NPK", "Sulphur", "Speciality"];

export function CatalogueBoard({ products }: { products: AdminCatalogueProduct[] }) {
  const [rows, setRows] = useState(products);
  const [saved, setSaved] = useState(products);
  const [selected, setSelected] = useState<string[]>([]);
  const [justSaved, setJustSaved] = useState(false);
  const [pending, start] = useTransition();
  const dirty = useMemo(() => rows.filter((row, index) => JSON.stringify(row) !== JSON.stringify(saved[index])).length, [rows, saved]);
  const change = (key: string, patch: Partial<AdminCatalogueProduct>) => {
    setJustSaved(false);
    setRows((current) => current.map((row) => row.key === key ? { ...row, ...patch } : row));
  };
  return (
    <>
      <div className="overflow-hidden rounded-card border border-line bg-white">
        <TableScroll>
          <Table className="min-w-[860px]">
            <thead><tr><Th><span className="sr-only">Select</span></Th><Th>Product</Th><Th>Category</Th><Th>Minimum MT</Th><Th>Visible</Th></tr></thead>
            <tbody>
              {rows.map((row, index) => (
                <CatalogueRow
                  key={row.key}
                  item={row}
                  categories={CATEGORIES}
                  dirty={JSON.stringify(row) !== JSON.stringify(saved[index])}
                  checked={selected.includes(row.key)}
                  onCheck={() => setSelected((current) => current.includes(row.key) ? current.filter((key) => key !== row.key) : [...current, row.key])}
                  onChange={(patch) => change(row.key, patch)}
                />
              ))}
            </tbody>
          </Table>
        </TableScroll>
        {rows.length === 0 ? <EmptyState title="No products yet" description="Products come from the trade book. None are stored yet." /> : null}
      </div>
      <SaveBar
        dirtyCount={dirty}
        justSaved={justSaved}
        savedText={pending ? "Saving…" : "Catalogue saved."}
        onDiscard={() => { setRows(saved); setJustSaved(false); }}
        onSave={() => start(async () => {
          const data = new FormData();
          for (const row of rows) {
            data.append("productId", row.key);
            data.append("category", row.category);
            data.append("minOrder", row.minimum);
            if (row.visible) data.append(`visible_${row.key}`, "on");
          }
          try {
            await productsAction(data);
            setSaved(rows);
            setJustSaved(true);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "The catalogue could not be saved.");
          }
        })}
      />
    </>
  );
}
