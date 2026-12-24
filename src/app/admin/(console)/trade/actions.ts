"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { inviteBuyerById, inviteBuyersWaiting, inviteSupplierById, inviteSuppliersWaiting } from "@/lib/trade/invite";
import { deleteBookRow, deleteBookRows, saveBookRow } from "@/lib/trade/book-store";
import { deleteCatalogueProduct, renameCatalogueProduct, saveCatalogueProduct } from "@/lib/trade/product-catalogue-store";
import {
  deleteTradeBuyers,
  deleteTradeSuppliers,
  findRfqIdByCode,
  getTradeRfqDesk,
  getTradeSupplier,
  insertTradeBuyer,
  insertTradeSupplier,
  getLatestBuyerRfq,
  getTradeBuyer,
  listRecentBuyerWhatsApp,
  listTradeRfqs,
  listTradeThread,
  listWechatThread,
  logTradeMessage,
  updateTradeBuyer,
  updateTradeSupplier,
} from "@/lib/trade/store";
import { generateDevSupplierQuotes } from "@/lib/trade/dev-quotes";
import { tradeDevToolsEnabled } from "@/lib/trade/trade-dev";
import { dealsForBuyer, mergeBuyerAudit } from "@/lib/desk-hitl/audit";
import { listDeskDeals, recordDealSend, renameRepositoryFile, sendDeskReply } from "@/lib/desk-hitl/store";
import { readLibraryFile } from "@/lib/data/files";
import { dataClient } from "@/lib/data/db";
import { buyerDocuments, supplierDocuments, type LibraryEntry } from "@/lib/trade/document-history";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { sendEmail } from "@/lib/mailer";
import { deskOwnsBuyerChat } from "@/lib/whatsapp/rfq-collect-logic";
import { sendWhatsAppText } from "@/lib/whatsapp/send";
import { fanOutBuyerRfq } from "@/lib/wechat/fanout";
import { approveSupplierMatch, rejectSupplierMatch } from "@/lib/trade/supplier-wechat-store";
import type { TradeBuyerDraft, TradeSupplierDraft } from "@/lib/trade/types";
import { resetTradeAgent, saveTradeAgent } from "@/lib/wechat/agent-store";

async function requireAdmin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user;
}

function refresh() {
  revalidatePath("/admin/trade", "layout");
}

function parseDraft(input: TradeSupplierDraft) {
  const companyName = input.companyName?.trim() ?? "";
  const email = input.email?.trim() ?? "";
  if (!companyName) return { ok: false as const, error: "Company name is required." };
  if (!email || !email.includes("@")) return { ok: false as const, error: "A valid email is required so we can send the WeChat invite." };
  return { ok: true as const, draft: { ...input, companyName, email } };
}

export async function createSupplierAction(input: TradeSupplierDraft) {
  await requireAdmin();
  const parsed = parseDraft(input);
  if (!parsed.ok) return parsed;
  try {
    const row = await insertTradeSupplier(parsed.draft);
    let invited = false;
    let inviteError: string | undefined;
    if (input.inviteNow && !row.wechatOpenid) {
      const result = await inviteSupplierById(row.id);
      invited = result.ok;
      inviteError = result.ok ? undefined : result.error;
    }
    refresh();
    return { ok: true as const, id: row.id, invited, inviteError };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the supplier." };
  }
}

export async function updateSupplierAction(id: string, input: TradeSupplierDraft) {
  await requireAdmin();
  const parsed = parseDraft(input);
  if (!parsed.ok) return parsed;
  try {
    await updateTradeSupplier(id, parsed.draft);
    refresh();
    return { ok: true as const, id };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not update the supplier." };
  }
}

export async function inviteSupplierAction(id: string) {
  await requireAdmin();
  try {
    const result = await inviteSupplierById(id);
    refresh();
    return result;
  } catch (error) {
    return {
      supplierId: id,
      email: "",
      ok: false,
      reusedToken: false,
      error: error instanceof Error ? error.message : "Invite failed.",
    };
  }
}

