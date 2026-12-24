import "server-only";

import { DATA_OFFLINE, dataClient, databaseError, isMissingTable } from "@/lib/data/db";
import type {
  OnboardingStatus,
  TradeAgent,
  TradeBuyer,
  TradeBuyerDraft,
  TradeCounts,
  TradeFreightQuote,
  TradeMessage,
  TradeQuote,
  TradeRfq,
  TradeRfqAsk,
  TradeRfqDesk,
  TradeSupplier,
  TradeSupplierDraft,
  WechatChatState,
  RfqAskStatus,
} from "@/lib/trade/types";
import { formatOfferCode, mondayOf } from "@/lib/trade/offer-code";
import { rfqLookupKeys } from "@/lib/trade/rfq-code";
import { ONBOARDING_STATUSES, RFQ_ASK_STATUSES } from "@/lib/trade/types";
import { matchStatusFromRow } from "@/lib/trade/supplier-wechat";
import { onboardingOf, type WhatsAppOnboarding } from "@/lib/whatsapp/supplier-channel";
import { resolveCapturedRfq } from "@/lib/trade/captured-rfq";
import { shownSpecification, splitProductSpecification } from "@/lib/whatsapp/rfq-collect-logic";

const text = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown) => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const onboarding = (v: unknown): OnboardingStatus =>
  ONBOARDING_STATUSES.includes(v as OnboardingStatus) ? (v as OnboardingStatus) : "to_invite";

const list = (v: unknown) => (Array.isArray(v) ? v.map((item) => text(item)).filter(Boolean) : []);

function csvList(raw: string) {
  return raw.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
}

function e164(raw: string) {
  const digits = raw.replace(/\D/g, "");
  return digits ? `+${digits.replace(/^00/, "")}` : null;
}

function supplierFrom(row: Record<string, unknown>): TradeSupplier {
  return {
    id: text(row.id),
    code: text(row.code),
    companyName: text(row.company_name),
    contactName: text(row.contact_name),
    email: text(row.email),
    whatsappE164: text(row.whatsapp_e164) || null,
    wechatOpenid: text(row.wechat_openid) || null,
    country: text(row.country),
    address: text(row.address),
    productsSupplied: text(row.products_supplied),
    origins: list(row.origins),
    loadPorts: list(row.load_ports),
    paymentTerms: text(row.typical_payment_terms),
    status: text(row.status) || "active",
    matchStatus: matchStatusFromRow(text(row.status) || "active", text(extrasOf(row).match_status)),
    onboardingStatus: onboarding(row.onboarding_status),
    qrTicket: text(row.qr_ticket) || null,
    qrScene: text(row.qr_scene) || null,
    invitedAt: text(row.invited_at) || null,
    lastRfqCode: text(row.last_rfq_code) || null,
    awaitingReply: text(row.awaiting_reply) || null,
    lastContactAt: text(row.last_contact_at) || null,
    notes: text(row.notes),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
    whatsappOnboarding: onboardingOf(extrasOf(row).whatsapp, text(row.whatsapp_e164)),
  };
}

function supplierWrite(input: TradeSupplierDraft) {
  const openid = input.wechatOpenid?.trim() || null;
  return {
    company_name: input.companyName.trim(),
    contact_name: input.contactName.trim() || null,
    email: input.email.trim().toLowerCase(),
    whatsapp_e164: e164(input.phone),
    country: input.country.trim() || null,
    address: input.address.trim() || null,
    products_supplied: input.productsSupplied.trim() || null,
    origins: csvList(input.origins),
    load_ports: csvList(input.loadPorts),
    typical_payment_terms: input.paymentTerms.trim() || null,
    notes: input.notes.trim() || null,
    wechat_openid: openid,
    onboarding_status: openid ? "subscribed" : undefined,
  };
}

function extrasOf(row: Record<string, unknown>) {
  const extras = row.extras;
  return extras && typeof extras === "object" && !Array.isArray(extras) ? (extras as Record<string, unknown>) : {};
}

const SUPPLIER_COLUMNS =
  "id, code, company_name, contact_name, email, whatsapp_e164, wechat_openid, country, address, products_supplied, origins, load_ports, typical_payment_terms, status, extras, onboarding_status, qr_ticket, qr_scene, invited_at, last_rfq_code, awaiting_reply, last_contact_at, notes, created_at, updated_at";

const missingColumn = (error: { code?: string; message: string }) =>
  error.code === "42703" || error.code === "PGRST204" || /column .+ does not exist/i.test(error.message);

export async function listTradeSuppliers(): Promise<TradeSupplier[]> {
  const db = dataClient();
  if (!db) return [];
  const narrow = await db.from("trade_suppliers").select(SUPPLIER_COLUMNS).order("updated_at", { ascending: false });
  const { data, error } = narrow.error && missingColumn(narrow.error)
    ? await db.from("trade_suppliers").select("*").order("updated_at", { ascending: false })
    : narrow;
  if (error) throw databaseError("list suppliers", error);
  return (data ?? []).map((row) => supplierFrom(row as Record<string, unknown>));
}

export async function getTradeSupplier(id: string): Promise<TradeSupplier | null> {
  const db = dataClient();
  if (!db) return null;
  const { data, error } = await db.from("trade_suppliers").select("*").eq("id", id).maybeSingle();
  if (error) throw databaseError("read supplier", error);
  return data ? supplierFrom(data as Record<string, unknown>) : null;
}

export async function getTradeSupplierByWechatOpenid(openid: string): Promise<TradeSupplier | null> {
  const db = dataClient();
  if (!db) return null;
  const id = openid.trim();
  if (!id) return null;
  const { data, error } = await db.from("trade_suppliers").select("*").eq("wechat_openid", id).maybeSingle();
  if (error) throw databaseError("read supplier by WeChat OpenID", error);
  return data ? supplierFrom(data as Record<string, unknown>) : null;
}

export async function getTradeSupplierByEmail(email: string): Promise<TradeSupplier | null> {
  const key = email.trim().toLowerCase();
  if (!key.includes("@")) return null;
  const mills = await listTradeSuppliers();
  return mills.find((mill) => mill.email.trim().toLowerCase() === key) ?? null;
}

export async function getTradeSupplierByWhatsApp(phone: string): Promise<TradeSupplier | null> {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  const mills = await listTradeSuppliers();
  return (
    mills.find((mill) => {
      const theirs = (mill.whatsappE164 || mill.whatsappOnboarding?.number || "").replace(/\D/g, "");
      return Boolean(theirs && (theirs === digits || theirs.endsWith(digits) || digits.endsWith(theirs)));
    }) ?? null
  );
}

export async function insertTradeSupplier(input: TradeSupplierDraft) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { data: code, error: codeError } = await db.rpc("trade_next_code", {
    counter_key: "next_supplier_number",
    prefix: "S-",
    pad: 3,
  });
  if (codeError) throw databaseError("allocate supplier code", codeError);
  const body = supplierWrite(input);
  const { data, error } = await db
    .from("trade_suppliers")
    .insert({
      code: String(code),
      ...body,
      status: "active",
      onboarding_status: body.wechat_openid ? "subscribed" : "to_invite",
    })
    .select("*")
    .single();
  if (error) throw databaseError("create supplier", error);
  return supplierFrom(data as Record<string, unknown>);
}

export async function deleteTradeSuppliers(ids: string[]) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return 0;
  for (let i = 0; i < unique.length; i += 80) {
    const { error } = await db.from("trade_suppliers").delete().in("id", unique.slice(i, i + 80));
    if (error) throw databaseError("delete suppliers", error);
  }
  return unique.length;
}

export async function setSupplierProducts(id: string, productsSupplied: string) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { data, error } = await db
    .from("trade_suppliers")
    .update({ products_supplied: productsSupplied.trim() || null, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw databaseError("update supplier products", error);
  return supplierFrom(data as Record<string, unknown>);
}

export async function updateTradeSupplier(id: string, input: TradeSupplierDraft) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const body = supplierWrite(input);
  const patch: Record<string, unknown> = { ...body };
  if (!body.wechat_openid) delete patch.wechat_openid;
  if (!body.onboarding_status) delete patch.onboarding_status;
  const { data, error } = await db.from("trade_suppliers").update(patch).eq("id", id).select("*").single();
  if (error) throw databaseError("update supplier", error);
  const saved = supplierFrom(data as Record<string, unknown>);
  const nextNumber = (saved.whatsappE164 || "").replace(/\D/g, "");
  const current = saved.whatsappOnboarding;
  if (current && nextNumber && nextNumber !== current.number.replace(/\D/g, "")) {
    await saveSupplierWhatsApp(id, {
      ...current,
      number: saved.whatsappE164 || "",
      verified: false,
      verifiedAt: null,
      state: current.optedOut ? "opted_out" : current.invitedAt ? "invited" : "not_invited",
    });
    return (await getTradeSupplier(id)) ?? saved;
  }
  return saved;
}

