import "server-only";

import { dataClient, databaseError, readFallback } from "@/lib/data/db";
import { aqzAccess, canBuy, type AqzAccess } from "@/lib/aq-zero/rules";
import { listCostLines, listLivePrices, loadSettings } from "@/lib/aq-zero/store";

type Row = Record<string, unknown>;

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function num(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function memberAccess(user: { id: string; plan: string }): Promise<AqzAccess> {
  const db = dataClient();
  let status: string | null = null;
  let suspended = false;
  if (db && user.id !== "demo") {
    const { data, error } = await db.from("profiles").select("aqz_subscription_status, aqz_access_suspended").eq("id", user.id).maybeSingle();
    if (!error && data) {
      status = text((data as Row).aqz_subscription_status) || null;
      suspended = Boolean((data as Row).aqz_access_suspended);
    }
  }
  return aqzAccess({ plan: user.plan, status, suspended });
}

export async function memberProfile(memberId: string) {
  const db = dataClient();
  if (!db) return null;
  const { data, error } = await db.from("aqz_members").select("*").eq("member_id", memberId).maybeSingle();
  if (error) return readFallback("aqz_members", error, null);
  return (data as Row | null) ?? null;
}

export async function saveMemberAnswers(memberId: string, answers: Record<string, unknown>, done: boolean) {
  const db = dataClient();
  if (!db) throw new Error("The records store is not connected.");
  const current = await memberProfile(memberId);
  const merged = { ...((current?.answers as Record<string, unknown> | undefined) ?? {}), ...answers };
  const list = (key: string) => {
    const value = merged[key];
    if (Array.isArray(value)) return value.map(String);
    if (typeof value === "string" && value.trim()) return value.split(",").map((item) => item.trim()).filter(Boolean);
    return [];
  };
  const row = {
    member_id: memberId,
    company_type: text(merged.company_type) || null,
    country: text(merged.country) || null,
    destinations: list("destinations"),
    preferred_bases: list("preferred_bases"),
    packing: list("packing"),
    currency: text(merged.currency) || null,
    buying_frequency: text(merged.buying_frequency) || null,
    buying_months: list("buying_months"),
    interests: list("interests"),
    alert_channels: list("alert_channels"),
    whatsapp_number: text(merged.whatsapp_number) || null,
    answers: merged,
    onboarding_completed_at: done ? new Date().toISOString() : current?.onboarding_completed_at ?? null,
    updated_at: new Date().toISOString(),
  };
  const { error } = await db.from("aqz_members").upsert(row);
  if (error) throw databaseError("save AQ Zero answers", error);
  if (done) await applyFollows(memberId, merged, list);
}

async function applyFollows(memberId: string, answers: Record<string, unknown>, list: (key: string) => string[]) {
  const db = dataClient();
  if (!db) return;
  const products = list("followed_products");
  const quantities = answers.default_quantity && typeof answers.default_quantity === "object" ? (answers.default_quantity as Record<string, unknown>) : {};
  const destination = list("destinations")[0] ?? "";
  const basis = list("preferred_bases")[0] ?? "";
  const packing = list("packing")[0] ?? "";
  for (const productId of products) {
    const { error } = await db.from("aqz_followed_products").upsert({
      member_id: memberId,
      product_id: productId,
      default_quantity_t: num(quantities[productId]),
      default_destination: destination || null,
      default_basis: basis || null,
      default_packing: packing || null,
    }, { onConflict: "member_id,product_id" });
    if (error) throw databaseError("save followed product", error);
  }
}

export async function followedProducts(memberId: string) {
  const db = dataClient();
  if (!db) return [] as Row[];
  const { data, error } = await db.from("aqz_followed_products").select("*").eq("member_id", memberId);
  if (error) return readFallback("aqz_followed_products", error, []);
  return (data ?? []) as Row[];
}

export async function dashboardPrices(memberId: string) {
  const [live, follows, settings] = await Promise.all([listLivePrices(), followedProducts(memberId), loadSettings()]);
  const ids = new Set(follows.map((row) => text(row.product_id)));
  const rows = ids.size ? live.filter((price) => ids.has(text(price.product_id))) : live;
  const withCosts = [];
  for (const price of rows) {
    const costs = await listCostLines(text(price.id));
    withCosts.push({ price, costs, follow: follows.find((row) => text(row.product_id) === text(price.product_id)) ?? null });
  }
  return { rows: withCosts, currency: settings.settings.currency, follows };
}

export function lineCanBuy(access: AqzAccess, price: Row, now = new Date()) {
  return canBuy(access, text(price.status), text(price.valid_until) || null, now);
}

export async function createFirmRequest(memberId: string, input: {
  lines: { price: Row; quantity: number; destination: string; packing: string; window: string; notes: string; costs: Row[] }[];
  paymentTerms: string;
  documents: string[];
  requirements: string;
  termsAccepted: boolean;
}) {
  const db = dataClient();
  if (!db) throw new Error("The records store is not connected.");
  if (!input.termsAccepted) throw new Error("Accept the firm offer terms before sending the request.");
  if (!input.lines.length) throw new Error("Add at least one priced product.");
  const { settings } = await loadSettings();
  for (const line of input.lines) {
    const min = num(line.price.min_order_t) ?? settings.defaultMinOrderT ?? 0;
    if (!(line.quantity > 0) || (min > 0 && line.quantity < min)) throw new Error(`Quantity must be at least ${min || 1} tonnes.`);
    if (text(line.price.status) !== "LIVE") throw new Error("That price is no longer available.");
    if (text(line.price.valid_until) && new Date(text(line.price.valid_until)).getTime() <= Date.now()) throw new Error("That price has expired.");
  }
  const { data: code, error: codeError } = await db.rpc("trade_next_code", { counter_key: "next_rfq_number", prefix: "rfq#", pad: 3 });
  if (codeError) throw databaseError("allocate request id", codeError);
  const { data, error } = await db.from("aqz_requests").insert({
    code: String(code),
    member_id: memberId,
    status: "submitted",
    payment_terms: input.paymentTerms || null,
    documents_required: input.documents,
    special_requirements: input.requirements || null,
    terms_accepted_at: new Date().toISOString(),
  }).select("id, code").single();
  if (error) throw databaseError("save firm offer request", error);
  const requestId = text((data as Row).id);
  const { error: lineError } = await db.from("aqz_request_lines").insert(input.lines.map((line) => ({
    request_id: requestId,
    published_price_id: text(line.price.id),
    product_id: text(line.price.product_id) || null,
    product_label: text(line.price.product_label),
    quantity_t: line.quantity,
    destination: line.destination,
    packing: line.packing,
    delivery_window: line.window,
    notes: line.notes,
    snapshot: {
      price_minor: line.price.price_minor,
      currency: line.price.currency,
      basis: line.price.basis,
      location: line.price.location,
      valid_until: line.price.valid_until,
      version_id: line.price.price_version_id,
      costs: line.costs,
    },
  })));
  if (lineError) throw databaseError("save request lines", lineError);
  await db.from("aqz_notification_log").insert({
    member_id: memberId,
    channel: "email",
    template_key: "firm_offer_request",
    payload: { code: String(code) },
    status: "logged",
  });
  return { id: requestId, code: String(code) };
}

export async function memberRequestLines(memberId: string) {
  const requests = await memberRequests(memberId);
  const db = dataClient();
  if (!db || !requests.length) return requests.map((request) => ({ request, lines: [] as Row[] }));
  const ids = requests.map((request) => text(request.id)).filter(Boolean);
  const { data, error } = await db.from("aqz_request_lines").select("*").in("request_id", ids);
  const lines = error ? [] : ((data ?? []) as Row[]);
  return requests.map((request) => ({ request, lines: lines.filter((line) => text(line.request_id) === text(request.id)) }));
}

export async function memberRequests(memberId: string) {
  const db = dataClient();
  if (!db) return [] as Row[];
  const { data, error } = await db.from("aqz_requests").select("*").eq("member_id", memberId).order("submitted_at", { ascending: false });
  if (error) return readFallback("aqz_requests", error, []);
  return (data ?? []) as Row[];
}

export async function withdrawRequest(memberId: string, requestId: string) {
  const db = dataClient();
  if (!db) throw new Error("The records store is not connected.");
  const { data } = await db.from("aqz_requests").select("id, member_id, status").eq("id", requestId).maybeSingle();
  const row = data as Row | null;
  if (!row || text(row.member_id) !== memberId) throw new Error("That request was not found.");
  if (text(row.status) !== "submitted") throw new Error("A request can be withdrawn only while it is submitted.");
  const { error } = await db.from("aqz_requests").update({ status: "withdrawn" }).eq("id", requestId);
  if (error) throw databaseError("withdraw request", error);
}

export async function adminRequests() {
  const db = dataClient();
  if (!db) return [] as Row[];
  const { data, error } = await db.from("aqz_requests").select("*").order("submitted_at", { ascending: false }).limit(200);
  if (error) return readFallback("aqz_requests", error, []);
  return (data ?? []) as Row[];
}