export async function latestBuyerWhatsAppAction() {
  await requireAdmin();
  try {
    return { ok: true as const, lines: await listRecentBuyerWhatsApp() };
  } catch {
    return { ok: false as const, lines: [] as Awaited<ReturnType<typeof listRecentBuyerWhatsApp>> };
  }
}

export async function getBuyerThreadAction(input: { buyerId?: string; phone?: string; email?: string }) {
  await requireAdmin();
  try {
    const { restoreCollectedWhatsApp } = await import("@/lib/whatsapp/collected-thread");
    await restoreCollectedWhatsApp(input.phone || "").catch((error) => console.error("[whatsapp] restore", error));
    const messages = await listTradeThread({ channel: "whatsapp", buyerId: input.buyerId, address: input.phone });
    const deals = dealsForBuyer(await listDeskDeals(), input.phone || "", input.email || "");
    const latest = input.buyerId ? await getLatestBuyerRfq(input.buyerId).catch(() => null) : null;
    const status = latest ? String(latest.status || "") : "";
    const code = latest ? String(latest.code || "") : "";
    const match = code
      ? deals.find((deal) => deal.requestId.replace(/\s+/g, "").toLowerCase() === code.replace(/\s+/g, "").toLowerCase())
      : null;
    return {
      ok: true as const,
      lines: mergeBuyerAudit(messages, deals),
      documents: buyerDocuments(deals, { email: input.email || "", phone: input.phone || "" }),
      messages,
      chat: {
        open: deskOwnsBuyerChat(status),
        handedOff: status === "firm_interest" || status === "firm_offer_sent" || status === "pi_sent",
        dealId: match?.id ?? null,
        requestId: code,
        buyerPrice: match?.buyerPrice ?? null,
      },
    };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Could not load the conversation.",
      lines: [],
      documents: [],
      messages: [],
      chat: { open: false, handedOff: false, dealId: null, requestId: "", buyerPrice: null },
    };
  }
}

export async function sendBuyerWhatsAppAction(input: { buyerId: string; text: string }) {
  const user = await requireAdmin();
  const text = input.text.trim().slice(0, 1500);
  if (!text) return { ok: false as const, error: "Write a reply." };
  try {
    const buyer = await getTradeBuyer(input.buyerId);
    const phone = buyer?.whatsappE164?.trim() || "";
    if (!buyer || !phone) return { ok: false as const, error: "This buyer has no WhatsApp number yet." };
    const latest = await getLatestBuyerRfq(buyer.id).catch(() => null);
    const status = latest ? String(latest.status || "") : "";
    if (!deskOwnsBuyerChat(status)) {
      return {
        ok: false as const,
        error: status === "firm_interest" || status === "firm_offer_sent" || status === "pi_sent"
          ? "The firm offer agent has this thread."
          : "The chat opens once an RFQ is generated.",
      };
    }
    const code = latest ? String(latest.code || "") : "";
    const deals = dealsForBuyer(await listDeskDeals(), phone, buyer.email || "");
    const deal = deals.find(
      (row) =>
        row.status !== "closed" &&
        row.status !== "firm_interest" &&
        code &&
        row.requestId.replace(/\s+/g, "").toLowerCase() === code.replace(/\s+/g, "").toLowerCase(),
    );
    if (deal) {
      const sent = await sendDeskReply({ id: deal.id, text, actor: user.name || user.email });
      if ("error" in sent) return { ok: false as const, error: sent.error };
    } else {
      const sent = await sendWhatsAppText(phone, text);
      if (!sent.ok) return { ok: false as const, error: "WhatsApp did not accept the message." };
      await logTradeMessage({
        direction: "out",
        channel: "whatsapp",
        buyerId: buyer.id,
        toAddress: phone,
        body: text,
        payload: { source: "desk", requestId: code },
      });
    }
    refresh();
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not send the message." };
  }
}

