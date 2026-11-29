import "server-only";

import { dataClient, databaseError, isMissingTable, readFallback } from "@/lib/data/db";
import { formatWhen, nextPublishWeek, weekSchedule } from "@/lib/aq-zero/dates";
import { toMinor } from "@/lib/aq-zero/money";
import { costTotal, isLateSubmission, lowestAccepted, priceFlags, publishBlockers, type CostKind } from "@/lib/aq-zero/rules";
import { envAllowsAqZero, mergeSettings, type AqzSettings } from "@/lib/aq-zero/settings";

type Row = Record<string, unknown>;

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function num(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function dbOrNull() {
  return dataClient();
}

export async function loadSettings(): Promise<{ settings: AqzSettings; ready: boolean }> {
  const db = dbOrNull();
  if (!db) return { settings: mergeSettings(null), ready: false };
  const { data, error } = await db.from("aqz_settings").select("value").eq("id", 1).maybeSingle();
  if (error) return { settings: mergeSettings(null), ready: !isMissingTable(error) ? false : false };
  if (!data) return { settings: mergeSettings(null), ready: true };
  return { settings: mergeSettings(data.value), ready: true };
}

export async function aqZeroOn() {
  if (!envAllowsAqZero()) return false;
  const { settings, ready } = await loadSettings();
  if (!ready) return true;
  return settings.enabled;
}

async function audit(actor: string, action: string, entityType: string, entityId: string, before: unknown, after: unknown) {
  const db = dbOrNull();
  if (!db) return;
  const { error } = await db.from("aqz_audit_log").insert({
    actor_id: actor,
    action,
    entity_type: entityType,
    entity_id: entityId,
    before: before ?? null,
    after: after ?? null,
  });
  if (error && !isMissingTable(error)) console.error("[aq-zero] audit", error.message);
}

export async function saveSettings(actor: string, patch: Record<string, unknown>) {
  const db = dbOrNull();
  if (!db) throw new Error("The records store is not connected.");
  const current = await loadSettings();
  const next = mergeSettings({ ...current.settings, ...patch, questions: patch.questions ?? current.settings.questions });
  const { error } = await db.from("aqz_settings").upsert({ id: 1, value: next, updated_by: actor, updated_at: new Date().toISOString() });
  if (error) throw databaseError("save AQ Zero settings", error);
  await audit(actor, "update", "aqz_settings", "1", current.settings, next);
  return next;
}

function clocks(settings: AqzSettings) {
  return {
    timeZone: settings.timeZone,
    requestTime: settings.requestTime,
    deadlineTime: settings.deadlineTime,
    publishTime: settings.publishTime,
    validTime: settings.validTime,
  };
}

export async function openPriceWeek(actor: string, isoYear?: number, isoWeek?: number) {
  const db = dbOrNull();
  if (!db) throw new Error("The records store is not connected.");
  const { settings } = await loadSettings();
  const target = isoYear && isoWeek ? { isoYear, isoWeek } : nextPublishWeek(new Date(), settings.timeZone, settings.publishTime, settings.deadlineTime, settings.requestTime, settings.validTime);
  const schedule = weekSchedule(target.isoYear, target.isoWeek, clocks(settings));
  const { data: existing } = await db.from("aqz_price_weeks").select("id").eq("iso_year", target.isoYear).eq("iso_week", target.isoWeek).maybeSingle();
  if (existing?.id) return text(existing.id);
  const { data, error } = await db.from("aqz_price_weeks").insert({
    iso_year: target.isoYear,
    iso_week: target.isoWeek,
    status: "collecting",
    ...{
      request_at: schedule.requestAt,
      deadline_at: schedule.deadlineAt,
      publish_at: schedule.publishAt,
      valid_until: schedule.validUntil,
    },
    created_by: actor,
  }).select("id").single();
  if (error) throw databaseError("open price week", error);
  await audit(actor, "create", "aqz_price_weeks", text(data.id), null, { ...target, ...schedule });
  return text(data.id);
}

export async function listPriceWeeks() {
  const db = dbOrNull();
  if (!db) return [];
  const { data, error } = await db.from("aqz_price_weeks").select("*").order("iso_year", { ascending: false }).order("iso_week", { ascending: false }).limit(30);
  if (error) return readFallback("aqz_price_weeks", error, []);
  return (data ?? []) as Row[];
}

export async function currentWeek() {
  const weeks = await listPriceWeeks();
  const open = weeks.find((week) => ["draft", "collecting", "reviewing", "scheduled"].includes(text(week.status)));
  return open ?? weeks[0] ?? null;
}

const QUOTE_BASE = "id, code, kind, supplier_id, product_label, unit_price, currency, incoterm, load_port, destination_port, quantity_mt, packing, validity_until, status, source_channel, is_no_offer, raw_message, extras, received_at, week_start";
const QUOTE_FULL = `${QUOTE_BASE}, product_id, min_qty_mt, max_qty_mt, is_late, unmatched, parse_confidence, flags, price_week_id, quote_version, reject_reason`;

export type WeeklyQuote = {
  id: string;
  code: string;
  supplierId: string;
  supplierName: string;
  productId: string;
  productLabel: string;
  unitPrice: number | null;
  currency: string;
  basis: string;
  location: string;
  minQty: number | null;
  maxQty: number | null;
  packing: string;
  validUntil: string;
  source: "WeChat" | "Manual";
  status: string;
  late: boolean;
  unmatched: boolean;
  confidence: number | null;
  flags: string[];
  rawMessage: string;
  receivedAt: string;
  weekId: string;
  version: number;
  rejectReason: string;
};

function quoteFrom(row: Row, names: Map<string, string>): WeeklyQuote {
  const extras = row.extras && typeof row.extras === "object" ? (row.extras as Row) : {};
  const manual = text(extras.source) === "manual" || text(row.source_channel) === "phone" || text(row.source_channel) === "other";
  const location = text(row.destination_port) || text(row.load_port);
  return {
    id: text(row.id),
    code: text(row.code),
    supplierId: text(row.supplier_id),
    supplierName: names.get(text(row.supplier_id)) || (manual && !text(row.supplier_id) ? "Manual" : "Unmatched"),
    productId: text(row.product_id),
    productLabel: text(row.product_label),
    unitPrice: num(row.unit_price),
    currency: text(row.currency) || "USD",
    basis: text(row.incoterm),
    location,
    minQty: num(row.min_qty_mt) ?? num(row.quantity_mt),
    maxQty: num(row.max_qty_mt),
    packing: text(row.packing),
    validUntil: text(row.validity_until),
    source: manual ? "Manual" : "WeChat",
    status: text(row.status) || "received",
    late: Boolean(row.is_late),
    unmatched: Boolean(row.unmatched) || !text(row.supplier_id) && !manual,
    confidence: num(row.parse_confidence),
    flags: Array.isArray(row.flags) ? row.flags.map(String) : [],
    rawMessage: text(row.raw_message),
    receivedAt: text(row.received_at),
    weekId: text(row.price_week_id),
    version: num(row.quote_version) ?? 1,
    rejectReason: text(row.reject_reason),
  };
}

export async function listWeeklyQuotes(weekId?: string) {
  const db = dbOrNull();
  if (!db) return [] as WeeklyQuote[];
  const full = db.from("trade_quotes").select(QUOTE_FULL).eq("kind", "weekly").order("received_at", { ascending: false }).limit(400);
  const first = await full;
  const query = first.error && /column|schema cache/i.test(first.error.message)
    ? await db.from("trade_quotes").select(QUOTE_BASE).eq("kind", "weekly").order("received_at", { ascending: false }).limit(400)
    : first;
  if (query.error) return readFallback("trade_quotes", query.error, []);
  const rows = ((query.data ?? []) as Row[]).filter((row) => !weekId || text(row.price_week_id) === weekId || !text(row.price_week_id));
  const ids = [...new Set(rows.map((row) => text(row.supplier_id)).filter(Boolean))];
  const names = new Map<string, string>();
  if (ids.length) {
    const suppliers = await db.from("trade_suppliers").select("id, company_name").in("id", ids);
    for (const supplier of (suppliers.data ?? []) as Row[]) names.set(text(supplier.id), text(supplier.company_name));
  }
  return rows.map((row) => quoteFrom(row, names));
}

async function matchProduct(label: string) {
  const db = dbOrNull();
  if (!db || !label.trim()) return null;
  const { data } = await db.from("trade_products").select("id, name").ilike("name", label.trim()).limit(1);
  const row = (data ?? [])[0] as Row | undefined;
  return row ? { id: text(row.id), name: text(row.name) } : null;
}

async function lastPublishedMinor(productId: string, basis: string) {
  const db = dbOrNull();
  if (!db || !productId) return null;
  const { data } = await db.from("aqz_published_prices").select("price_minor, basis, status").eq("product_id", productId).eq("status", "LIVE").limit(20);
  const match = ((data ?? []) as Row[]).find((row) => text(row.basis).toUpperCase() === basis.toUpperCase());
  return match ? num(match.price_minor) : null;
}

/** Attaches a weekly trade_quotes row to the open price week. Replies stay in trade_quotes. */
export async function stampWeeklyQuote(quoteId: string) {
  const db = dbOrNull();
  if (!db || !quoteId) return;
  const { data, error } = await db.from("trade_quotes").select(QUOTE_FULL).eq("id", quoteId).maybeSingle();
  if (error || !data || text((data as Row).kind) !== "weekly") return;
  const row = data as Row;
  const { settings } = await loadSettings();
  let weekId = text(row.price_week_id);
  if (!weekId) {
    const weeks = await listPriceWeeks();
    const open = weeks.find((week) => text(week.status) === "collecting" || text(week.status) === "reviewing");
    weekId = open ? text(open.id) : await openPriceWeek("aq-zero");
  }
  const week = (await listPriceWeeks()).find((item) => text(item.id) === weekId);
  const product = await matchProduct(text(row.product_label));
  const basis = text(row.incoterm);
  const location = text(row.destination_port) || text(row.load_port);
  const currency = text(row.currency) || settings.currency;
  const unit = num(row.unit_price);
  const minor = unit == null ? null : toMinor(unit, currency);
  const last = product ? await lastPublishedMinor(product.id, basis) : null;
  const flags = priceFlags({
    unitMinor: minor,
    lastMinor: last,
    currency,
    defaultCurrency: settings.currency,
    basis,
    location,
    validUntil: text(row.validity_until) || null,
    weekValidUntil: week ? text(week.valid_until) || null : null,
    confidence: num(row.parse_confidence),
    alertPercent: settings.priceAlertPercent,
  });
  const received = new Date(text(row.received_at) || Date.now());
  const late = isLateSubmission(received, week?.deadline_at ? new Date(text(week.deadline_at)) : null);
  let version = 1;
  let previousId: string | null = null;
  if (text(row.supplier_id) && text(row.product_label)) {
    const prior = await db.from("trade_quotes").select("id, quote_version").eq("kind", "weekly").eq("price_week_id", weekId).eq("supplier_id", text(row.supplier_id)).ilike("product_label", text(row.product_label)).neq("id", quoteId).not("status", "in", "(superseded,rejected)").order("received_at", { ascending: false }).limit(1).maybeSingle();
    if (prior.data && text((prior.data as Row).id)) {
      previousId = text((prior.data as Row).id);
      version = (num((prior.data as Row).quote_version) ?? 1) + 1;
      await db.from("trade_quotes").update({ status: "superseded" }).eq("id", previousId);
    }
  }
  const { error: updateError } = await db.from("trade_quotes").update({
    price_week_id: weekId,
    product_id: product?.id ?? null,
    unmatched: !text(row.supplier_id) || !product,
    flags,
    is_late: late,
    quote_version: version,
    previous_quote_id: previousId,
  }).eq("id", quoteId);
  if (updateError && !/column|schema cache/i.test(updateError.message)) console.error("[aq-zero] stamp quote", updateError.message);
}

export async function reviewQuote(actor: string, quoteId: string, decision: "accept" | "reject", reason: string) {
  const db = dbOrNull();
  if (!db) throw new Error("The records store is not connected.");
  if (decision === "reject" && !reason.trim()) throw new Error("A rejection needs a reason.");
  const { data: before } = await db.from("trade_quotes").select("id, status, kind").eq("id", quoteId).maybeSingle();
  if (!before || text((before as Row).kind) !== "weekly") throw new Error("That weekly price was not found in supplier quotes.");
  const patch = decision === "accept"
    ? { status: "firm", reviewed_by: actor, reviewed_at: new Date().toISOString(), reject_reason: null }
    : { status: "rejected", reviewed_by: actor, reviewed_at: new Date().toISOString(), reject_reason: reason.trim() };
  const { error } = await db.from("trade_quotes").update(patch).eq("id", quoteId);
  if (error) throw databaseError("review supplier price", error);
  await audit(actor, decision, "trade_quotes", quoteId, before, patch);
}

export async function addManualQuote(actor: string, input: {
  productLabel: string;
  unitPrice: number;
  currency: string;
  basis: string;
  location: string;
  minQty: number | null;
  maxQty: number | null;
  packing: string;
  validUntil: string;
  supplierId: string;
  note: string;
}) {
  const db = dbOrNull();
  if (!db) throw new Error("The records store is not connected.");
  if (!input.productLabel.trim() || !(input.unitPrice > 0)) throw new Error("Enter the product and a price greater than zero.");
  const weekId = await openPriceWeek(actor);
  const { data, error } = await db.from("trade_quotes").insert({
    kind: "weekly",
    supplier_id: input.supplierId || null,
    product_label: input.productLabel.trim(),
    unit_price: input.unitPrice,
    currency: input.currency || "USD",
    incoterm: input.basis,
    destination_port: input.location,
    quantity_mt: input.minQty,
    min_qty_mt: input.minQty,
    max_qty_mt: input.maxQty,
    packing: input.packing || null,
    validity_until: input.validUntil || null,
    status: "firm",
    source_channel: "other",
    price_week_id: weekId,
    entered_by: actor,
    extras: { source: "manual", note: input.note },
    raw_message: input.note,
  }).select("id").single();
  if (error) throw databaseError("add manual price", error);
  const id = text(data.id);
  await stampWeeklyQuote(id);
  await audit(actor, "create", "trade_quotes", id, null, { source: "manual", product: input.productLabel, price: input.unitPrice });
  return id;
}

export type DraftLine = {
  key: string;
  productId: string;
  productLabel: string;
  basis: string;
  location: string;
  currency: string;
  quoteId: string;
  supplierName: string;
  productMinor: number;
  lastMinor: number | null;
  minOrder: number | null;
  validUntil: string;
  flagged: boolean;
  choices: { id: string; label: string; minor: number }[];
};

export async function publishDraft(weekId: string): Promise<DraftLine[]> {
  const { settings } = await loadSettings();
  const quotes = (await listWeeklyQuotes(weekId)).filter((quote) => quote.status === "firm" && quote.unitPrice && quote.unitPrice > 0);
  const groups = new Map<string, WeeklyQuote[]>();
  for (const quote of quotes) {
    const key = [quote.productLabel, quote.basis, quote.location].join("|").toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), quote]);
  }
  const week = (await listPriceWeeks()).find((item) => text(item.id) === weekId);
  const lines: DraftLine[] = [];
  for (const [key, group] of groups) {
    const picks = group.map((quote) => ({ id: quote.id, unitMinor: toMinor(quote.unitPrice ?? 0, quote.currency), status: "firm" }));
    const lowest = lowestAccepted(picks);
    const chosen = group.find((quote) => quote.id === lowest?.id) ?? group[0];
    const last = chosen.productId ? await lastPublishedMinor(chosen.productId, chosen.basis) : null;
    const minor = toMinor(chosen.unitPrice ?? 0, chosen.currency);
    const flagged = priceFlags({
      unitMinor: minor,
      lastMinor: last,
      currency: chosen.currency,
      defaultCurrency: settings.currency,
      basis: chosen.basis,
      location: chosen.location,
      validUntil: chosen.validUntil || null,
      weekValidUntil: week ? text(week.valid_until) || null : null,
      confidence: chosen.confidence,
      alertPercent: settings.priceAlertPercent,
    }).includes("big_move");
    lines.push({
      key,
      productId: chosen.productId,
      productLabel: chosen.productLabel,
      basis: chosen.basis,
      location: chosen.location,
      currency: chosen.currency || settings.currency,
      quoteId: chosen.id,
      supplierName: chosen.supplierName,
      productMinor: minor,
      lastMinor: last,
      minOrder: chosen.minQty,
      validUntil: text(week?.valid_until) || chosen.validUntil,
      flagged,
      choices: group.map((quote) => ({
        id: quote.id,
        label: `${quote.supplierName} ${quote.currency} ${quote.unitPrice}`,
        minor: toMinor(quote.unitPrice ?? 0, quote.currency),
      })),
    });
  }
  lines.sort((a, b) => a.productLabel.localeCompare(b.productLabel));
  return lines;
}

