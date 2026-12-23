import "server-only";

import { DATA_OFFLINE, dataClient, databaseError, isMissingTable } from "@/lib/data/db";
import {
  getTradeSupplierByWechatOpenid,
  setSupplierProducts,
} from "@/lib/trade/store";
import {
  beginInvitedOnboarding,
  invitedOnboardingPrompt,
  needsInvitedOnboarding,
  supplierTurn,
  type Audit,
  type Capability,
  type CatalogueProduct,
  type Conversation,
  type DraftProduct,
  type SupplierStatus,
} from "@/lib/trade/supplier-wechat";
import { familyCatalogue, mapCapabilitiesToFamily, splitCatalogueName } from "@/lib/trade/product-family";
import { sendWechatText } from "@/lib/wechat/send";

/**
 * CONFIG_SUPPLIER_STORE: trade_suppliers, trade_supplier_capabilities, trade_wechat_conversations, trade_supplier_audit.
 * CONFIG_PRODUCT_CATALOGUE: trade_products (name, extras.synonyms, extras.category).
 * Spec status is extras.match_status. trade_suppliers.status stays active | inactive | dormant.
 * CRED_WECHAT and CONFIG_TEMPLATE_* stay in the WeChat send module. This file does not invent them.
 */

const text = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

function extrasOf(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function quantity(value: unknown) {
  if (value == null || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function list(value: unknown) {
  return Array.isArray(value) ? value.map((item) => text(item)).filter(Boolean) : [];
}

export async function loadCatalogue(): Promise<{ rows: CatalogueProduct[]; missing: boolean }> {
  const db = dataClient();
  if (!db) return { rows: [], missing: true };
  const { data, error } = await db.from("trade_products").select("id, name, extras").order("name").limit(5000);
  if (error) {
    if (isMissingTable(error)) return { rows: [], missing: true };
    throw databaseError("load product catalogue", error);
  }
  return {
    missing: false,
    rows: (data ?? []).map((row) => {
      const record = row as Record<string, unknown>;
      const extras = extrasOf(record.extras);
      return {
        id: text(record.id),
        name: text(record.name),
        category: text(extras.category),
        synonyms: list(extras.synonyms),
      };
    }),
  };
}

export async function loadCapabilities(): Promise<{ rows: Capability[]; missing: boolean }> {
  const db = dataClient();
  if (!db) return { rows: [], missing: true };
  const narrow = await db
    .from("trade_supplier_capabilities")
    .select("supplier_id, product_id, product_category, capacity_quantity, capacity_unit, capacity_period, min_order_quantity, load_regions, status, source, valid_from, valid_to");
  const missingColumn = narrow.error && (narrow.error.code === "42703" || narrow.error.code === "PGRST204" || /column .+ does not exist/i.test(narrow.error.message));
  const { data, error } = missingColumn ? await db.from("trade_supplier_capabilities").select("*") : narrow;
  if (error) {
    if (isMissingTable(error)) return { rows: [], missing: true };
    throw databaseError("load supplier capabilities", error);
  }
  return {
    missing: false,
    rows: (data ?? []).map((row) => {
      const record = row as Record<string, unknown>;
      const status = text(record.status);
      const source = text(record.source);
      return {
        supplierId: text(record.supplier_id),
        productId: text(record.product_id),
        productName: "",
        category: text(record.product_category),
        status: status === "removed" || status === "suspended" ? status : "active",
        capacity: quantity(record.capacity_quantity),
        unit: text(record.capacity_unit),
        period: text(record.capacity_period),
        minOrder: quantity(record.min_order_quantity),
        regions: list(record.load_regions),
        source: source === "catalogue_chat" || source === "approver" ? source : "onboarding",
        validFrom: text(record.valid_from) || null,
        validTo: text(record.valid_to) || null,
      };
    }),
  };
}

function conversationFrom(row: Record<string, unknown>): Conversation | null {
  const partial = extrasOf(row.partial_answers);
  if (!partial.step || !partial.workflow) return null;
  const expiresAt = text(row.expires_at) || text(partial.expiresAt);
  if (expiresAt && Date.parse(expiresAt) < Date.now()) return null;
  const ids = list(row.message_ids);
  return { ...(partial as Conversation), email: text(partial.email), invited: Boolean(partial.invited), openId: text(row.wechat_openid), messageIds: ids.length ? ids : list(partial.messageIds), expiresAt };
}

async function loadConversation(openId: string): Promise<{ state: Conversation | null; missing: boolean }> {
  const db = dataClient();
  if (!db) return { state: null, missing: true };
  const { data, error } = await db.from("trade_wechat_conversations").select("*").eq("wechat_openid", openId).maybeSingle();
  if (error) {
    if (isMissingTable(error)) return { state: null, missing: true };
    throw databaseError("load WeChat conversation", error);
  }
  return { state: data ? conversationFrom(data as Record<string, unknown>) : null, missing: false };
}

async function saveConversation(state: Conversation, supplierId: string | null) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { error } = await db.from("trade_wechat_conversations").upsert({
    wechat_openid: state.openId,
    supplier_id: supplierId,
    workflow: state.workflow,
    current_step: state.step,
    partial_answers: state,
    message_ids: state.messageIds,
    started_at: state.startedAt,
    last_message_at: state.lastMessageAt,
    expires_at: state.expiresAt,
  });
  if (error) throw databaseError("save WeChat conversation", error);
}

export async function appendSupplierAudit(input: Audit & { actor: string; openId?: string; rfqId?: string }) {
  const db = dataClient();
  if (!db) return;
  const { error } = await db.from("trade_supplier_audit").insert({
    actor: input.actor,
    action: input.action,
    entity: input.entity,
    before: { value: input.before },
    after: { value: input.after },
    source: input.source,
    conversation_ref: input.openId || null,
    rfq_id: input.rfqId || null,
  });
  if (error && !isMissingTable(error)) throw databaseError("append supplier audit", error);
}

async function supplierExtras(id: string) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { data, error } = await db.from("trade_suppliers").select("extras, status, company_name, wechat_openid, email").eq("id", id).maybeSingle();
  if (error) throw databaseError("read supplier", error);
  const row = (data ?? {}) as Record<string, unknown>;
  return { extras: extrasOf(row.extras), status: text(row.status), companyName: text(row.company_name), openId: text(row.wechat_openid), email: text(row.email) };
}

async function saveExtras(id: string, extras: Record<string, unknown>, patch: Record<string, unknown>) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const { error } = await db.from("trade_suppliers").update({ extras, updated_at: new Date().toISOString(), ...patch }).eq("id", id);
  if (error) throw databaseError("update supplier", error);
}

