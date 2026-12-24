import "server-only";

import {
  getTradeRfqDesk,
  getTradeRfqRecord,
  listTradeSuppliers,
  patchTradeRfq,
  upsertRfqAsk,
} from "@/lib/trade/store";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { appendSupplierAudit, loadCapabilities, loadCatalogue } from "@/lib/trade/supplier-wechat-store";
import { exclusionSummary, matchSuppliers, resolveProduct } from "@/lib/trade/supplier-wechat";
import { familyCatalogue, familyIdFor, mapCapabilitiesToFamily } from "@/lib/trade/product-family";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

function asText(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function qtyLabel(value: unknown) {
  const raw = asText(value);
  if (!raw) return "";
  const n = raw.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  return n ? `${n[1]}MT` : raw;
}

export function rfqAskCopy(rfq: Record<string, unknown>) {
  const code = asText(rfq.code);
  const shown = displayRfqCode(code);
  const product = asText(rfq.product_label);
  const specification = shownSpecification(product, asText(rfq.specification));
  const quantity = qtyLabel(rfq.quantity_mt);
  const packing = asText(rfq.packing);
  const incoterm = asText(rfq.incoterm);
  const dest = asText(rfq.destination_port) || asText(rfq.destination_country);
  const shipping = asText(rfq.shipment_window);
  const price = [incoterm, dest].filter(Boolean).join(" ");
  const text = [
    `Aquifert enquiry ${shown}`,
    product ? `Product: ${product}` : "",
    product ? `Specification: ${specification || "to confirm"}` : "",
    quantity ? `Quantity: ${quantity}` : "",
    packing ? `Packing: ${packing}` : "",
    dest ? `Destination: ${dest}` : "",
    shipping ? `Timing: ${shipping}` : "",
    incoterm ? `Incoterm: ${incoterm}` : "",
    "Please reply with this RFQ No., then product, USD/MT, Incoterms, qty, packing, load port, validity — or NO OFFER.",
    "",
    `Aquifert 询盘 ${shown}`,
    "请回复该询盘编号，以及产品、美元/吨、贸易术语、数量、包装、装货港、有效期，或回复无报价。",
  ]
    .filter((line, index, rows) => line !== "" || rows[index - 1] !== "")
    .join("\n");
  return {
    code,
    tradeId: shown,
    product: specification || product,
    specification: specification || "to confirm",
    quantity,
    packing,
    price: price || "-",
    shipping,
    text,
  };
}

export async function fanOutBuyerRfq(rfqId: string, input?: { resendFailed?: boolean; overrides?: Record<string, "whatsapp" | "email" | "wechat"> }) {
  const rfq = await getTradeRfqRecord(rfqId);
  if (!rfq) throw new Error("Buyer request not found.");
  const copy = rfqAskCopy(rfq);
  const extras = rfq.extras && typeof rfq.extras === "object" && !Array.isArray(rfq.extras) ? (rfq.extras as Record<string, unknown>) : {};
  const existing = (await getTradeRfqDesk(rfqId).catch(() => null))?.asks ?? [];
  const queued = new Set(existing.filter((ask) => ask.status === "queued").map((ask) => ask.supplierId));
  const finished = existing.some((ask) => ask.status !== "queued");
  if ((finished || asText(extras.match_outcome) === "no_match") && queued.size === 0 && !input?.resendFailed) {
    const channels = await import("@/lib/email-enquiries/supplier-channels").then(({ notifyMatchedSuppliers }) => notifyMatchedSuppliers(rfqId, { resendFailed: input?.resendFailed, overrides: input?.overrides })).catch(() => ({ reached: 0 }));
    return { sent: channels.reached, failed: 0, skipped: 0, total: 0, code: copy.code, alreadyProcessed: true, unresolved: false, blocked: false };
  }
  const [catalogue, capabilities, suppliers] = await Promise.all([loadCatalogue(), loadCapabilities(), listTradeSuppliers()]);
  const alerts = () => import("@/lib/trade/admin-alerts");
  if (catalogue.missing || capabilities.missing) {
    await alerts()
      .then(({ notifySupplierMatchRun }) => notifySupplierMatchRun({
        requestId: copy.tradeId,
        product: copy.product || "unresolved",
        quantity: copy.quantity,
        matched: 0,
        sent: 0,
        failed: 0,
        outcome: "The capability store is not ready. Nobody was notified.",
      }))
      .catch(() => undefined);
    return { sent: 0, failed: 0, skipped: 0, total: suppliers.length, code: copy.code, alreadyProcessed: false, unresolved: true, blocked: true };
  }
  const families = familyCatalogue(catalogue.rows);
  let productId = familyIdFor(catalogue.rows, asText(rfq.product_id), copy.product);
  let productName = families.find((item) => item.id === productId)?.name || "";
  if (!productId) {
    const found = resolveProduct(families, copy.product);
    if (found.kind === "one") {
      productId = found.product.id;
      productName = found.product.name;
    }
  }
  if (!productId) {
    await appendSupplierAudit({ action: "rfq.unresolved", entity: rfqId, before: "", after: copy.product, source: "rfq_match", actor: "system", rfqId }).catch(() => undefined);
    await alerts()
      .then(({ notifySupplierMatchRun }) => notifySupplierMatchRun({
        requestId: copy.tradeId,
        product: copy.product || "unresolved",
        quantity: copy.quantity,
        matched: 0,
        sent: 0,
        failed: 0,
        outcome: "The product did not resolve to exactly one catalogue id. Nobody was notified.",
      }))
      .catch(() => undefined);
    return { sent: 0, failed: 0, skipped: 0, total: suppliers.length, code: copy.code, alreadyProcessed: false, unresolved: true, blocked: false };
  }
  productName = productName || families.find((item) => item.id === productId)?.name || copy.product;
  const named = mapCapabilitiesToFamily(catalogue.rows, capabilities.rows).map((item) => ({ ...item, productName: families.find((product) => product.id === item.productId)?.name || item.productName }));
  const quantity = Number(String(rfq.quantity_mt ?? "").replace(/,/g, ""));
  const matched = matchSuppliers({
    rfqId,
    productId,
    quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : null,
    region: asText(rfq.origin_preference),
    now: new Date().toISOString(),
    suppliers: suppliers.map((mill) => ({ id: mill.id, status: mill.matchStatus })),
    capabilities: named,
    already: input?.resendFailed ? existing.filter((ask) => ask.status !== "failed").map((ask) => ask.supplierId) : [],
  });
  const summary = exclusionSummary(matched.exclusions);
  let targets = matched.matches;
  if (queued.size) targets = targets.filter((item) => queued.has(item.supplierId));
  else if (input?.resendFailed) targets = targets.filter((item) => existing.some((ask) => ask.supplierId === item.supplierId && ask.status === "failed"));
  if (!targets.length && queued.size) {
    for (const supplierId of queued) {
      await upsertRfqAsk({ rfqId, supplierId, status: "failed", error: "No longer matches this product" }).catch(() => undefined);
    }
    return { sent: 0, failed: queued.size, skipped: summary.held, total: suppliers.length, code: copy.code, alreadyProcessed: true, unresolved: false, blocked: false };
  }
  if (!targets.length) {
    if (!queued.size && !input?.resendFailed) {
      await patchTradeRfq(rfqId, { extras: { ...extras, match_outcome: "no_match", match_exclusions: summary.text, fanout_at: extras.fanout_at || new Date().toISOString() } });
    }
    await appendSupplierAudit({ action: "rfq.no_match", entity: rfqId, before: "", after: summary.text, source: "rfq_match", actor: "system", rfqId }).catch(() => undefined);
    await alerts()
      .then(({ notifySupplierMatchRun }) => notifySupplierMatchRun({
        requestId: copy.tradeId,
        product: productName,
        quantity: copy.quantity,
        matched: 0,
        sent: 0,
        failed: 0,
        outcome: summary.text,
      }))
      .catch(() => undefined);
    return { sent: 0, failed: 0, skipped: summary.held, total: suppliers.length, code: copy.code, alreadyProcessed: false, unresolved: false, blocked: false };
  }
  for (const target of targets) {
    const askExtras = { tradeId: copy.tradeId, capacity_unconfirmed: target.capacityUnconfirmed, idempotency_key: `${rfqId}:${target.supplierId}` };
    await upsertRfqAsk({ rfqId, supplierId: target.supplierId, status: "queued", extras: askExtras }).catch(() => undefined);
  }
  await appendSupplierAudit({
    action: "rfq.matched",
    entity: rfqId,
    before: summary.text,
    after: targets.map((item) => item.supplierId).join(","),
    source: "rfq_match",
    actor: "system",
    rfqId,
  }).catch(() => undefined);
  const channels = await import("@/lib/email-enquiries/supplier-channels").then(({ notifyMatchedSuppliers }) => notifyMatchedSuppliers(rfqId, { resendFailed: input?.resendFailed, overrides: input?.overrides })).catch(() => ({ reached: 0, emailed: 0, whatsapped: 0, unreachable: targets.length }));
  const reached = channels.reached;
  const failed = channels.unreachable ?? 0;
  if (reached > 0) {
    const latest = await getTradeRfqRecord(rfqId);
    const latestExtras = latest?.extras && typeof latest.extras === "object" && !Array.isArray(latest.extras) ? (latest.extras as Record<string, unknown>) : extras;
    await patchTradeRfq(rfqId, {
      status: "rfq_sent",
      extras: { ...latestExtras, match_outcome: "sent", fanout_at: latestExtras.fanout_at || extras.fanout_at || new Date().toISOString() },
    });
  }
  await alerts()
    .then(({ notifySupplierMatchRun }) => notifySupplierMatchRun({
      requestId: copy.tradeId,
      product: productName,
      quantity: copy.quantity,
      matched: targets.length,
      sent: reached,
      failed,
      outcome: failed ? `${failed} unreachable or failed` : "sent",
    }))
    .catch(() => undefined);
  return { sent: reached, failed, skipped: summary.held, total: suppliers.length, code: copy.code, alreadyProcessed: false, unresolved: false, blocked: false };
}