export async function publishWeek(actor: string, input: {
  weekId: string;
  marketNote: string;
  flagsConfirmed: boolean;
  lines: {
    included: boolean;
    productId: string;
    productLabel: string;
    basis: string;
    location: string;
    currency: string;
    quoteId: string;
    source: "SUPPLIER" | "MANUAL";
    costs: { kind: CostKind; label: string; amountMinor: number }[];
    minOrder: number | null;
    validUntil: string;
    flagged: boolean;
    overridden: boolean;
  }[];
}) {
  const db = dbOrNull();
  if (!db) throw new Error("The records store is not connected.");
  const { settings } = await loadSettings();
  const existing = await db.from("aqz_price_versions").select("id").eq("price_week_id", input.weekId).eq("status", "published").limit(1).maybeSingle();
  if (existing.data?.id) return { already: true as const, versionId: text((existing.data as Row).id) };
  const blockers = publishBlockers(input.lines.map((line) => ({
    included: line.included,
    priceMinor: line.included ? costTotal(line.costs) : null,
    currency: line.currency,
    validUntil: line.validUntil,
    flagged: line.flagged,
  })), new Date(), input.flagsConfirmed);
  if (blockers.length) throw new Error(blockers[0]);
  if (settings.twoPersonPublish) throw new Error("Two-person publish is on. A second pricing admin must approve before prices go live. Switch it off in Settings if you are publishing alone.");
  const versions = await db.from("aqz_price_versions").select("version_no").eq("price_week_id", input.weekId);
  const versionNo = ((versions.data ?? []) as Row[]).reduce((max, row) => Math.max(max, num(row.version_no) ?? 0), 0) + 1;
  const { data: version, error: versionError } = await db.from("aqz_price_versions").insert({
    price_week_id: input.weekId,
    version_no: versionNo,
    status: "published",
    published_at: new Date().toISOString(),
    published_by: actor,
  }).select("id").single();
  if (versionError) throw databaseError("publish prices", versionError);
  const versionId = text(version.id);
  for (const line of input.lines) {
    const total = costTotal(line.costs);
    const previous = line.productId ? await lastPublishedMinor(line.productId, line.basis) : null;
    const change = previous == null ? null : total - previous;
    const { data: price, error: priceError } = await db.from("aqz_published_prices").insert({
      price_version_id: versionId,
      price_week_id: input.weekId,
      product_id: line.productId || null,
      product_label: line.productLabel,
      basis: line.basis,
      location: line.location,
      currency: line.currency,
      source: line.source,
      source_quote_id: line.quoteId || null,
      price_minor: total,
      min_order_t: line.minOrder,
      valid_until: line.validUntil || null,
      status: line.included ? "LIVE" : "NO_PRICE",
      change_minor: change,
      change_pct: previous ? ((change ?? 0) / previous) * 100 : null,
      manual_override_by: line.overridden ? actor : null,
    }).select("id").single();
    if (priceError) throw databaseError("publish price line", priceError);
    const costRows = line.costs.filter((cost) => cost.amountMinor !== 0 || cost.kind === "PRODUCT").map((cost, index) => ({
      published_price_id: text(price.id),
      kind: cost.kind,
      label: cost.label,
      amount_minor: cost.amountMinor,
      currency: line.currency,
      sort_order: index,
    }));
    if (costRows.length) {
      const { error: costError } = await db.from("aqz_price_cost_lines").insert(costRows);
      if (costError) throw databaseError("save cost lines", costError);
    }
  }
  await db.from("aqz_price_weeks").update({
    status: "published",
    published_at: new Date().toISOString(),
    market_note: input.marketNote || null,
  }).eq("id", input.weekId);
  await audit(actor, "publish", "aqz_price_weeks", input.weekId, null, { versionId, lines: input.lines.length });
  await notifyPublished(versionId, input.weekId);
  return { already: false as const, versionId };
}