async function upsertCapability(input: {
  supplierId: string;
  product: DraftProduct;
  status: "active" | "removed";
  source: "onboarding" | "catalogue_chat" | "approver";
  actor: string;
}) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  if (input.status === "removed") {
    const { error } = await db
      .from("trade_supplier_capabilities")
      .update({ status: "removed", source: input.source, updated_by: input.actor, updated_at: new Date().toISOString() })
      .eq("supplier_id", input.supplierId)
      .eq("product_id", input.product.productId);
    if (error) throw databaseError("remove supplier capability", error);
    return;
  }
  const { error } = await db.from("trade_supplier_capabilities").upsert(
    {
      supplier_id: input.supplierId,
      product_id: input.product.productId,
      product_category: input.product.category,
      capacity_quantity: input.product.capacity,
      capacity_unit: input.product.unit,
      capacity_period: input.product.period,
      min_order_quantity: input.product.minOrder,
      load_regions: input.product.regions,
      status: input.status,
      source: input.source,
      updated_by: input.actor,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "supplier_id,product_id" },
  );
  if (error) throw databaseError("save supplier capability", error);
}

async function syncLine(supplierId: string) {
  const db = dataClient();
  if (!db) return;
  const { data, error } = await db
    .from("trade_supplier_capabilities")
    .select("product_id, status")
    .eq("supplier_id", supplierId)
    .eq("status", "active");
  if (error) throw databaseError("list supplier capabilities", error);
  const catalogue = await loadCatalogue();
  const names = [...new Set((data ?? []).map((row) => {
    const name = catalogue.rows.find((item) => item.id === text((row as Record<string, unknown>).product_id))?.name || "";
    return name ? splitCatalogueName(name).product : "";
  }).filter(Boolean))];
  await setSupplierProducts(supplierId, names.join(", "));
}