export async function linkSupplierWechatFollow(input: { openid: string; email: string; joinedAt?: string }) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const email = input.email.trim().toLowerCase();
  const openid = input.openid.trim();
  if (!email || !openid) return { ok: false as const, error: "openid and email are required." };
  if (/[,()]/.test(email)) return { ok: false as const, error: "Invalid invite email." };

  const { data: rows, error: lookupError } = await db
    .from("trade_suppliers")
    .select("*")
    .or(`email.eq.${email},invited_email.eq.${email},qr_scene.eq.${email}`)
    .limit(5);
  if (lookupError) throw databaseError("find supplier for WeChat follow", lookupError);
  const mill = (rows ?? []).find((row) => {
    const r = row as Record<string, unknown>;
    return [r.email, r.invited_email, r.qr_scene].some((value) => String(value ?? "").trim().toLowerCase() === email);
  });
  if (!mill) return { ok: false as const, unmatched: true as const, error: "No supplier with that invite email." };
  const millId = String((mill as { id: string }).id);

  const now = input.joinedAt || new Date().toISOString();
  const { data, error } = await db
    .from("trade_suppliers")
    .update({
      wechat_openid: openid,
      onboarding_status: "subscribed",
      last_contact_at: now,
    })
    .eq("id", millId)
    .select("*")
    .single();
  if (error) throw databaseError("link WeChat OpenID", error);
  const supplier = supplierFrom(data as Record<string, unknown>);
  await logTradeMessage({
    direction: "in",
    channel: "wechat",
    supplierId: supplier.id,
    fromAddress: openid,
    toAddress: email,
    body: "WeChat follow / QR scan",
    payload: { event: "subscribe", openid, email },
  });
  return { ok: true as const, supplier };
}