async function notifyPublished(versionId: string, weekId: string) {
  const db = dbOrNull();
  if (!db) return;
  const prices = await db.from("aqz_published_prices").select("id, product_id, product_label, price_minor, currency, basis, location, valid_until, status").eq("price_version_id", versionId).eq("status", "LIVE");
  const live = (prices.data ?? []) as Row[];
  const followed = await db.from("aqz_followed_products").select("member_id, product_id");
  const byMember = new Map<string, Row[]>();
  for (const follow of (followed.data ?? []) as Row[]) {
    const mine = live.filter((price) => text(price.product_id) && text(price.product_id) === text(follow.product_id));
    if (!mine.length) continue;
    byMember.set(text(follow.member_id), [...(byMember.get(text(follow.member_id)) ?? []), ...mine]);
  }
  for (const [memberId, rows] of byMember) {
    const { error } = await db.from("aqz_notification_log").insert({
      member_id: memberId,
      channel: "email",
      template_key: "prices_published",
      payload: { weekId, versionId, lines: rows.map((row) => text(row.product_label)) },
      status: "logged",
    });
    if (error && !isMissingTable(error)) console.error("[aq-zero] notify", error.message);
  }
  await db.from("aqz_price_versions").update({ notified_at: new Date().toISOString() }).eq("id", versionId);
}