function namesOf(products: DraftProduct[], catalogue: CatalogueProduct[]) {
  return products.map((item) => item.name || catalogue.find((product) => product.id === item.productId)?.name || "").filter(Boolean);
}

async function writeOnboarding(input: {
  openId: string;
  companyName: string;
  contactName: string;
  contactRole: string;
  email: string;
  products: DraftProduct[];
}) {
  const db = dataClient();
  if (!db) throw new Error(DATA_OFFLINE);
  const existing = await getTradeSupplierByWechatOpenid(input.openId);
  let supplierId = existing?.id || "";
  let created = false;
  if (!existing) {
    const { data: code, error: codeError } = await db.rpc("trade_next_code", { counter_key: "next_supplier_number", prefix: "S-", pad: 3 });
    if (codeError) throw databaseError("allocate supplier code", codeError);
    const { data, error } = await db
      .from("trade_suppliers")
      .insert({
        code: String(code),
        company_name: input.companyName,
        contact_name: input.contactName || null,
        email: input.email || null,
        wechat_openid: input.openId,
        status: "inactive",
        onboarding_status: "subscribed",
        products_supplied: namesOf(input.products, []).join(", ") || null,
        extras: {
          match_status: "pending_approval",
          contact_role: input.contactRole,
          onboarded_at: new Date().toISOString(),
        },
      })
      .select("id")
      .single();
    if (error) throw databaseError("create supplier", error);
    supplierId = text((data as Record<string, unknown>).id);
    created = true;
  }
  try {
    for (const product of input.products) {
      await upsertCapability({ supplierId, product, status: "active", source: "onboarding", actor: input.openId });
    }
    await syncLine(supplierId);
  } catch (error) {
    if (created) await db.from("trade_suppliers").delete().eq("id", supplierId);
    throw error;
  }
  if (existing) {
    const current = await supplierExtras(existing.id);
    const keep = current.extras.match_status === "active" || current.extras.match_status === "opted_out" || current.extras.match_status === "suspended";
    await saveExtras(existing.id, {
      ...current.extras,
      match_status: keep ? current.extras.match_status : "pending_approval",
      contact_role: input.contactRole || current.extras.contact_role || "",
    }, {
      company_name: input.companyName || current.companyName,
      contact_name: input.contactName || null,
      email: input.email || current.email || null,
    });
  }
  return supplierId;
}

async function writeInvitedOnboarding(input: {
  supplierId: string;
  openId: string;
  contactName: string;
  contactRole: string;
  email: string;
  products: DraftProduct[];
}) {
  const current = await supplierExtras(input.supplierId);
  await saveExtras(input.supplierId, {
    ...current.extras,
    contact_role: input.contactRole || current.extras.contact_role || "",
    invited_onboarded_at: new Date().toISOString(),
  }, {
    contact_name: input.contactName || null,
    email: input.email || current.email || null,
  });
  for (const product of input.products) {
    await upsertCapability({ supplierId: input.supplierId, product, status: "active", source: "onboarding", actor: input.openId });
  }
  await syncLine(input.supplierId);
}

export async function beginInvitedSupplierOnboarding(openId: string, now = new Date().toISOString()) {
  const id = openId.trim();
  if (!id) return { started: false as const, reply: "" };
  const supplier = await getTradeSupplierByWechatOpenid(id);
  if (!supplier) return { started: false as const, reply: "" };
  const [capabilities, conversation] = await Promise.all([loadCapabilities(), loadConversation(id)]);
  if (capabilities.missing || conversation.missing) return { started: false as const, reply: "" };
  const named = capabilities.rows.map((item) => ({ ...item, productName: item.productName || item.productId }));
  if (!needsInvitedOnboarding({ id: supplier.id, status: supplier.matchStatus }, named)) {
    return { started: false as const, reply: "" };
  }
  const current = conversation.state;
  if (current?.workflow === "onboarding" && current.invited && Date.parse(current.expiresAt) >= Date.parse(now)) {
    return { started: true as const, reply: invitedOnboardingPrompt(current), supplierId: supplier.id };
  }
  const begun = beginInvitedOnboarding({
    openId: id,
    now,
    companyName: supplier.companyName,
    contactName: supplier.contactName,
    email: supplier.email,
    linked: true,
  });
  await saveConversation(begun.state, supplier.id);
  await appendSupplierAudit({ action: "supplier.invited_started", entity: supplier.id, before: "", after: "contact", source: "onboarding", actor: supplier.id, openId: id });
  return { started: true as const, reply: begun.reply, supplierId: supplier.id };
}