function parseBuyerDraft(input: TradeBuyerDraft) {
  const companyName = input.companyName?.trim() ?? "";
  const email = input.email?.trim() ?? "";
  if (!companyName) return { ok: false as const, error: "Company name is required." };
  if (!email || !email.includes("@")) return { ok: false as const, error: "A valid email is required so we can send the WhatsApp invite." };
  return { ok: true as const, draft: { ...input, companyName, email } };
}

export async function createBuyerAction(input: TradeBuyerDraft) {
  await requireAdmin();
  const parsed = parseBuyerDraft(input);
  if (!parsed.ok) return parsed;
  try {
    const row = await insertTradeBuyer(parsed.draft);
    let invited = false;
    let inviteError: string | undefined;
    if (input.inviteNow) {
      const result = await inviteBuyerById(row.id);
      invited = result.ok;
      inviteError = result.ok ? undefined : result.error;
    }
    refresh();
    return { ok: true as const, id: row.id, invited, inviteError };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the buyer." };
  }
}

export async function updateBuyerAction(id: string, input: TradeBuyerDraft) {
  await requireAdmin();
  const parsed = parseBuyerDraft(input);
  if (!parsed.ok) return parsed;
  try {
    await updateTradeBuyer(id, parsed.draft);
    refresh();
    return { ok: true as const, id };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not update the buyer." };
  }
}

export async function inviteBuyerAction(id: string) {
  await requireAdmin();
  try {
    const result = await inviteBuyerById(id);
    refresh();
    return result;
  } catch (error) {
    return { buyerId: id, email: "", ok: false, error: error instanceof Error ? error.message : "Invite failed." };
  }
}

export async function inviteAllBuyersAction() {
  await requireAdmin();
  try {
    const batch = await inviteBuyersWaiting();
    refresh();
    return batch;
  } catch (error) {
    return { results: [], truncated: false, error: error instanceof Error ? error.message : "Invite failed." };
  }
}

async function supplierLibrary(id: string): Promise<LibraryEntry[]> {
  if (!id) return [];
  const db = dataClient();
  if (!db) return [];
  const { data } = await db.from("trade_suppliers").select("extras").eq("id", id).maybeSingle();
  const library = (data?.extras as { library?: unknown } | null)?.library;
  return Array.isArray(library) ? library.filter((item): item is LibraryEntry => Boolean(item) && typeof item === "object") : [];
}

export async function renameRepositoryDocumentAction(input: { fileId: string; name: string }) {
  await requireAdmin();
  const fileId = String(input.fileId ?? "").trim();
  const name = String(input.name ?? "").trim().slice(0, 120);
  if (!fileId || !name) return { ok: false as const, error: "Enter a display name." };
  try {
    await renameRepositoryFile(fileId, name);
    const db = dataClient();
    if (db) {
      const { listTradeSuppliers } = await import("@/lib/trade/store");
      const rows = await listTradeSuppliers();
      for (const row of rows) {
        if (!row.id) continue;
        const { data } = await db.from("trade_suppliers").select("extras").eq("id", row.id).maybeSingle();
        const extras = { ...((data?.extras as Record<string, unknown> | null) ?? {}) };
        const library = Array.isArray(extras.library) ? extras.library : [];
        let changed = false;
        const next = library.map((item) => {
          if (!item || typeof item !== "object" || (item as { fileId?: string }).fileId !== fileId) return item;
          changed = true;
          return { ...(item as Record<string, unknown>), displayName: name };
        });
        if (!changed) continue;
        await db.from("trade_suppliers").update({ extras: { ...extras, library: next } }).eq("id", row.id);
      }
    }
    refresh();
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not rename the document." };
  }
}

