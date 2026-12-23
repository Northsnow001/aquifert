import "server-only";

import { DATA_OFFLINE, dataClient, databaseError } from "@/lib/data/db";
import { catalogueLabel, groupCatalogue, splitCatalogueName, type CatalogueRow } from "@/lib/trade/product-family";

const text = (value: unknown) => (value == null ? "" : String(value).trim());

function extrasOf(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

export async function listCatalogueRows(): Promise<CatalogueRow[]> {
  const db = dataClient();
  if (!db) return [];
  const { data, error } = await db.from("trade_products").select("id, code, name, grade, notes").order("name").limit(5000);
  if (error) throw databaseError("list products", error);
  return (data ?? []).map((row) => {
    const record = row as Record<string, unknown>;
    return {
      id: text(record.id),
      code: text(record.code),
      name: text(record.name),
      grade: text(record.grade),
      notes: text(record.notes),
    };
  });
}

export async function listCatalogueGroups() {
  return groupCatalogue(await listCatalogueRows());
}

async function nextProductCode() {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { data, error } = await db.from("trade_products").select("code").limit(5000);
  if (error) throw databaseError("read product codes", error);
  let max = 0;
  for (const row of data ?? []) {
    const match = text((row as Record<string, unknown>).code).match(/^P-(\d+)$/i);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `P-${String(max + 1).padStart(3, "0")}`;
}

async function nameTaken(name: string, exceptId: string) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { data, error } = await db.from("trade_products").select("id, name").limit(5000);
  if (error) throw databaseError("check product name", error);
  const wanted = name.toLowerCase();
  return (data ?? []).some((row) => {
    const record = row as Record<string, unknown>;
    return text(record.name).toLowerCase() === wanted && text(record.id) !== exceptId;
  });
}

export async function saveCatalogueProduct(input: {
  id: string | null;
  product: string;
  specification: string;
  notes: string;
}) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const product = text(input.product);
  const specification = text(input.specification);
  if (!product) throw new Error("Product name is required.");
  const name = catalogueLabel(product, specification);
  if (await nameTaken(name, input.id || "")) throw new Error("That product and specification is already in the catalogue.");
  const extrasPatch = { family: product, specification };

  if (input.id) {
    const current = await db.from("trade_products").select("extras").eq("id", input.id).maybeSingle();
    if (current.error) throw databaseError("read product", current.error);
    const extras = { ...extrasOf(current.data?.extras), ...extrasPatch };
    const { error } = await db.from("trade_products").update({
      name,
      grade: specification || null,
      notes: text(input.notes) || null,
      extras,
    }).eq("id", input.id);
    if (error) throw databaseError("update product", error);
    return { id: input.id };
  }

  const { data, error } = await db.from("trade_products").insert({
    code: await nextProductCode(),
    name,
    grade: specification || null,
    notes: text(input.notes) || null,
    extras: extrasPatch,
  }).select("id").single();
  if (error) throw databaseError("create product", error);
  return { id: text(data.id) };
}

export async function renameCatalogueProduct(from: string, to: string) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const next = text(to);
  const previous = text(from);
  if (!previous || !next) throw new Error("Product name is required.");
  if (previous.toLowerCase() === next.toLowerCase()) return;
  const rows = await listCatalogueRows();
  const members = rows.filter((row) => splitCatalogueName(row.name).product.toLowerCase() === previous.toLowerCase());
  for (const row of members) {
    const specification = text(row.grade) || splitCatalogueName(row.name).specification;
    await saveCatalogueProduct({ id: row.id, product: next, specification, notes: row.notes });
  }
}

export async function deleteCatalogueProduct(product: string) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const wanted = text(product).toLowerCase();
  const rows = await listCatalogueRows();
  const ids = rows.filter((row) => splitCatalogueName(row.name).product.toLowerCase() === wanted).map((row) => row.id);
  if (!ids.length) return 0;
  const { error } = await db.from("trade_products").delete().in("id", ids);
  if (error) throw databaseError("delete product", error);
  return ids.length;
}