async function writeCatalogue(supplierId: string, product: DraftProduct, status: "active" | "removed") {
  await upsertCapability({ supplierId, product, status, source: "catalogue_chat", actor: supplierId });
  if (status === "removed") {
    const catalogue = await loadCatalogue();
    const family = familyCatalogue(catalogue.rows).find((item) => item.id === product.productId || item.memberIds.includes(product.productId));
    for (const memberId of family?.memberIds ?? []) {
      if (memberId === product.productId) continue;
      await upsertCapability({ supplierId, product: { ...product, productId: memberId }, status: "removed", source: "catalogue_chat", actor: supplierId });
    }
  }
  await syncLine(supplierId);
}

async function writePause(supplierId: string, paused: boolean) {
  const current = await supplierExtras(supplierId);
  const wasApproved = Boolean(current.extras.approved_at) || current.extras.match_status === "active" || current.status === "active";
  if (!paused && !wasApproved) throw new Error("Quote requests stay off until Aquifert approves the registration.");
  await saveExtras(supplierId, {
    ...current.extras,
    match_status: paused ? "opted_out" : "active",
    approved_at: current.extras.approved_at || (wasApproved ? new Date().toISOString() : ""),
  }, {});
}

export async function applySupplierWechatTurn(input: { openId: string; messageId: string; text: string; now?: string; onlyEmailOnboarding?: boolean }) {
  const now = input.now ?? new Date().toISOString();
  const openId = input.openId.trim();
  const supplier = openId ? await getTradeSupplierByWechatOpenid(openId) : null;
  const [catalogue, capabilities, conversation] = await Promise.all([loadCatalogue(), loadCapabilities(), loadConversation(openId)]);
  const status: SupplierStatus = supplier?.matchStatus ?? "pending_approval";
  const view = supplier ? { id: supplier.id, status, approved: status === "active" || status === "opted_out", email: supplier.email || "", companyName: supplier.companyName || "", contactName: supplier.contactName || "" } : null;
  const families = familyCatalogue(catalogue.rows);
  if (catalogue.missing || capabilities.missing || conversation.missing) {
    const preview = supplierTurn({
      now,
      messageId: input.messageId,
      openId,
      text: input.text,
      supplier: view,
      state: null,
      catalogue: families,
      capabilities: [],
      onlyEmailOnboarding: input.onlyEmailOnboarding,
    });
    if (!preview.handled) return { handled: false as const, reply: "", duplicate: false, approval: null, handoff: false, supplierId: supplier?.id || "" };
    return { handled: true as const, reply: "That could not be saved. Please try again shortly.", duplicate: false, approval: null, handoff: false, supplierId: supplier?.id || "" };
  }
  const named = mapCapabilitiesToFamily(catalogue.rows, capabilities.rows).map((item) => ({
    ...item,
    productName: families.find((product) => product.id === item.productId)?.name || splitCatalogueName(item.productName || "").product || item.productId,
  }));
  const turn = supplierTurn({
    now,
    messageId: input.messageId,
    openId,
    text: input.text,
    supplier: view,
    state: conversation.state,
    catalogue: families,
    capabilities: named,
    onlyEmailOnboarding: input.onlyEmailOnboarding,
  });
  if (!turn.handled || turn.duplicate) {
    return { handled: turn.handled, reply: turn.reply, duplicate: turn.duplicate, approval: null, handoff: false, supplierId: supplier?.id || "" };
  }
  let supplierId = supplier?.id || "";
  let approval: { companyName: string; contact: string; products: string } | null = null;
  if (turn.write) {
    try {
      if (turn.write.kind === "onboarding") {
        supplierId = await writeOnboarding({ openId, companyName: turn.write.companyName, contactName: turn.write.contactName, contactRole: turn.write.contactRole, email: turn.write.email, products: turn.write.products });
        approval = { companyName: turn.write.companyName, contact: [turn.write.contactName, turn.write.contactRole].filter(Boolean).join(", "), products: namesOf(turn.write.products, catalogue.rows).join(", ") };
      } else if (turn.write.kind === "invited") {
        if (!supplierId) throw new Error("No supplier for this invited onboarding.");
        await writeInvitedOnboarding({ supplierId, openId, contactName: turn.write.contactName, contactRole: turn.write.contactRole, email: turn.write.email, products: turn.write.products });
      } else if (turn.write.kind === "email") {
        if (!supplierId) throw new Error("No supplier for this email.");
        const current = await supplierExtras(supplierId);
        await saveExtras(supplierId, current.extras, { email: turn.write.email });
      } else if (turn.write.kind === "catalogue") {
        if (!supplierId) throw new Error("No supplier for this catalogue change.");
        const change = turn.write.change;
        const product = turn.write.product ?? {
          productId: change.productId,
          name: change.name,
          category: catalogue.rows.find((item) => item.id === change.productId)?.category || "",
          capacity: change.capacity,
          unit: "",
          period: "",
          minOrder: null,
          regions: [],
          done: true,
        };
        await writeCatalogue(supplierId, product, change.intent === "remove_product" ? "removed" : "active");
      } else if (turn.write.kind === "pause") {
        if (!supplierId) throw new Error("No supplier for this pause.");
        await writePause(supplierId, turn.write.paused);
      }
    } catch (error) {
      console.error("[supplier-wechat] write", error);
      return { handled: true as const, reply: "That could not be saved. Please try again shortly.", duplicate: false, approval: null, handoff: false, supplierId };
    }
  }
  if (turn.state) await saveConversation(turn.state, supplierId || null);
  for (const audit of turn.audits) {
    await appendSupplierAudit({ ...audit, actor: supplierId || openId, openId });
  }
  return {
    handled: true as const,
    reply: turn.reply,
    duplicate: false,
    approval,
    handoff: turn.audits.some((audit) => audit.action === "catalogue.unclear"),
    supplierId,
  };
}