export async function listLivePrices() {
  const db = dbOrNull();
  if (!db) return [] as Row[];
  const { data, error } = await db.from("aqz_published_prices").select("*").eq("status", "LIVE").order("product_label");
  if (error) return readFallback("aqz_published_prices", error, []);
  return (data ?? []) as Row[];
}

export async function listCostLines(priceId: string) {
  const db = dbOrNull();
  if (!db) return [] as Row[];
  const { data, error } = await db.from("aqz_price_cost_lines").select("*").eq("published_price_id", priceId).order("sort_order");
  if (error) return readFallback("aqz_price_cost_lines", error, []);
  return (data ?? []) as Row[];
}

export async function listCatalogueProducts() {
  const db = dbOrNull();
  if (!db) return [] as Row[];
  const full = await db.from("trade_products").select("id, code, name, grade, category, slug, aqz_visible, active, default_min_order_t, description").order("name").limit(500);
  if (full.error && /column|schema cache/i.test(full.error.message)) {
    const basic = await db.from("trade_products").select("id, code, name, grade").order("name").limit(500);
    if (basic.error) return readFallback("trade_products", basic.error, []);
    return (basic.data ?? []) as Row[];
  }
  if (full.error) return readFallback("trade_products", full.error, []);
  return (full.data ?? []) as Row[];
}