export async function getSupplierThreadAction(input: { supplierId?: string; openid?: string }) {
  await requireAdmin();
  try {
    const supplier = input.supplierId ? await getTradeSupplier(input.supplierId) : null;
    const [wechat, whatsapp, email] = await Promise.all([
      listWechatThread({ supplierId: input.supplierId, openid: input.openid || supplier?.wechatOpenid }),
      listTradeThread({ channel: "whatsapp", supplierId: input.supplierId, address: supplier?.whatsappE164 }),
      listTradeThread({ channel: "email", supplierId: input.supplierId, address: supplier?.email }),
    ]);
    const messages = [...wechat, ...whatsapp, ...email].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const documents = supplier
      ? supplierDocuments(await listDeskDeals(), supplier, await supplierLibrary(supplier.id))
      : [];
    return { ok: true as const, messages, documents };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not load the conversation.", messages: [], documents: [] };
  }
}

export async function sendSupplierThreadAction(input: { supplierId: string; channel: "email" | "whatsapp" | "wechat"; text: string }) {
  await requireAdmin();
  const text = input.text.trim().slice(0, 1500);
  if (!text) return { ok: false as const, error: "Write a message first." };
  try {
    const supplier = await getTradeSupplier(input.supplierId);
    if (!supplier) return { ok: false as const, error: "That supplier was not found." };
    const { supplierMessageBlock } = await import("@/lib/whatsapp/supplier-channel");
    const blocked = supplierMessageBlock({ text });
    if (blocked) return { ok: false as const, error: blocked };
    if (input.channel === "email") {
      const to = supplier.email.trim();
      if (!to.includes("@")) return { ok: false as const, error: "This supplier has no email on file." };
      const settings = await getDeskSettings();
      const mailed = await sendEmail(
        {
          kind: "supplier-message",
          to,
          subject: `Aquifert · ${supplier.companyName}`,
          text,
          html: `<p>${text.replace(/\n/g, "<br/>")}</p>`,
        },
        settings.delivery,
      );
      if (mailed.status !== "sent") return { ok: false as const, error: mailed.error || "The email was not sent." };
      await logTradeMessage({ direction: "out", channel: "email", supplierId: supplier.id, toAddress: to, body: text, payload: { source: "desk" } });
    } else if (input.channel === "whatsapp") {
      const { onboardingOf, supplierMessageBlock, whatsappRoutable } = await import("@/lib/whatsapp/supplier-channel");
      const blocked = supplierMessageBlock({ text });
      if (blocked) return { ok: false as const, error: blocked };
      const onboarding = onboardingOf(supplier.whatsappOnboarding, supplier.whatsappE164 || "");
      const gate = whatsappRoutable({ approved: supplier.matchStatus === "active", onboarding });
      if (!gate.ok) return { ok: false as const, error: gate.reason };
      const phone = onboarding.number || supplier.whatsappE164?.trim() || "";
      if (!phone) return { ok: false as const, error: "This supplier has no WhatsApp number on file." };
      const sent = await sendWhatsAppText(phone, text);
      if (!sent.ok) return { ok: false as const, error: sent.error || "WhatsApp did not accept the message. The composed message is still here." };
      await logTradeMessage({ direction: "out", channel: "whatsapp", supplierId: supplier.id, toAddress: phone, body: text, payload: { source: "desk", sid: sent.sid, status: sent.providerStatus } });
    } else {
      const openid = supplier.wechatOpenid?.trim() || "";
      if (!openid) return { ok: false as const, error: "This supplier has no WeChat id yet." };
      const { sendWechatText } = await import("@/lib/wechat/send");
      const sent = await sendWechatText(openid, text);
      if (!sent.ok) return { ok: false as const, error: sent.error || "WeChat did not accept the message." };
      await logTradeMessage({ direction: "out", channel: "wechat", supplierId: supplier.id, toAddress: openid, body: text, payload: { source: "desk" } });
    }
    refresh();
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not send the message." };
  }
}