export async function approveSupplierMatch(id: string, actor: string) {
  const current = await supplierExtras(id);
  if (current.extras.match_status !== "pending_approval") return { ok: false as const, error: "This supplier is not waiting for approval." };
  const now = new Date().toISOString();
  await saveExtras(id, { ...current.extras, match_status: "active", approved_at: now, approved_by: actor }, { status: "active" });
  await appendSupplierAudit({ action: "supplier.approved", entity: id, before: "pending_approval", after: "active", source: "approver", actor });
  const sent = current.openId ? await sendWechatText(current.openId, "Aquifert approved your registration. You will now receive quote requests for the products you listed.") : { ok: false as const, error: "No WeChat ID" };
  return { ok: true as const, notified: sent.ok, companyName: current.companyName };
}

export async function rejectSupplierMatch(id: string, actor: string, reason: string) {
  const why = reason.trim();
  if (!why) return { ok: false as const, error: "A reason is required." };
  const current = await supplierExtras(id);
  if (current.extras.match_status !== "pending_approval") return { ok: false as const, error: "This supplier is not waiting for approval." };
  await saveExtras(id, { ...current.extras, match_status: "pending_approval", rejected_reason: why, rejected_by: actor, rejected_at: new Date().toISOString() }, { status: "inactive" });
  await appendSupplierAudit({ action: "supplier.rejected", entity: id, before: "pending_approval", after: why, source: "approver", actor });
  const sent = current.openId ? await sendWechatText(current.openId, `Aquifert has not approved the registration yet. ${why} You will not receive quote requests.`) : { ok: false as const, error: "No WeChat ID" };
  return { ok: true as const, notified: sent.ok, companyName: current.companyName };
}