export async function setProductAqZero(actor: string, productId: string, visible: boolean, category: string, minOrder: number | null) {
  const db = dbOrNull();
  if (!db) throw new Error("The records store is not connected.");
  const slug = productId.slice(0, 8);
  const { error } = await db.from("trade_products").update({
    aqz_visible: visible,
    category: category || null,
    default_min_order_t: minOrder,
    slug,
  }).eq("id", productId);
  if (error) throw databaseError("update catalogue", error);
  await audit(actor, "update", "trade_products", productId, null, { visible, category, minOrder });
}

export async function sendWeeklyRequest(actor: string, weekId: string) {
  const db = dbOrNull();
  if (!db) throw new Error("The records store is not connected.");
  const { settings } = await loadSettings();
  const week = (await listPriceWeeks()).find((item) => text(item.id) === weekId);
  if (!week) throw new Error("Open a price week first.");
  const reference = `AQZ-${text(week.iso_year)}-W${text(week.iso_week)}`;
  const { data, error } = await db.from("trade_suppliers").select("id, company_name, wechat_openid, products_supplied").eq("status", "active");
  if (error) throw databaseError("list suppliers", error);
  const suppliers = ((data ?? []) as Row[]).filter((supplier) => text(supplier.wechat_openid));
  if (!suppliers.length) throw new Error("No active supplier has a WeChat contact, so nothing was sent.");
  const { sendWechatText } = await import("@/lib/wechat/send");
  const n8n = process.env.N8N_OUTBOUND_WEBHOOK_URL?.trim();
  let sent = 0;
  const failures: string[] = [];
  for (const supplier of suppliers) {
    const products = text(supplier.products_supplied) || "the products you supply";
    const body = settings.wechatRequest
      .replaceAll("{reference}", reference)
      .replaceAll("{deadline}", formatWhen(text(week.deadline_at) || null))
      .replaceAll("{products}", products);
    const message = `${body}\n\n${products}`;
    let ok = false;
    if (n8n) {
      const response = await fetch(n8n, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "wechat", to: text(supplier.wechat_openid), reference, supplierId: text(supplier.id), message }),
      }).catch(() => null);
      ok = Boolean(response?.ok);
    } else {
      const result = await sendWechatText(text(supplier.wechat_openid), message);
      ok = result.ok;
    }
    if (ok) sent += 1;
    else failures.push(text(supplier.company_name) || "Supplier");
    await db.from("aqz_dispatches").insert({
      price_week_id: weekId,
      supplier_id: text(supplier.id),
      channel: "wechat",
      recipient: text(supplier.wechat_openid),
      template_key: "wechat_price_request",
      body: message,
      sent_by: actor,
    });
    await db.from("aqz_notification_log").insert({
      supplier_id: text(supplier.id),
      channel: "wechat",
      template_key: "wechat_price_request",
      payload: { reference, weekId },
      status: ok ? "sent" : "failed",
    });
  }
  await db.from("aqz_price_weeks").update({ requested_at: new Date().toISOString(), status: "collecting" }).eq("id", weekId);
  await audit(actor, "send", "aqz_price_weeks", weekId, null, { sent, failures });
  return { sent, failures };
}