export async function resendBuyerDocumentAction(input: { to: string; filename: string; storageId: string; storedName: string; contentType: string; dealId: string }) {
  const user = await requireAdmin();
  const to = input.to.trim();
  if (!to.includes("@")) return { ok: false as const, error: "This buyer has no email address." };
  const bytes = await readLibraryFile({ id: input.storageId, storedName: input.storedName });
  if (!bytes) return { ok: false as const, error: "That document is missing from storage." };
  const settings = await getDeskSettings();
  const mailed = await sendEmail(
    {
      kind: "buyer-quality-docs",
      to,
      subject: input.filename,
      text: `Please find ${input.filename} attached.`,
      html: `<p>Please find ${input.filename} attached.</p>`,
      attachments: [{ filename: input.filename, content: bytes, contentType: input.contentType || "application/octet-stream" }],
    },
    settings.delivery,
  );
  if (mailed.status !== "sent") return { ok: false as const, error: mailed.error || "The email was not sent." };
  await recordDealSend({ id: input.dealId, actor: user.name || user.email, channel: "email", to, subject: input.filename, body: `Resent ${input.filename}.` });
  return { ok: true as const };
}

export async function saveTradeAgentAction(input: { key: string; name: string; description: string; systemPrompt: string }) {
  await requireAdmin();
  if (!input.systemPrompt.trim()) return { ok: false as const, error: "The prompt cannot be empty." };
  try {
    await saveTradeAgent(input.key, input);
    refresh();
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the agent." };
  }
}

export async function resetTradeAgentAction(key: string) {
  await requireAdmin();
  try {
    const agent = await resetTradeAgent(key);
    refresh();
    return { ok: true as const, agent };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not restore the workflow prompt." };
  }
}

export async function saveBookRowAction(slug: string, id: string | null, input: Record<string, string>) {
  await requireAdmin();
  try {
    const row = await saveBookRow(slug, id, input);
    refresh();
    return { ok: true as const, id: row.id };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the row." };
  }
}

export async function deleteBookRowAction(slug: string, id: string) {
  await requireAdmin();
  try {
    await deleteBookRow(slug, id);
    refresh();
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not delete the row." };
  }
}

export async function saveCatalogueProductAction(input: { id: string | null; product: string; specification: string; notes: string }) {
  await requireAdmin();
  try {
    const row = await saveCatalogueProduct(input);
    refresh();
    return { ok: true as const, id: row.id };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the product." };
  }
}

export async function renameCatalogueProductAction(from: string, to: string) {
  await requireAdmin();
  try {
    await renameCatalogueProduct(from, to);
    refresh();
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not rename the product." };
  }
}

export async function deleteCatalogueProductAction(product: string) {
  await requireAdmin();
  try {
    const deleted = await deleteCatalogueProduct(product);
    refresh();
    return { ok: true as const, deleted };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not delete the product." };
  }
}

export async function deleteBookRowsAction(slug: string, ids: string[]) {
  await requireAdmin();
  try {
    const deleted = await deleteBookRows(slug, ids);
    refresh();
    return { ok: true as const, deleted };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not delete the rows." };
  }
}

export async function deleteBuyersAction(ids: string[]) {
  await requireAdmin();
  try {
    const deleted = await deleteTradeBuyers(ids);
    refresh();
    return { ok: true as const, deleted };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not delete the buyers." };
  }
}

export async function deleteSuppliersAction(ids: string[]) {
  await requireAdmin();
  try {
    const deleted = await deleteTradeSuppliers(ids);
    refresh();
    return { ok: true as const, deleted };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not delete the suppliers." };
  }
}

export async function getRfqDeskAction(id: string) {
  await requireAdmin();
  try {
    const desk = await getTradeRfqDesk(id);
    if (!desk) return { ok: false as const, error: "Buyer request not found." };
    return { ok: true as const, desk, devTools: tradeDevToolsEnabled() };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not load this trade." };
  }
}

export async function approveSupplierMatchAction(id: string) {
  const user = await requireAdmin();
  try {
    const result = await approveSupplierMatch(id, user.email);
    if (!result.ok) return result;
    refresh();
    return result;
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not approve this supplier." };
  }
}

export async function rejectSupplierMatchAction(id: string, reason: string) {
  const user = await requireAdmin();
  try {
    const result = await rejectSupplierMatch(id, user.email, reason);
    if (!result.ok) return result;
    refresh();
    return result;
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not reject this supplier." };
  }
}