export async function markSupplierInvited(id: string, fields: { email: string; scene: string; ticket: string }) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("trade_suppliers")
    .update({
      onboarding_status: "invited",
      invited_at: now,
      invited_email: fields.email,
      qr_scene: fields.scene,
      qr_ticket: fields.ticket,
      last_contact_at: now,
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw databaseError("mark supplier invited", error);
  return supplierFrom(data as Record<string, unknown>);
}

export async function setSupplierAwaitingReply(id: string, stage: string) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { error } = await db
    .from("trade_suppliers")
    .update({ awaiting_reply: stage || null, last_contact_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw databaseError("save supplier chat stage", error);
}

const emptyChat = (): WechatChatState => ({
  stage: "",
  quoteType: "",
  rfqId: "",
  missingFields: [],
  followUpCount: 0,
  captured: {},
});

export async function getSupplierChatState(id: string): Promise<WechatChatState> {
  const db = dataClient();
  if (!db) return emptyChat();
  const { data, error } = await db.from("trade_suppliers").select("awaiting_reply, extras").eq("id", id).maybeSingle();
  if (error) throw databaseError("read supplier chat state", error);
  const extras = (data?.extras as Record<string, unknown> | null) ?? {};
  const chat = (extras.wechat_chat as Record<string, unknown> | undefined) ?? {};
  return {
    stage: text(chat.stage) || text(data?.awaiting_reply),
    quoteType: text(chat.quoteType),
    rfqId: text(chat.rfqId),
    missingFields: Array.isArray(chat.missingFields) ? chat.missingFields.map((item) => text(item)).filter(Boolean) : [],
    followUpCount: Number(chat.followUpCount) || 0,
    captured: chat.captured && typeof chat.captured === "object" ? (chat.captured as Record<string, unknown>) : {},
  };
}

export async function saveSupplierWhatsApp(id: string, onboarding: WhatsAppOnboarding) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { data, error: readError } = await db.from("trade_suppliers").select("extras").eq("id", id).maybeSingle();
  if (readError) throw databaseError("read supplier extras", readError);
  const extras = { ...((data?.extras as Record<string, unknown> | null) ?? {}), whatsapp: onboarding };
  const { error } = await db
    .from("trade_suppliers")
    .update({ extras, whatsapp_e164: onboarding.number || null, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw databaseError("save supplier WhatsApp", error);
}

export async function saveSupplierChatState(id: string, state: WechatChatState) {
  const db = dataClient();
  if (!db) return;
  const { data, error: readError } = await db.from("trade_suppliers").select("extras").eq("id", id).maybeSingle();
  if (readError) throw databaseError("read supplier extras", readError);
  const extras = { ...((data?.extras as Record<string, unknown> | null) ?? {}), wechat_chat: state };
  const { error } = await db
    .from("trade_suppliers")
    .update({ extras, awaiting_reply: state.stage || null, last_contact_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw databaseError("save supplier chat state", error);
}

export async function listWechatThread(input: { supplierId?: string | null; openid?: string | null }): Promise<TradeMessage[]> {
  return listTradeThread({ channel: "wechat", supplierId: input.supplierId, address: input.openid });
}

/** Messages on this number that are not yet tied to a buyer row — a fresh unknown chat. */
export async function listOrphanWhatsAppThread(phone: string): Promise<TradeMessage[]> {
  const db = dataClient();
  if (!db) return [];
  const address = e164(phone) || phone.trim();
  if (!address) return [];
  const { data, error } = await db
    .from("trade_messages")
    .select("*")
    .eq("channel", "whatsapp")
    .is("buyer_id", null)
    .or(`from_address.eq.${address},to_address.eq.${address}`)
    .order("created_at", { ascending: true })
    .limit(40);
  if (error) throw databaseError("list unknown WhatsApp thread", error);
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: text(r.id),
      direction: text(r.direction) === "out" ? "out" : "in",
      channel: text(r.channel),
      body: text(r.body),
      fromAddress: text(r.from_address),
      toAddress: text(r.to_address),
      createdAt: text(r.created_at),
      payload: (r.payload && typeof r.payload === "object" ? (r.payload as Record<string, unknown>) : {}) as Record<string, unknown>,
    };
  });
}

export async function listRecentBuyerWhatsApp(limit = 8) {
  const db = dataClient();
  if (!db) return [];
  const { data, error } = await db
    .from("trade_messages")
    .select("id, body, created_at, buyer_id")
    .eq("channel", "whatsapp")
    .eq("direction", "in")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  const rows = (data ?? []) as Record<string, unknown>[];
  const buyerIds = [...new Set(rows.map((row) => text(row.buyer_id)).filter(Boolean))];
  const [buyers, rfqs] = await Promise.all([
    buyerIds.length
      ? db.from("trade_buyers").select("id, contact_name, company_name").in("id", buyerIds)
      : Promise.resolve({ data: [] }),
    buyerIds.length
      ? db.from("trade_rfqs").select("id, buyer_id, updated_at").in("buyer_id", buyerIds).order("updated_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const nameById = new Map(
    ((buyers.data ?? []) as Record<string, unknown>[]).map((row) => [
      text(row.id),
      text(row.contact_name) || text(row.company_name) || "Buyer",
    ]),
  );
  const enquiryByBuyer = new Map<string, string>();
  for (const row of (rfqs.data ?? []) as Record<string, unknown>[]) {
    const buyerId = text(row.buyer_id);
    if (buyerId && !enquiryByBuyer.has(buyerId)) enquiryByBuyer.set(buyerId, text(row.id));
  }
  return rows.map((row) => {
    const buyerId = text(row.buyer_id);
    const enquiryId = enquiryByBuyer.get(buyerId);
    return {
      id: text(row.id),
      at: text(row.created_at),
      body: text(row.body),
      buyerName: nameById.get(buyerId) || "Buyer",
      href: enquiryId ? `/admin/desk/inquiries/ai/${enquiryId}#buyer-chat` : "/admin/trade/buyers",
    };
  });
}

export async function listTradeThread(input: {
  channel: "wechat" | "whatsapp" | "email";
  supplierId?: string | null;
  buyerId?: string | null;
  address?: string | null;
}): Promise<TradeMessage[]> {
  const db = dataClient();
  if (!db) return [];
  const supplierId = input.supplierId?.trim() || "";
  const buyerId = input.buyerId?.trim() || "";
  const address = input.address?.trim() || "";
  if (!supplierId && !buyerId && !address) return [];
  let query = db.from("trade_messages").select("*").eq("channel", input.channel).order("created_at", { ascending: false }).limit(400);
  const parts: string[] = [];
  if (supplierId) parts.push(`supplier_id.eq.${supplierId}`);
  if (buyerId) parts.push(`buyer_id.eq.${buyerId}`);
  if (address) parts.push(`from_address.eq.${address}`, `to_address.eq.${address}`);
  if (parts.length) query = query.or(parts.join(","));
  const { data, error } = await query;
  if (error) throw databaseError("list WeChat thread", error);
  return (data ?? [])
    .map((row) => {
      const r = row as Record<string, unknown>;
      return {
        id: text(r.id),
        direction: text(r.direction) === "out" ? ("out" as const) : ("in" as const),
        channel: text(r.channel),
        body: text(r.body),
        fromAddress: text(r.from_address),
        toAddress: text(r.to_address),
        createdAt: text(r.created_at),
        payload: (r.payload && typeof r.payload === "object" ? (r.payload as Record<string, unknown>) : {}) as Record<string, unknown>,
      };
    })
    .reverse();
}

export async function findRfqIdByCode(code: string) {
  const db = dataClient();
  if (!db) return null;
  const keys = rfqLookupKeys(code);
  if (!keys.length) return null;
  for (const key of keys) {
    const { data, error } = await db.from("trade_rfqs").select("id").eq("code", key).maybeSingle();
    if (error) throw databaseError("find RFQ by code", error);
    if (data?.id) return text(data.id);
  }
  return null;
}

export async function getTradeRfqByCode(code: string) {
  const db = dataClient();
  if (!db) return null;
  const keys = rfqLookupKeys(code);
  if (!keys.length) return null;
  for (const key of keys) {
    const { data, error } = await db
      .from("trade_rfqs")
      .select("id, code, product_label, specification, quantity_mt, packing, incoterm, destination_port, destination_country, origin_preference, shipment_window, status, extras, source_channel, buyer_id")
      .eq("code", key)
      .maybeSingle();
    if (error) throw databaseError("load RFQ by code", error);
    if (data) return data as Record<string, unknown>;
  }
  return null;
}

const RFQ_LATEST_COLS =
  "id, code, product_label, specification, quantity_mt, packing, incoterm, destination_port, destination_country, shipment_window, status, extras, created_at";

export async function listBuyerOpenRfqs(buyerId: string) {
  const db = dataClient();
  if (!db || !buyerId.trim()) return [];
  const { data, error } = await db
    .from("trade_rfqs")
    .select("id, code, product_label, specification, quantity_mt, destination_port, destination_country, status, buyer_unit_price, created_at, updated_at")
    .eq("buyer_id", buyerId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw databaseError("list buyer RFQs", error);
  const closed = new Set(["closed", "lost", "expired", "won"]);
  return (data ?? [])
    .map((row) => {
      const record = row as Record<string, unknown>;
      return {
        id: text(record.id),
        code: text(record.code),
        product: text(record.product_label),
        specification: shownSpecification(text(record.product_label), text(record.specification)),
        status: text(record.status),
        createdAt: text(record.created_at),
        updatedAt: text(record.updated_at),
        quantityMt: num(record.quantity_mt),
        destination: [text(record.destination_port), text(record.destination_country)].filter(Boolean).join(", "),
        buyerPrice: num(record.buyer_unit_price),
      };
    })
    .filter((row) => row.id && row.code && !closed.has(row.status));
}

export async function readBuyerExtras(buyerId: string) {
  const db = dataClient();
  if (!db || !buyerId.trim()) return {};
  const { data, error } = await db.from("trade_buyers").select("extras").eq("id", buyerId).maybeSingle();
  if (error) throw databaseError("read buyer extras", error);
  const extras = data?.extras;
  return extras && typeof extras === "object" && !Array.isArray(extras) ? { ...(extras as Record<string, unknown>) } : {};
}

export async function writeBuyerExtras(buyerId: string, extras: Record<string, unknown>) {
  const db = dataClient();
  if (!db || !buyerId.trim()) return;
  const { error } = await db.from("trade_buyers").update({ extras }).eq("id", buyerId);
  if (error) throw databaseError("save buyer extras", error);
}

export async function getLatestBuyerRfq(buyerId: string, onlyStatus?: string) {
  const db = dataClient();
  if (!db) return null;
  let query = db.from("trade_rfqs").select(RFQ_LATEST_COLS).eq("buyer_id", buyerId);
  if (onlyStatus) query = query.eq("status", onlyStatus);
  const { data, error } = await query.order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw databaseError("load latest buyer RFQ", error);
  return data ? (data as Record<string, unknown>) : null;
}

export async function patchTradeRfq(
  id: string,
  patch: {
    status?: string;
    extras?: Record<string, unknown>;
    productLabel?: string;
    specification?: string;
    quantityMt?: string;
    packing?: string;
    destinationPort?: string;
    destinationCountry?: string;
    incoterm?: string;
    shipmentWindow?: string;
    rawMessage?: string;
  },
) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status) body.status = patch.status;
  if (patch.extras) body.extras = patch.extras;
  if (patch.productLabel != null || patch.specification != null) {
    const split = splitProductSpecification(String(patch.productLabel ?? ""), String(patch.specification ?? ""));
    if (patch.productLabel != null) body.product_label = split.product;
    if (split.specification) body.specification = split.specification;
  }
  if (patch.quantityMt != null) {
    const qty = num(String(patch.quantityMt).replace(/[^\d.]/g, ""));
    if (qty && qty > 0) body.quantity_mt = qty;
  }
  if (patch.packing?.trim()) body.packing = patch.packing.trim();
  if (patch.destinationPort?.trim()) body.destination_port = patch.destinationPort.trim();
  if (patch.destinationCountry?.trim()) body.destination_country = patch.destinationCountry.trim();
  if (patch.incoterm?.trim()) body.incoterm = patch.incoterm.trim();
  if (patch.shipmentWindow?.trim()) body.shipment_window = patch.shipmentWindow.trim();
  if (patch.rawMessage != null) body.raw_message = patch.rawMessage;
  const { error } = await db.from("trade_rfqs").update(body).eq("id", id);
  if (error) throw databaseError("update RFQ", error);
}

async function nextOfferCode(at: Date) {
  const db = dataClient();
  if (!db) return formatOfferCode(at, 0);
  for (let line = 0; line < 40; line++) {
    const code = formatOfferCode(at, line);
    const { data } = await db.from("trade_quotes").select("id").eq("code", code).maybeSingle();
    if (!data) return code;
  }
  return formatOfferCode(at, Date.now() % 10_000);
}

async function stampWeekly(quoteId: string) {
  const { stampWeeklyQuote } = await import("@/lib/aq-zero/store");
  await stampWeeklyQuote(quoteId).catch((error) => console.error("[aq-zero] weekly quote", error));
}

async function maybePromoteRfqToDesk(rfqId: string | null, isNoOffer: boolean) {
  if (!rfqId || isNoOffer) return;
  const { considerRfqForDesk } = await import("@/lib/trade/desk-closer");
  await considerRfqForDesk(rfqId).catch((error) => {
    console.error("[desk promote]", error instanceof Error ? error.message : error);
  });
}

export async function insertWechatQuote(input: {
  supplierId: string;
  kind: "rfq" | "weekly";
  rfqCode?: string;
  productLabel: string;
  specification?: string;
  unitPrice?: string;
  currency?: string;
  quantityMt?: string;
  packing?: string;
  origin?: string;
  loadPort?: string;
  destinationPort?: string;
  incoterm?: string;
  deliveryWindow?: string;
  isNoOffer?: boolean;
  rawMessage: string;
  extras?: Record<string, unknown>;
  sourceChannel?: string;
}) {
  const db = dataClient();
  if (!db) return;
  const now = new Date();
  const rfqId = input.rfqCode ? await findRfqIdByCode(input.rfqCode) : null;
  const unitPrice = num(String(input.unitPrice || "").replace(/[^\d.]/g, ""));
  const quantityMt = num(String(input.quantityMt || "").replace(/[^\d.]/g, ""));
  const extras = { ...(input.extras ?? {}), rfq_code: input.rfqCode || (input.extras ?? {}).rfq_code || "" };
  const row: Record<string, unknown> = {
    kind: input.kind,
    rfq_id: rfqId,
    supplier_id: input.supplierId,
    product_label: input.productLabel || "",
    specification: input.specification || null,
    unit_price: unitPrice,
    currency: input.currency || (unitPrice ? "USD" : "USD"),
    quantity_mt: quantityMt,
    packing: input.packing || null,
    origin: input.origin || null,
    load_port: input.loadPort || null,
    destination_port: input.destinationPort || null,
    incoterm: input.incoterm || null,
    delivery_window: input.deliveryWindow || null,
    status: input.isNoOffer ? "no_offer" : "received",
    source_channel: input.sourceChannel || "wechat",
    is_no_offer: Boolean(input.isNoOffer),
    week_start: mondayOf(now),
    raw_message: input.rawMessage,
    extras,
  };
  if (rfqId) {
    const { data: existing } = await db
      .from("trade_quotes")
      .select("id, code, extras, week_start, origin, load_port")
      .eq("supplier_id", input.supplierId)
      .eq("rfq_id", rfqId)
      .eq("kind", "rfq")
      .not("status", "in", "(superseded,no_offer)")
      .maybeSingle();
    if (existing?.id) {
      const prior =
        existing.extras && typeof existing.extras === "object" && !Array.isArray(existing.extras)
          ? (existing.extras as Record<string, unknown>)
          : {};
      row.extras = { ...prior, ...extras };
      if (existing.week_start) row.week_start = existing.week_start;
      if (!text(row.origin) && text(existing.origin)) row.origin = existing.origin;
      if (!text(row.load_port) && text(existing.load_port)) row.load_port = existing.load_port;
      if (!text(existing.code)) row.code = await nextOfferCode(now);
      const { error } = await db.from("trade_quotes").update(row).eq("id", existing.id);
      if (error) throw databaseError("update WeChat quote", error);
      await markRfqAskQuoted(rfqId, input.supplierId, Boolean(input.isNoOffer)).catch(() => undefined);
      await maybePromoteRfqToDesk(rfqId, Boolean(input.isNoOffer));
      if (input.kind === "weekly") await stampWeekly(String(existing.id));
      return;
    }
  }
  row.code = await nextOfferCode(now);
  const { data: saved, error } = await db.from("trade_quotes").insert(row).select("id").single();
  if (error) throw databaseError("save WeChat quote", error);
  if (input.kind === "weekly" && saved?.id) await stampWeekly(String(saved.id));
  if (rfqId) await markRfqAskQuoted(rfqId, input.supplierId, Boolean(input.isNoOffer)).catch(() => undefined);
  await maybePromoteRfqToDesk(rfqId, Boolean(input.isNoOffer));
}

/** Saves one WhatsApp line on the buyer. A repeat of the same line, or the same provider id, is ignored. */
export async function recordWhatsAppLine(input: {
  phone: string;
  direction: "in" | "out";
  body: string;
  sid?: string;
  at?: string;
}) {
  const db = dataClient();
  if (!db) return { ok: false as const, error: DATA_OFFLINE };
  const body = input.body.trim().slice(0, 4000);
  const phone = e164(input.phone);
  if (!body || !phone) return { ok: false as const, error: "Need a phone and a message." };
  const buyer = await getTradeBuyerByWhatsApp(phone);
  const sid = input.sid?.trim() || "";
  const at = input.at && Number.isFinite(Date.parse(input.at)) ? new Date(input.at).toISOString() : new Date().toISOString();
  const filters = [buyer ? `buyer_id.eq.${buyer.id}` : "", `from_address.eq.${phone}`, `to_address.eq.${phone}`].filter(Boolean);
  const { data: recent } = await db
    .from("trade_messages")
    .select("body, direction, payload, created_at")
    .eq("channel", "whatsapp")
    .or(filters.join(","))
    .order("created_at", { ascending: false })
    .limit(120);
  const duplicate = ((recent ?? []) as Record<string, unknown>[]).some((row) => {
    const payload = row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : {};
    if (sid && text(payload.sid) === sid) return true;
    if (text(row.direction) !== input.direction || text(row.body).trim() !== body) return false;
    const stamp = Date.parse(text(row.created_at));
    return Number.isFinite(stamp) && Math.abs(stamp - Date.parse(at)) < 2 * 60 * 1000;
  });
  if (duplicate) return { ok: true as const, skipped: true };
  const { error } = await db.from("trade_messages").insert({
    direction: input.direction,
    channel: "whatsapp",
    buyer_id: buyer?.id ?? null,
    from_address: input.direction === "in" ? phone : null,
    to_address: input.direction === "out" ? phone : null,
    body,
    payload: { source: "whatsapp", ...(sid ? { sid } : {}) },
    created_at: at,
  });
  if (error) {
    console.error("[trade] whatsapp line", error);
    return { ok: false as const, error: "Could not save the WhatsApp line." };
  }
  return { ok: true as const, skipped: false };
}

export async function logTradeMessage(input: {
  direction: "in" | "out";
  channel: "email" | "whatsapp" | "wechat" | "phone" | "other";
  supplierId?: string;
  buyerId?: string;
  rfqId?: string;
  fromAddress?: string;
  toAddress?: string;
  body: string;
  payload?: Record<string, unknown>;
}) {
  const db = dataClient();
  if (!db) return;
  await db.from("trade_messages").insert({
    direction: input.direction,
    channel: input.channel,
    supplier_id: input.supplierId ?? null,
    buyer_id: input.buyerId ?? null,
    from_address: input.fromAddress ?? null,
    to_address: input.toAddress ?? null,
    body: input.body,
    payload: input.payload ?? {},
    rfq_id: input.rfqId ?? null,
  });
}

function askStatus(raw: unknown): RfqAskStatus {
  const value = text(raw);
  return value === "skipped" || value === "sent" || value === "failed" || value === "quoted" || value === "no_offer" || value === "queued"
    ? value
    : "queued";
}

export async function upsertRfqAsk(input: {
  rfqId: string;
  supplierId: string;
  status: RfqAskStatus;
  error?: string;
  extras?: Record<string, unknown>;
}) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const now = new Date().toISOString();
  const { error } = await db.from("trade_rfq_asks").upsert(
    {
      rfq_id: input.rfqId,
      supplier_id: input.supplierId,
      status: input.status,
      error: input.error || null,
      sent_at: input.status === "sent" ? now : undefined,
      extras: input.extras ?? {},
      updated_at: now,
    },
    { onConflict: "rfq_id,supplier_id" },
  );
  if (error) throw databaseError("save RFQ ask", error);
}

export async function markRfqAskQuoted(rfqId: string, supplierId: string, noOffer: boolean) {
  const db = dataClient();
  if (!db) return;
  const { error } = await db
    .from("trade_rfq_asks")
    .update({ status: noOffer ? "no_offer" : "quoted", error: null, updated_at: new Date().toISOString() })
    .eq("rfq_id", rfqId)
    .eq("supplier_id", supplierId);
  if (error && !isMissingTable(error)) throw databaseError("mark RFQ ask quoted", error);
}

export async function markSupplierLastRfq(id: string, code: string) {
  const db = dataClient();
  if (!db) return;
  const { error } = await db
    .from("trade_suppliers")
    .update({
      last_rfq_code: code,
      awaiting_reply: "awaiting_previous_quote",
      last_contact_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw databaseError("mark supplier last RFQ", error);
}

export async function listDeskCandidateQuotes(rfqId: string) {
  const db = dataClient();
  if (!db) return [];
  const { data, error } = await db
    .from("trade_quotes")
    .select("code, supplier_id, unit_price, currency, incoterm, quantity_mt, load_port, destination_port, received_at, is_no_offer, status")
    .eq("rfq_id", rfqId)
    .eq("kind", "rfq")
    .not("status", "in", "(superseded,no_offer)")
    .order("received_at", { ascending: true })
    .order("code", { ascending: true });
  if (error) throw databaseError("list desk candidate quotes", error);
  const ids = [...new Set((data ?? []).map((row) => text(row.supplier_id)).filter(Boolean))];
  const suppliers = ids.length
    ? await db.from("trade_suppliers").select("id, company_name, wechat_openid, email").in("id", ids)
    : { data: [] };
  const millMap = Object.fromEntries((suppliers.data ?? []).map((row) => [text(row.id), row as Record<string, unknown>]));
  return (data ?? [])
    .filter((row) => !row.is_no_offer && (num(row.unit_price) ?? 0) > 0)
    .map((row) => {
      const mill = millMap[text(row.supplier_id)] ?? {};
      return {
        offerCode: text(row.code),
        supplierId: text(row.supplier_id),
        supplierName: text(mill.company_name) || "Supplier",
        unitPrice: num(row.unit_price) ?? 0,
        currency: text(row.currency) || "USD",
        incoterm: text(row.incoterm),
        quantityMt: num(row.quantity_mt),
        loadPort: text(row.load_port),
        destination: text(row.destination_port),
        receivedAt: text(row.received_at),
        wechatOpenid: text(mill.wechat_openid),
        supplierEmail: text(mill.email),
      };
    });
}

export async function listLiveRfqQuoteKeys(rfqId: string) {
  const db = dataClient();
  if (!db) return { supplierIds: [] as string[], prices: [] as number[], loadPorts: [] as string[] };
  const { data, error } = await db
    .from("trade_quotes")
    .select("supplier_id, unit_price, load_port, is_no_offer, status")
    .eq("rfq_id", rfqId)
    .eq("kind", "rfq")
    .not("status", "in", "(superseded,no_offer)");
  if (error) throw databaseError("list live RFQ quotes", error);
  const supplierIds: string[] = [];
  const prices: number[] = [];
  const loadPorts: string[] = [];
  for (const row of data ?? []) {
    const id = text(row.supplier_id);
    if (id) supplierIds.push(id);
    const price = num(row.unit_price);
    if (price && price > 0) prices.push(price);
    const port = text(row.load_port);
    if (port) loadPorts.push(port);
  }
  return { supplierIds, prices, loadPorts };
}

export async function listRfqsWaitingOnSuppliers() {
  const db = dataClient();
  if (!db) return [];
  const { data, error } = await db
    .from("trade_rfqs")
    .select("id")
    .in("status", ["collecting", "open", "rfq_sent", "awaiting_desk"])
    .order("updated_at", { ascending: true })
    .limit(80);
  if (error) throw databaseError("list RFQs waiting on suppliers", error);
  return (data ?? []).map((row) => text(row.id)).filter(Boolean);
}

export async function skipSupplierInvite(id: string) {
  const db = dataClient();
  if (!db) return;
  const { error } = await db.from("trade_suppliers").update({ onboarding_status: "skipped" }).eq("id", id);
  if (error) throw databaseError("skip supplier invite", error);
}

export async function getTradeRfqRecord(id: string) {
  const db = dataClient();
  if (!db) return null;
  const narrow = await db
    .from("trade_rfqs")
    .select(
      "id, code, status, product_id, product_label, specification, quantity_mt, packing, incoterm, destination_port, destination_country, origin_preference, validity_requested, shipment_window, raw_message, extras, buyer_id, source_channel, created_at, updated_at",
    )
    .eq("id", id)
    .maybeSingle();
  const { data, error } = narrow.error && missingColumn(narrow.error)
    ? await db.from("trade_rfqs").select("*").eq("id", id).maybeSingle()
    : narrow;
  if (error) throw databaseError("load buyer request", error);
  return data ? (data as Record<string, unknown>) : null;
}

export async function getTradeRfqDesk(id: string): Promise<TradeRfqDesk | null> {
  const db = dataClient();
  if (!db) return null;
  const rfq = await getTradeRfqRecord(id);
  if (!rfq) return null;
  const buyerId = text(rfq.buyer_id);
  const [{ data: buyer }, { data: asks, error: askError }, { data: quotes }, { data: messages }] = await Promise.all([
    buyerId ? db.from("trade_buyers").select("company_name, contact_name, email, whatsapp_e164").eq("id", buyerId).maybeSingle() : Promise.resolve({ data: null }),
    db.from("trade_rfq_asks").select("*").eq("rfq_id", id),
    db.from("trade_quotes").select("code, supplier_id, unit_price, quantity_mt, incoterm, load_port, source_channel, is_no_offer, received_at, status").eq("rfq_id", id).eq("kind", "rfq"),
    db.from("trade_messages").select("id, direction, channel, body, created_at").eq("rfq_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  if (askError && !isMissingTable(askError)) throw databaseError("list RFQ asks", askError);
  const quoteRows = (quotes ?? []) as Record<string, unknown>[];
  const supplierIds = [
    ...new Set(
      [
        ...(asks ?? []).map((row) => text((row as { supplier_id: string }).supplier_id)),
        ...quoteRows.map((row) => text(row.supplier_id)),
      ].filter(Boolean),
    ),
  ];
  const { data: suppliers } = supplierIds.length
    ? await db.from("trade_suppliers").select("id, company_name, contact_name, wechat_openid, email, whatsapp_e164").in("id", supplierIds)
    : { data: [] };
  const millMap = Object.fromEntries((suppliers ?? []).map((row) => [text(row.id), row as Record<string, unknown>]));
  const sentAtBySupplier = new Map<string, string>();
  for (const row of asks ?? []) {
    const supplierId = text((row as { supplier_id?: string }).supplier_id);
    const sentAt = text((row as { sent_at?: string }).sent_at);
    if (supplierId && sentAt) sentAtBySupplier.set(supplierId, sentAt);
  }
  const quoteRowsBySupplier = new Map<string, Record<string, unknown>[]>();
  for (const row of quoteRows) {
    const supplierId = text(row.supplier_id);
    if (!supplierId) continue;
    const list = quoteRowsBySupplier.get(supplierId) ?? [];
    list.push(row);
    quoteRowsBySupplier.set(supplierId, list);
  }
  const product = text(rfq.product_label);
  const productType = text(rfq.specification);
  const deskAsks: TradeRfqAsk[] = [];
  const quotedSuppliers = new Set<string>();
  for (const [supplierId, rows] of quoteRowsBySupplier) {
    const mill = millMap[supplierId] ?? {};
    rows.forEach((row, index) => {
      const noOffer = row.is_no_offer === true || text(row.status) === "no_offer";
      quotedSuppliers.add(supplierId);
      deskAsks.push({
        id: text(row.code) || `quote-${supplierId}-${index}`,
        rfqId: id,
        supplierId,
        companyName: text(mill.company_name) || "Supplier",
        contactName: text(mill.contact_name),
        wechatOpenid: text(mill.wechat_openid) || null,
        status: noOffer ? "no_offer" : "quoted",
        error: "",
        sentAt: sentAtBySupplier.get(supplierId) || null,
        unitPrice: noOffer ? null : num(row.unit_price),
        quantityMt: num(row.quantity_mt),
        incoterm: text(row.incoterm),
        loadPort: text(row.load_port),
        quoteAt: text(row.received_at) || null,
        product,
        productType,
        channel: text(row.source_channel) || "WeChat",
        email: text(mill.email),
        whatsappE164: text(mill.whatsapp_e164) || null,
      });
    });
  }
  for (const row of asks ?? []) {
    const r = row as Record<string, unknown>;
    const supplierId = text(r.supplier_id);
    if (quotedSuppliers.has(supplierId)) continue;
    const mill = millMap[supplierId] ?? {};
    deskAsks.push({
      id: text(r.id),
      rfqId: id,
      supplierId,
      companyName: text(mill.company_name) || "Supplier",
      contactName: text(mill.contact_name),
      wechatOpenid: text(mill.wechat_openid) || null,
      status: askStatus(r.status),
      error: text(r.error),
      sentAt: text(r.sent_at) || null,
      email: text(mill.email),
      whatsappE164: text(mill.whatsapp_e164) || null,
      unitPrice: null,
      quantityMt: null,
      incoterm: "",
      loadPort: "",
      quoteAt: null,
      product,
      productType,
      channel: "WeChat",
    });
  }
  deskAsks.sort((a, b) => a.companyName.localeCompare(b.companyName));
  const b = (buyer ?? {}) as Record<string, unknown>;
  const extras =
    rfq.extras && typeof rfq.extras === "object" && !Array.isArray(rfq.extras) ? (rfq.extras as Record<string, unknown>) : {};
  const needsCapture = !text(rfq.specification) || !text(rfq.incoterm) || !text(rfq.destination_country);
  let thread: string[] = [];
  if (needsCapture) {
    const rows = await listTradeThread({
      channel: "whatsapp",
      buyerId,
      address: text(b.whatsapp_e164),
    }).catch(() => []);
    const start = Date.parse(text(rfq.created_at)) - 48 * 60 * 60 * 1000;
    const end = Date.parse(text(rfq.updated_at)) + 24 * 60 * 60 * 1000;
    thread = rows
      .filter((row) => {
        const at = Date.parse(row.createdAt);
        if (!Number.isFinite(at)) return true;
        if (Number.isFinite(start) && at < start) return false;
        if (Number.isFinite(end) && at > end) return false;
        return true;
      })
      .map((row) => row.body);
  }
  const captured = resolveCapturedRfq({
    specification: text(rfq.specification),
    incoterm: text(rfq.incoterm),
    destinationPort: text(rfq.destination_port),
    destinationCountry: text(rfq.destination_country),
    rawMessage: text(rfq.raw_message),
    extras,
    thread,
    product: text(rfq.product_label),
  });
  const fill: { productLabel?: string; specification?: string; incoterm?: string; destinationPort?: string; destinationCountry?: string } = {};
  if (!text(rfq.specification) && captured.specification) fill.specification = captured.specification;
  if (!text(rfq.incoterm) && captured.incoterm) fill.incoterm = captured.incoterm;
  if (!text(rfq.destination_port) && captured.destinationPort) fill.destinationPort = captured.destinationPort;
  if (!text(rfq.destination_country) && captured.destinationCountry) fill.destinationCountry = captured.destinationCountry;
  const shown = splitProductSpecification(text(rfq.product_label), captured.specification);
  const specification = shownSpecification(shown.product, shown.specification || captured.specification);
  if (shown.product && shown.product !== text(rfq.product_label)) fill.productLabel = shown.product;
  if (specification && specification !== text(rfq.specification)) fill.specification = specification;
  if (Object.keys(fill).length) await patchTradeRfq(text(rfq.id), fill).catch(() => undefined);
  return {
    id: text(rfq.id),
    code: text(rfq.code),
    status: text(rfq.status),
    productLabel: shown.product,
    specification,
    quantityMt: num(rfq.quantity_mt),
    packing: text(rfq.packing),
    incoterm: captured.incoterm,
    destinationPort: captured.destinationPort,
    destinationCountry: captured.destinationCountry,
    shipmentWindow: text(rfq.shipment_window),
    rawMessage: text(rfq.raw_message),
    buyerId,
    buyerCompany: text(b.company_name),
    buyerContact: text(b.contact_name),
    buyerEmail: text(b.email),
    buyerPhone: text(b.whatsapp_e164),
    createdAt: text(rfq.created_at),
    updatedAt: text(rfq.updated_at),
    asks: deskAsks,
    activity: (messages ?? []).map((row) => {
      const message = row as Record<string, unknown>;
      return {
        id: text(message.id),
        direction: text(message.direction) === "out" ? "out" as const : "in" as const,
        channel: text(message.channel),
        body: text(message.body),
        createdAt: text(message.created_at),
      };
    }),
  };
}

const ASK_PROGRESS = new Set(["quoted", "no_offer"]);

/** n8n fan-out and quote intake. Keeps the inquiry desk in step with the workflow. */
export async function recordWorkflowRfqAsk(input: {
  requestId?: string;
  rfqId?: string;
  supplierId?: string;
  wechatOpenId?: string;
  status: string;
  error?: string;
  log?: boolean;
}): Promise<{ ok: true; skipped?: true; reason?: string; rfqId?: string; supplierId?: string; status?: RfqAskStatus } | { ok: false; error: string }> {
  const db = dataClient();
  if (!db) return { ok: false, error: DATA_OFFLINE };
  const status = askStatus(input.status);
  if (!RFQ_ASK_STATUSES.includes(input.status as RfqAskStatus)) {
    return { ok: false, error: "Unknown ask status." };
  }
  const rfqId = text(input.rfqId) || (await findRfqIdByCode(text(input.requestId))) || "";
  if (!rfqId) return { ok: true, skipped: true, reason: "rfq_not_found" };
  let supplierId = text(input.supplierId);
  if (!supplierId && text(input.wechatOpenId)) {
    const supplier = await getTradeSupplierByWechatOpenid(text(input.wechatOpenId));
    supplierId = supplier?.id || "";
  }
  if (!supplierId) return { ok: true, skipped: true, reason: "supplier_not_found" };
  const { data: existing } = await db
    .from("trade_rfq_asks")
    .select("status")
    .eq("rfq_id", rfqId)
    .eq("supplier_id", supplierId)
    .maybeSingle();
  if (existing && ASK_PROGRESS.has(text(existing.status)) && !ASK_PROGRESS.has(status)) {
    return { ok: true, rfqId, supplierId, status: askStatus(existing.status) };
  }
  await upsertRfqAsk({
    rfqId,
    supplierId,
    status,
    error: text(input.error),
  });
  const alreadyPriced = Boolean(existing && ASK_PROGRESS.has(text(existing.status)));
  if (!alreadyPriced && (status === "quoted" || status === "no_offer")) {
    await emailSupplierQuote(rfqId, supplierId, status === "no_offer").catch((error) => {
      console.error("[trade] supplier quote email", error);
    });
  }
  if (input.log !== false) {
    const note =
      status === "sent"
        ? "RFQ sent on WeChat"
        : status === "failed"
          ? `WeChat send failed${text(input.error) ? `: ${text(input.error)}` : ""}`
          : status === "quoted"
            ? "Supplier quote received"
            : status === "no_offer"
              ? "Supplier replied no offer"
              : `Supplier ask ${status}`;
    await logTradeMessage({
      direction: status === "quoted" || status === "no_offer" ? "in" : "out",
      channel: "wechat",
      supplierId,
      rfqId,
      body: note,
      payload: { event: "rfq_ask", status },
    });
  }
  return { ok: true, rfqId, supplierId, status };
}

async function emailSupplierQuote(rfqId: string, supplierId: string, noOffer: boolean) {
  const db = dataClient();
  if (!db) return;
  const [rfq, supplier, quoteResult] = await Promise.all([
    getTradeRfqRecord(rfqId),
    getTradeSupplier(supplierId),
    db
      .from("trade_quotes")
      .select("unit_price, currency, incoterm")
      .eq("rfq_id", rfqId)
      .eq("supplier_id", supplierId)
      .order("received_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const quote = (quoteResult.data ?? {}) as Record<string, unknown>;
  const price = num(quote.unit_price);
  const { notifySupplierQuote } = await import("@/lib/trade/admin-alerts");
  await notifySupplierQuote({
    requestId: text(rfq?.code) || rfqId,
    supplier: supplier?.companyName || "Supplier",
    product: text(rfq?.product_label),
    unitPrice: price ? `${text(quote.currency) || "USD"} ${price} / MT` : "",
    incoterm: text(quote.incoterm),
    noOffer,
  });
}

const CLOSED_RFQ = new Set(["won", "lost", "expired", "closed"]);

const BUYER_COLUMNS =
  "id, code, company_name, contact_name, email, whatsapp_e164, wechat_id, country, address, job_title, buyer_type, products_of_interest, kyc_status, status, partner_name, partner_email, onboarding_status, invited_at, last_contact_at, notes, created_at, updated_at";

export async function listTradeBuyers(): Promise<TradeBuyer[]> {
  const db = dataClient();
  if (!db) return [];
  const narrow = db.from("trade_buyers").select(BUYER_COLUMNS).order("updated_at", { ascending: false });
  const [{ data, error }, rfqs] = await Promise.all([
    narrow.then((result) =>
      result.error && missingColumn(result.error) ? db.from("trade_buyers").select("*").order("updated_at", { ascending: false }) : result,
    ),
    db.from("trade_rfqs").select("buyer_id, status, created_at, updated_at"),
  ]);
  if (error) throw databaseError("list buyers", error);
  const stats = new Map<string, { enquiryCount: number; openTrades: number; lastEnquiryAt: string | null }>();
  for (const item of rfqs.error ? [] : rfqs.data ?? []) {
    const row = item as Record<string, unknown>;
    const id = text(row.buyer_id);
    if (!id) continue;
    const current = stats.get(id) ?? { enquiryCount: 0, openTrades: 0, lastEnquiryAt: null as string | null };
    current.enquiryCount += 1;
    if (!CLOSED_RFQ.has(text(row.status))) current.openTrades += 1;
    const at = text(row.updated_at) || text(row.created_at);
    if (at && (!current.lastEnquiryAt || at > current.lastEnquiryAt)) current.lastEnquiryAt = at;
    stats.set(id, current);
  }
  return (data ?? []).map((row) => {
    const buyer = buyerFrom(row as Record<string, unknown>);
    const extra = stats.get(buyer.id);
    return extra ? { ...buyer, ...extra } : buyer;
  });
}

function buyerFrom(row: Record<string, unknown>): TradeBuyer {
  return {
    id: text(row.id),
    code: text(row.code),
    companyName: text(row.company_name),
    contactName: text(row.contact_name),
    email: text(row.email),
    whatsappE164: text(row.whatsapp_e164) || null,
    wechatId: text(row.wechat_id),
    country: text(row.country),
    address: text(row.address),
    jobTitle: text(row.job_title),
    buyerType: text(row.buyer_type),
    productsOfInterest: text(row.products_of_interest),
    kycStatus: text(row.kyc_status) || "pending",
    status: text(row.status) || "active",
    partnerName: text(row.partner_name),
    partnerEmail: text(row.partner_email),
    onboardingStatus: onboarding(row.onboarding_status),
    invitedAt: text(row.invited_at) || null,
    lastContactAt: text(row.last_contact_at) || null,
    notes: text(row.notes),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
    enquiryCount: 0,
    openTrades: 0,
    lastEnquiryAt: null,
  };
}

function buyerWrite(input: TradeBuyerDraft) {
  const phone = e164(input.phone);
  return {
    company_name: input.companyName.trim(),
    contact_name: input.contactName.trim() || null,
    job_title: input.jobTitle.trim() || null,
    email: input.email.trim().toLowerCase() || null,
    whatsapp_e164: phone,
    wechat_id: input.wechatId?.trim() || null,
    country: input.country.trim() || null,
    address: input.address.trim() || null,
    buyer_type: input.buyerType.trim() || null,
    products_of_interest: input.productsOfInterest.trim() || null,
    notes: input.notes.trim() || null,
    partner_name: input.partnerName?.trim() || null,
    partner_email: input.partnerEmail?.trim().toLowerCase() || null,
  };
}

export async function getTradeBuyer(id: string): Promise<TradeBuyer | null> {
  const db = dataClient();
  if (!db) return null;
  const { data, error } = await db.from("trade_buyers").select("*").eq("id", id).maybeSingle();
  if (error) throw databaseError("read buyer", error);
  return data ? buyerFrom(data as Record<string, unknown>) : null;
}

export async function getTradeBuyerByWhatsApp(phone: string): Promise<TradeBuyer | null> {
  const db = dataClient();
  if (!db) return null;
  const e164Phone = e164(phone);
  if (!e164Phone) return null;
  const { data, error } = await db.from("trade_buyers").select("*").eq("whatsapp_e164", e164Phone).maybeSingle();
  if (error) throw databaseError("read buyer by WhatsApp", error);
  return data ? buyerFrom(data as Record<string, unknown>) : null;
}

export async function getTradeBuyerByEmail(email: string): Promise<TradeBuyer | null> {
  const db = dataClient();
  if (!db) return null;
  const key = email.trim().toLowerCase();
  if (!key) return null;
  const exact = await db.from("trade_buyers").select("*").eq("email", key).limit(2);
  if (!exact.error) {
    const row = (exact.data ?? []).find((item) => text((item as Record<string, unknown>).email).trim().toLowerCase() === key);
    if (row) return buyerFrom(row as Record<string, unknown>);
  }
  const pattern = key.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
  const loose = await db.from("trade_buyers").select("*").ilike("email", pattern).limit(5);
  if (!loose.error) {
    const row = (loose.data ?? []).find((item) => text((item as Record<string, unknown>).email).trim().toLowerCase() === key);
    if (row) return buyerFrom(row as Record<string, unknown>);
  }
  const buyers = await listTradeBuyers().catch(() => [] as TradeBuyer[]);
  return buyers.find((buyer) => buyer.email.trim().toLowerCase() === key) ?? null;
}

export async function insertTradeBuyer(input: TradeBuyerDraft) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { data: code, error: codeError } = await db.rpc("trade_next_code", {
    counter_key: "next_buyer_number",
    prefix: "B-",
    pad: 3,
  });
  if (codeError) throw databaseError("allocate buyer code", codeError);
  const body = buyerWrite(input);
  const { data, error } = await db
    .from("trade_buyers")
    .insert({
      code: String(code),
      ...body,
      status: "active",
      kyc_status: "pending",
      onboarding_status: input.linkedOnWhatsApp ? "subscribed" : "to_invite",
    })
    .select("*")
    .single();
  if (error) throw databaseError("create buyer", error);
  return buyerFrom(data as Record<string, unknown>);
}

async function deleteBuyerWhatsAppMemory(db: NonNullable<ReturnType<typeof dataClient>>, buyerIds: string[], phones: string[]) {
  for (let i = 0; i < buyerIds.length; i += 80) {
    const { error } = await db.from("trade_messages").delete().in("buyer_id", buyerIds.slice(i, i + 80));
    if (error) throw databaseError("delete buyer chat history", error);
  }
  for (const phone of phones) {
    const { error } = await db
      .from("trade_messages")
      .delete()
      .eq("channel", "whatsapp")
      .or(`from_address.eq.${phone},to_address.eq.${phone}`);
    if (error) throw databaseError("delete WhatsApp thread for number", error);
  }
}

export async function deleteTradeBuyers(ids: string[]) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return 0;
  const { data: rows, error: readError } = await db.from("trade_buyers").select("id, whatsapp_e164").in("id", unique);
  if (readError) throw databaseError("read buyers before delete", readError);
  const phones = [
    ...new Set(
      (rows ?? [])
        .map((row) => e164(text((row as Record<string, unknown>).whatsapp_e164)))
        .filter((phone): phone is string => Boolean(phone)),
    ),
  ];
  await deleteBuyerWhatsAppMemory(db, unique, phones);
  for (let i = 0; i < unique.length; i += 80) {
    const { error } = await db.from("trade_buyers").delete().in("id", unique.slice(i, i + 80));
    if (error) throw databaseError("delete buyers", error);
  }
  return unique.length;
}

export async function updateTradeBuyer(id: string, input: TradeBuyerDraft) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const body = buyerWrite(input);
  const patch: Record<string, unknown> = { ...body };
  if (!body.whatsapp_e164) delete patch.whatsapp_e164;
  const { data, error } = await db.from("trade_buyers").update(patch).eq("id", id).select("*").single();
  if (error) throw databaseError("update buyer", error);
  return buyerFrom(data as Record<string, unknown>);
}

export async function markBuyerOnWhatsApp(id: string, phone: string) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const e164Phone = e164(phone);
  if (!e164Phone) throw new Error("A WhatsApp number is required.");
  const { data, error } = await db
    .from("trade_buyers")
    .update({
      whatsapp_e164: e164Phone,
      onboarding_status: "subscribed",
      last_contact_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw databaseError("mark buyer on WhatsApp", error);
  return buyerFrom(data as Record<string, unknown>);
}

export async function markBuyerInvited(id: string, email: string) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const now = new Date().toISOString();
  const current = await getTradeBuyer(id);
  const { data, error } = await db
    .from("trade_buyers")
    .update({
      onboarding_status: current?.onboardingStatus === "subscribed" ? "subscribed" : "invited",
      invited_at: now,
      invited_email: email,
      last_contact_at: now,
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw databaseError("mark buyer invited", error);
  return buyerFrom(data as Record<string, unknown>);
}

export async function linkBuyerWhatsApp(input: { phone: string; email: string }) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const email = input.email.trim().toLowerCase();
  const phone = e164(input.phone);
  if (!email || !phone) return { ok: false as const, error: "phone and email are required." };
  const { data: rows, error: lookupError } = await db
    .from("trade_buyers")
    .select("*")
    .or(`email.eq.${email},invited_email.eq.${email}`)
    .limit(5);
  if (lookupError) throw databaseError("find buyer for WhatsApp start", lookupError);
  const match = (rows ?? []).find((row) => {
    const r = row as Record<string, unknown>;
    return [r.email, r.invited_email].some((value) => String(value ?? "").trim().toLowerCase() === email);
  });
  if (!match) return { ok: false as const, unmatched: true as const, error: "No buyer with that invite email." };
  const { data, error } = await db
    .from("trade_buyers")
    .update({
      whatsapp_e164: phone,
      onboarding_status: "subscribed",
      last_contact_at: new Date().toISOString(),
    })
    .eq("id", String((match as { id: string }).id))
    .select("*")
    .single();
  if (error) throw databaseError("link buyer WhatsApp", error);
  const buyer = buyerFrom(data as Record<string, unknown>);
  await logTradeMessage({
    direction: "in",
    channel: "whatsapp",
    buyerId: buyer.id,
    fromAddress: phone,
    toAddress: email,
    body: "WhatsApp invite",
    payload: { event: "start", phone, email },
  });
  return { ok: true as const, buyer };
}

function sameName(left: string, right: string) {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export async function linkBuyerWhatsAppFromHello(input: { phone: string; name: string; company: string }) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const phone = e164(input.phone);
  const company = input.company.trim();
  const name = input.name.trim();
  if (!phone || !company || !name) return { ok: false as const, unmatched: true as const, error: "name and company are required." };
  const { data: rows, error: lookupError } = await db
    .from("trade_buyers")
    .select("*")
    .ilike("company_name", company)
    .in("onboarding_status", ["to_invite", "invited", "subscribed"])
    .limit(20);
  if (lookupError) throw databaseError("find buyer for WhatsApp hello", lookupError);
  const matches = (rows ?? []).filter((row) => {
    const r = row as Record<string, unknown>;
    return sameName(text(r.contact_name), name) && sameName(text(r.company_name), company);
  });
  const match = matches.length === 1 ? matches[0] : null;
  if (!match) return { ok: false as const, unmatched: true as const, error: "No invited buyer matches that name and company." };
  const { data, error } = await db
    .from("trade_buyers")
    .update({
      whatsapp_e164: phone,
      onboarding_status: "subscribed",
      last_contact_at: new Date().toISOString(),
    })
    .eq("id", String((match as { id: string }).id))
    .select("*")
    .single();
  if (error) throw databaseError("link buyer WhatsApp", error);
  const buyer = buyerFrom(data as Record<string, unknown>);
  await logTradeMessage({
    direction: "in",
    channel: "whatsapp",
    buyerId: buyer.id,
    fromAddress: phone,
    toAddress: buyer.email,
    body: "WhatsApp invite",
    payload: { event: "start", phone, name, company },
  });
  return { ok: true as const, buyer };
}

/** The counter can sit behind codes already filed. Keep taking the next number until the code is free. */
async function nextUnusedRfqCode(db: NonNullable<ReturnType<typeof dataClient>>) {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const { data: code, error: codeError } = await db.rpc("trade_next_code", {
      counter_key: "next_rfq_number",
      prefix: "rfq#",
      pad: 3,
    });
    if (codeError) throw databaseError("allocate RFQ code", codeError);
    const keys = rfqLookupKeys(String(code));
    const { data, error } = await db.from("trade_rfqs").select("id").in("code", keys).limit(1);
    if (error) throw databaseError("check RFQ code", error);
    if (!data?.length) return String(code);
  }
  throw new Error("The RFQ number could not be created. Wait a moment and try again.");
}

export async function insertWhatsAppRfq(input: {
  buyerId: string;
  productLabel: string;
  specification?: string;
  quantityMt?: string;
  packing?: string;
  destinationPort?: string;
  destinationCountry?: string;
  incoterm?: string;
  shipmentWindow?: string;
  rawMessage: string;
  extras?: Record<string, unknown>;
  status?: "collecting" | "open";
  sourceChannel?: string;
}) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const code = await nextUnusedRfqCode(db);
  const qty = num(String(input.quantityMt || "").replace(/[^\d.]/g, ""));
  const { data, error } = await db
    .from("trade_rfqs")
    .insert({
      code: String(code),
      buyer_id: input.buyerId,
      product_label: splitProductSpecification(input.productLabel || "", input.specification || "").product,
      specification: splitProductSpecification(input.productLabel || "", input.specification || "").specification || null,
      quantity_mt: qty,
      packing: input.packing || null,
      destination_port: input.destinationPort || null,
      destination_country: input.destinationCountry || null,
      incoterm: input.incoterm || null,
      shipment_window: input.shipmentWindow || null,
      source_channel: input.sourceChannel?.trim() || "whatsapp",
      status: input.status === "open" ? "open" : "collecting",
      raw_message: input.rawMessage,
      extras: input.extras ?? {},
    })
    .select("id, code")
    .single();
  if (error) throw databaseError("save WhatsApp RFQ", error);
  return { id: text(data.id), code: text(data.code) };
}

const RFQ_COLUMNS =
  "id, code, buyer_company, product_label, quantity_mt, packing, incoterm, destination_port, destination_country, shipment_window, status, buyer_ready, ready_quote_count, buyer_unit_price, supplier_unit_price, selected_supplier, created_at, updated_at";

export async function listTradeRfqs(): Promise<TradeRfq[]> {
  const db = dataClient();
  if (!db) return [];
  const narrow = await db.from("trade_rfq_board").select(RFQ_COLUMNS).order("updated_at", { ascending: false });
  const { data, error } = narrow.error && missingColumn(narrow.error)
    ? await db.from("trade_rfq_board").select("*").order("updated_at", { ascending: false })
    : narrow;
  if (error) throw databaseError("list RFQs", error);
  const ids = (data ?? []).map((row) => text((row as Record<string, unknown>).id)).filter(Boolean);
  const specs = ids.length ? await db.from("trade_rfqs").select("id, specification").in("id", ids) : { data: [] as Array<{ id: string; specification: string | null }> };
  const specMap = Object.fromEntries((specs.data ?? []).map((row) => [text(row.id), text(row.specification)]));
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const productLabel = text(r.product_label);
    return {
      id: text(r.id),
      code: text(r.code),
      buyerCompany: text(r.buyer_company) || null,
      productLabel,
      specification: shownSpecification(productLabel, specMap[text(r.id)] || text(r.specification)),
      quantityMt: num(r.quantity_mt),
      packing: text(r.packing),
      incoterm: text(r.incoterm),
      destinationPort: text(r.destination_port),
      destinationCountry: text(r.destination_country),
      shipmentWindow: text(r.shipment_window),
      status: text(r.status),
      buyerReady: Boolean(r.buyer_ready),
      readyQuoteCount: Number(r.ready_quote_count) || 0,
      buyerUnitPrice: num(r.buyer_unit_price),
      supplierUnitPrice: num(r.supplier_unit_price),
      selectedSupplier: text(r.selected_supplier) || null,
      createdAt: text(r.created_at),
      updatedAt: text(r.updated_at),
    };
  });
}

export async function listTradeQuotes(): Promise<TradeQuote[]> {
  const db = dataClient();
  if (!db) return [];
  const quoteColumns = "id, code, kind, product_label, specification, unit_price, currency, quantity_mt, load_port, incoterm, status, ready, source_channel, received_at, rfq_id, supplier_id";
  const narrow = await db.from("trade_quotes").select(quoteColumns).order("received_at", { ascending: false }).limit(500);
  const { data, error } = narrow.error && missingColumn(narrow.error)
    ? await db.from("trade_quotes").select("id, code, kind, product_label, unit_price, currency, quantity_mt, load_port, incoterm, status, ready, source_channel, received_at, rfq_id, supplier_id").order("received_at", { ascending: false }).limit(500)
    : narrow;
  if (error) throw databaseError("list quotes", error);
  const rfqIds = [...new Set((data ?? []).map((row) => row.rfq_id).filter(Boolean))] as string[];
  const supplierIds = [...new Set((data ?? []).map((row) => row.supplier_id).filter(Boolean))] as string[];
  const rfqs = rfqIds.length ? await db.from("trade_rfqs").select("id, code").in("id", rfqIds) : { data: [] };
  const suppliers = supplierIds.length ? await db.from("trade_suppliers").select("id, company_name").in("id", supplierIds) : { data: [] };
  const rfqMap = Object.fromEntries((rfqs.data ?? []).map((row) => [row.id, row.code]));
  const millMap = Object.fromEntries((suppliers.data ?? []).map((row) => [row.id, row.company_name]));
  return (data ?? []).map((row) => {
    const quote = row as Record<string, unknown>;
    return {
    id: text(quote.id),
    code: text(quote.code) || null,
    kind: text(quote.kind),
    rfqCode: quote.rfq_id ? text(rfqMap[quote.rfq_id as string]) || null : null,
    supplierName: quote.supplier_id ? text(millMap[quote.supplier_id as string]) || null : null,
    productLabel: text(quote.product_label),
    specification: shownSpecification(text(quote.product_label), text(quote.specification)),
    unitPrice: num(quote.unit_price),
    currency: text(quote.currency) || "USD",
    quantityMt: num(quote.quantity_mt),
    loadPort: text(quote.load_port),
    incoterm: text(quote.incoterm),
    status: text(quote.status),
    ready: Boolean(quote.ready),
    sourceChannel: text(quote.source_channel) || null,
    receivedAt: text(quote.received_at),
    };
  });
}

export async function listTradeFreightQuotes(): Promise<TradeFreightQuote[]> {
  const db = dataClient();
  if (!db) return [];
  const { data, error } = await db
    .from("trade_freight_quotes")
    .select("id, kind, origin_port, destination_port, rate, currency, is_no_offer, received_at")
    .order("received_at", { ascending: false })
    .limit(200);
  if (error) throw databaseError("list freight quotes", error);
  return (data ?? []).map((row) => ({
    id: text(row.id),
    kind: text(row.kind),
    originPort: text(row.origin_port),
    destinationPort: text(row.destination_port),
    rate: num(row.rate),
    currency: text(row.currency) || "USD",
    isNoOffer: Boolean(row.is_no_offer),
    receivedAt: text(row.received_at),
  }));
}

export async function tradeCounts(): Promise<TradeCounts> {
  const empty: TradeCounts = {
    buyers: 0,
    suppliers: 0,
    toInvite: 0,
    invited: 0,
    subscribed: 0,
    rfqs: 0,
    openRfqs: 0,
    quotes: 0,
    readyQuotes: 0,
    freightQuotes: 0,
  };
  const db = dataClient();
  if (!db) return empty;
  const closed = "(won,lost,expired,closed)";
  const [buyers, suppliers, toInvite, invited, subscribed, rfqs, openRfqs, quotes, readyQuotes, freight] = await Promise.all([
    db.from("trade_buyers").select("id", { count: "exact", head: true }),
    db.from("trade_suppliers").select("id", { count: "exact", head: true }),
    db.from("trade_suppliers").select("id", { count: "exact", head: true }).eq("onboarding_status", "to_invite"),
    db.from("trade_suppliers").select("id", { count: "exact", head: true }).eq("onboarding_status", "invited"),
    db.from("trade_suppliers").select("id", { count: "exact", head: true }).eq("onboarding_status", "subscribed"),
    db.from("trade_rfqs").select("id", { count: "exact", head: true }),
    db.from("trade_rfqs").select("id", { count: "exact", head: true }).not("status", "in", closed),
    db.from("trade_quotes").select("id", { count: "exact", head: true }),
    db.from("trade_quotes").select("id", { count: "exact", head: true }).eq("ready", true),
    db.from("trade_freight_quotes").select("id", { count: "exact", head: true }),
  ]);
  return {
    buyers: buyers.count ?? 0,
    suppliers: suppliers.count ?? 0,
    toInvite: toInvite.count ?? 0,
    invited: invited.count ?? 0,
    subscribed: subscribed.count ?? 0,
    rfqs: rfqs.count ?? 0,
    openRfqs: openRfqs.count ?? 0,
    quotes: quotes.count ?? 0,
    readyQuotes: readyQuotes.count ?? 0,
    freightQuotes: freight.count ?? 0,
  };
}