export async function ingestWeeklySubmission(input: {
  wechatId: string;
  supplierId: string;
  product: string;
  price: number | null;
  currency: string;
  basis: string;
  location: string;
  minQty: number | null;
  maxQty: number | null;
  packing: string;
  validUntil: string;
  message: string;
  confidence: number | null;
}) {
  const db = dbOrNull();
  if (!db) throw new Error("The records store is not connected.");
  let supplierId = input.supplierId;
  if (!supplierId && input.wechatId) {
    const found = await db.from("trade_suppliers").select("id").eq("wechat_openid", input.wechatId).maybeSingle();
    supplierId = text((found.data as Row | null)?.id);
  }
  const { data, error } = await db.from("trade_quotes").insert({
    kind: "weekly",
    supplier_id: supplierId || null,
    product_label: input.product,
    unit_price: input.price,
    currency: input.currency || "USD",
    incoterm: input.basis || null,
    destination_port: input.location || null,
    min_qty_mt: input.minQty,
    max_qty_mt: input.maxQty,
    quantity_mt: input.minQty,
    packing: input.packing || null,
    validity_until: input.validUntil || null,
    status: "received",
    source_channel: "wechat",
    parse_confidence: input.confidence,
    unmatched: !supplierId,
    raw_message: input.message,
    extras: { source: "wechat", wechat_id: input.wechatId },
  }).select("id").single();
  if (error) throw databaseError("save weekly supplier price", error);
  const id = text(data.id);
  await stampWeeklyQuote(id);
  return id;
}

export function weekLabel(week: Row) {
  return `Week ${text(week.iso_week)}, ${text(week.iso_year)}`;
}

export function weekWhen(week: Row) {
  return {
    request: formatWhen(text(week.request_at) || null),
    deadline: formatWhen(text(week.deadline_at) || null),
    publish: formatWhen(text(week.publish_at) || null),
    valid: formatWhen(text(week.valid_until) || null),
  };
}
