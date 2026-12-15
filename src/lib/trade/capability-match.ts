/** Supplier capability rules. Nothing here sends WeChat or writes the live supplier list. */

export type SupplierStatus = "pending_approval" | "active" | "suspended" | "opted_out";

export type Capability = {
  supplierId: string;
  productId: string;
  status: "active" | "removed";
  capacity: number | null;
  minOrder: number | null;
  regions: string[];
  source: "onboarding" | "catalogue_chat";
};

export type Supplier = { id: string; status: SupplierStatus; openId: string; step: string; paused: boolean };

export type Catalogue = { id: string; name: string; synonyms: string[] };

export type Notice = { rfqId: string; supplierId: string; productId: string; capacityUnconfirmed: boolean };

export type Exclusion = { rfqId: string; supplierId: string; productId: string; reason: string };

export type CapabilityBook = {
  suppliers: Supplier[];
  capabilities: Capability[];
  notices: Notice[];
  exclusions: Exclusion[];
  audits: { action: string; before: string; after: string }[];
  keys: string[];
  gaps: string[];
  approvals: string[];
  alerts: string[];
};

export function emptyCapabilityBook(): CapabilityBook {
  return { suppliers: [], capabilities: [], notices: [], exclusions: [], audits: [], keys: [], gaps: [], approvals: [], alerts: [] };
}

export function confirmOnboarding(book: CapabilityBook, input: { openId: string; key: string; products: { productId: string; capacity: number | null; minOrder?: number | null; regions?: string[] }[] }) {
  if (book.keys.includes(input.key)) return { created: false as const };
  let supplier = book.suppliers.find((item) => item.openId === input.openId);
  if (!supplier) {
    supplier = { id: `sup-${book.suppliers.length + 1}`, status: "pending_approval", openId: input.openId, step: "done", paused: false };
    book.suppliers.push(supplier);
  }
  for (const product of input.products) {
    const existing = book.capabilities.find((item) => item.supplierId === supplier.id && item.productId === product.productId);
    if (existing) continue;
    book.capabilities.push({
      supplierId: supplier.id,
      productId: product.productId,
      status: "active",
      capacity: product.capacity,
      minOrder: product.minOrder ?? null,
      regions: product.regions ?? [],
      source: "onboarding",
    });
  }
  book.approvals.push(supplier.id);
  book.keys.push(input.key);
  book.audits.push({ action: "supplier.pending", before: "", after: supplier.id });
  return { created: true as const, supplierId: supplier.id };
}

export function approveSupplier(book: CapabilityBook, supplierId: string) {
  const supplier = book.suppliers.find((item) => item.id === supplierId);
  if (!supplier) return { ok: false as const };
  supplier.status = "active";
  book.audits.push({ action: "supplier.approved", before: "pending_approval", after: "active" });
  return { ok: true as const };
}

export function resolveProduct(catalogue: Catalogue[], written: string) {
  const name = written.trim().toLowerCase();
  const hits = catalogue.filter((item) => item.name.toLowerCase() === name || item.synonyms.some((synonym) => synonym.toLowerCase() === name));
  if (hits.length === 1) return { kind: "one" as const, productId: hits[0].id };
  if (hits.length > 1) return { kind: "ambiguous" as const, options: hits.map((item) => item.name) };
  return { kind: "unknown" as const };
}

export function confirmCatalogueChange(book: CapabilityBook, input: { key: string; supplierId: string; intent: "add" | "remove" | "capacity"; productId: string; capacity?: number | null; confirmed: boolean }) {
  if (!input.confirmed) return { changed: false as const };
  if (book.keys.includes(input.key)) return { changed: false as const, duplicate: true as const };
  const current = book.capabilities.find((item) => item.supplierId === input.supplierId && item.productId === input.productId);
  const before = current ? `${current.status}:${current.capacity ?? ""}` : "";
  if (input.intent === "add") {
    if (current && current.status === "active") return { changed: false as const, duplicate: false as const };
    if (current) current.status = "active";
    else book.capabilities.push({ supplierId: input.supplierId, productId: input.productId, status: "active", capacity: input.capacity ?? null, minOrder: null, regions: [], source: "catalogue_chat" });
  } else if (input.intent === "remove") {
    if (!current) return { changed: false as const, duplicate: false as const };
    current.status = "removed";
  } else if (current) {
    current.capacity = input.capacity ?? null;
  }
  book.keys.push(input.key);
  const after = book.capabilities.find((item) => item.supplierId === input.supplierId && item.productId === input.productId);
  book.audits.push({ action: `catalogue.${input.intent}`, before, after: after ? `${after.status}:${after.capacity ?? ""}` : "" });
  return { changed: true as const };
}

export function noteGap(book: CapabilityBook, written: string) {
  book.gaps.push(written);
}

export function setPaused(book: CapabilityBook, supplierId: string, paused: boolean) {
  const supplier = book.suppliers.find((item) => item.id === supplierId);
  if (supplier) supplier.paused = paused;
}

export function matchRfq(book: CapabilityBook, input: { rfqId: string; key: string; productId: string; quantity: number; region?: string; send?: (supplierId: string) => "sent" | "failed" }) {
  if (!input.productId) {
    book.alerts.push(`${input.rfqId}:product`);
    return { notified: [] as string[], failed: [] as string[] };
  }
  const notified: string[] = [];
  const failed: string[] = [];
  for (const supplier of book.suppliers) {
    const noteKey = `${input.key}:${supplier.id}`;
    if (book.keys.includes(noteKey)) continue;
    const capability = book.capabilities.find((item) => item.supplierId === supplier.id && item.productId === input.productId && item.status === "active");
    let reason = "";
    if (supplier.status !== "active") reason = supplier.status;
    else if (supplier.paused) reason = "paused";
    else if (!capability) reason = "product";
    else if (capability.capacity != null && input.quantity > capability.capacity) reason = "capacity";
    else if (capability.minOrder != null && input.quantity < capability.minOrder) reason = "minimum";
    else if (input.region && capability.regions.length && !capability.regions.includes(input.region)) reason = "region";
    if (reason) {
      book.exclusions.push({ rfqId: input.rfqId, supplierId: supplier.id, productId: input.productId, reason });
      book.keys.push(noteKey);
      continue;
    }
    const outcome = input.send ? input.send(supplier.id) : "sent";
    if (outcome === "failed") {
      failed.push(supplier.id);
      book.alerts.push(`${input.rfqId}:${supplier.id}`);
      continue;
    }
    book.notices.push({ rfqId: input.rfqId, supplierId: supplier.id, productId: input.productId, capacityUnconfirmed: capability?.capacity == null });
    book.keys.push(noteKey);
    notified.push(supplier.id);
  }
  if (!notified.length && !failed.length) book.alerts.push(`${input.rfqId}:none`);
  return { notified, failed };
}

export function resumeOnboarding(book: CapabilityBook, openId: string, savedStep: string) {
  const supplier = book.suppliers.find((item) => item.openId === openId);
  if (supplier) return supplier.step;
  book.suppliers.push({ id: `sup-${book.suppliers.length + 1}`, status: "pending_approval", openId, step: savedStep, paused: false });
  return savedStep;
}