export async function fanOutRfqAction(id: string, resendFailed = false, overrides?: Record<string, "whatsapp" | "email" | "wechat">) {
  await requireAdmin();
  try {
    const result = await fanOutBuyerRfq(id, { resendFailed, overrides });
    refresh();
    return { ok: true as const, ...result };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not send this request to suppliers." };
  }
}

export async function planRfqRoutesAction(id: string) {
  await requireAdmin();
  try {
    const { planRfqRoutes } = await import("@/lib/email-enquiries/supplier-channels");
    return { ok: true as const, routes: await planRfqRoutes(id) };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not plan supplier channels.", routes: [] };
  }
}

export async function saveSupplierWhatsAppAction(input: {
  id: string;
  number: string;
  preferredChannels: ("whatsapp" | "email" | "wechat")[];
  multiChannel: boolean;
  consent: boolean;
  consentSource: string;
}) {
  const user = await requireAdmin();
  const { saveWhatsAppDetails } = await import("@/lib/whatsapp/supplier-onboard-store");
  const result = await saveWhatsAppDetails({ ...input, actor: user.email });
  if ("error" in result && result.error) return { ok: false as const, error: result.error };
  refresh();
  return { ok: true as const };
}

export async function inviteSupplierWhatsAppAction(id: string) {
  const user = await requireAdmin();
  const { inviteSupplierWhatsApp } = await import("@/lib/whatsapp/supplier-onboard-store");
  const result = await inviteSupplierWhatsApp({ id, actor: user.email });
  if ("error" in result && result.error) return { ok: false as const, error: result.error };
  refresh();
  return { ok: true as const };
}

export async function recordSupplierWhatsAppConsentAction(id: string, source: string) {
  const user = await requireAdmin();
  const { recordWhatsAppConsent } = await import("@/lib/whatsapp/supplier-onboard-store");
  const result = await recordWhatsAppConsent({ id, actor: user.email, source });
  if ("error" in result && result.error) return { ok: false as const, error: result.error };
  refresh();
  return { ok: true as const };
}

export async function listDevQuoteRfqsAction() {
  await requireAdmin();
  if (!tradeDevToolsEnabled()) return { ok: true as const, enabled: false as const, rfqs: [] };
  try {
    const rows = await listTradeRfqs();
    return {
      ok: true as const,
      enabled: true as const,
      rfqs: rows.slice(0, 80).map((row) => ({
        id: row.id,
        code: row.code,
        productLabel: row.productLabel,
        specification: row.specification,
        readyQuoteCount: row.readyQuoteCount,
        status: row.status,
      })),
    };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not load buyer requests." };
  }
}

export async function generateDevQuotesAction(rfqRef: string, addCount: number) {
  await requireAdmin();
  if (!tradeDevToolsEnabled()) return { ok: false as const, error: "Dev quote tools are off. Unset TRADE_DEV_TOOLS or set it to 1." };
  const raw = rfqRef.trim();
  if (!raw) return { ok: false as const, error: "Pick a buyer request (for example RFQ#078) so the dummy quotes can be tied to it." };
  try {
    const rfqId = /^[0-9a-f-]{36}$/i.test(raw) ? raw : (await findRfqIdByCode(raw));
    if (!rfqId) return { ok: false as const, error: `No buyer request matches ${raw}.` };
    const result = await generateDevSupplierQuotes(rfqId, addCount);
    refresh();
    revalidatePath("/admin/trade/quotes");
    revalidatePath("/admin/desk");
    return { ok: true as const, ...result };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not generate supplier quotes." };
  }
}

export async function inviteAllWaitingAction() {
  await requireAdmin();
  try {
    const batch = await inviteSuppliersWaiting();
    refresh();
    return batch;
  } catch (error) {
    return {
      results: [],
      truncated: false,
      error: error instanceof Error ? error.message : "Invite failed.",
    };
  }
}
