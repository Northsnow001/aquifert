import "server-only";

import { letterHtml } from "@/lib/email-enquiries/rfq-copy";
import { enquiryMailboxAddress } from "@/lib/email-enquiries/mailbox-settings";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { sendEmail } from "@/lib/mailer";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { matchSuppliers, resolveProduct, supplierNoticeText } from "@/lib/trade/supplier-wechat";
import { loadCapabilities, loadCatalogue } from "@/lib/trade/supplier-wechat-store";
import { familyCatalogue, familyIdFor, mapCapabilitiesToFamily } from "@/lib/trade/product-family";
import {
  getTradeBuyer,
  getTradeRfqDesk,
  getTradeRfqRecord,
  listTradeSuppliers,
  logTradeMessage,
  markSupplierLastRfq,
  patchTradeRfq,
  saveSupplierChatState,
  upsertRfqAsk,
} from "@/lib/trade/store";
import type { TradeSupplier } from "@/lib/trade/types";
import {
  channelAvailability,
  chooseChannels,
  onboardingOf,
  supplierMessageBlock,
  type SupplierChannel,
} from "@/lib/whatsapp/supplier-channel";
import { sendWhatsAppRfq } from "@/lib/whatsapp/send";
import { sendWechatTemplate, sendWechatText } from "@/lib/wechat/send";
import { rfqAskCopy } from "@/lib/wechat/fanout";

function extrasOf(row: Record<string, unknown> | null) {
  const extras = row?.extras;
  return extras && typeof extras === "object" && !Array.isArray(extras) ? { ...(extras as Record<string, unknown>) } : {};
}

function noticesOf(extras: Record<string, unknown>) {
  const raw = extras.channel_notices;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? { ...(raw as Record<string, Record<string, string>>) } : {};
}

function overridesOf(extras: Record<string, unknown>) {
  const raw = extras.channel_overrides;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? { ...(raw as Record<string, SupplierChannel>) } : {};
}

function supplierLetter(notice: string) {
  return `${notice}\n\nPlease reply to this email with the RFQ number, your price in USD/MT, Incoterms, quantity, packing, load port and validity — or NO OFFER.\n\nKind regards,\nAquifert`;
}

function onboardingFor(mill: TradeSupplier) {
  return onboardingOf(mill.whatsappOnboarding, mill.whatsappE164 || "");
}

export async function planRfqRoutes(rfqId: string) {
  const rfq = await getTradeRfqRecord(rfqId);
  if (!rfq) return [];
  const desk = await getTradeRfqDesk(rfqId);
  const mills = await listTradeSuppliers();
  const extras = extrasOf(rfq);
  const overrides = overridesOf(extras);
  let supplierIds = (desk?.asks ?? []).map((ask) => ask.supplierId);
  if (!supplierIds.length) {
    const [catalogue, capabilities] = await Promise.all([loadCatalogue(), loadCapabilities()]);
    const families = familyCatalogue(catalogue.rows);
    let productId = familyIdFor(catalogue.rows, String(rfq.product_id || ""), String(rfq.product_label || ""));
    if (!productId) {
      const found = resolveProduct(families, String(rfq.product_label || ""));
      if (found.kind === "one") productId = found.product.id;
    }
    const quantity = Number(String(rfq.quantity_mt ?? "").replace(/,/g, ""));
    const matched = matchSuppliers({
      rfqId,
      productId,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : null,
      region: String(rfq.origin_preference || ""),
      now: new Date().toISOString(),
      suppliers: mills.map((mill) => ({ id: mill.id, status: mill.matchStatus })),
      capabilities: mapCapabilitiesToFamily(catalogue.rows, capabilities.rows),
      already: [],
    });
    supplierIds = matched.matches.map((item) => item.supplierId);
  }
  return supplierIds.flatMap((supplierId) => {
    const mill = mills.find((item) => item.id === supplierId);
    if (!mill) return [];
    const onboarding = onboardingFor(mill);
    const availability = channelAvailability({
      approved: mill.matchStatus === "active",
      email: mill.email,
      wechatOpenid: mill.wechatOpenid,
      onboarding,
    });
    const decision = chooseChannels(availability, onboarding, overrides[mill.id] ?? null);
    return [{
      supplierId: mill.id,
      companyName: mill.companyName,
      channels: decision.channels,
      reason: decision.reason,
      unreachable: decision.unreachable,
      availability,
    }];
  });
}

async function buyerBlock(rfq: Record<string, unknown>, text: string) {
  const buyerId = String(rfq.buyer_id || "");
  const buyer = buyerId ? await getTradeBuyer(buyerId).catch(() => null) : null;
  return supplierMessageBlock({
    text,
    buyerCompany: buyer?.companyName,
    buyerContact: buyer?.contactName,
    buyerEmail: buyer?.email,
    buyerPhone: buyer?.whatsappE164 || "",
    buyerPrice: typeof rfq.buyer_unit_price === "number" ? rfq.buyer_unit_price : null,
  });
}

async function sendWechat(mill: TradeSupplier, rfq: Record<string, unknown>, notice: string) {
  const openid = mill.wechatOpenid?.trim() || "";
  if (!openid) return { ok: false, error: "No WeChat ID" };
  const copy = rfqAskCopy(rfq);
  const template = await sendWechatTemplate(openid, copy);
  if (template.ok) return { ok: true, error: "" };
  const text = await sendWechatText(openid, notice);
  return { ok: text.ok, error: [template.error, text.ok ? "" : text.error].filter(Boolean).join(" · ") };
}

/** Reaches each matched supplier once, on the preferred usable channel, with fallback. */
export async function notifyMatchedSuppliers(rfqId: string, input?: { resendFailed?: boolean; overrides?: Record<string, SupplierChannel> }) {
  const rfq = await getTradeRfqRecord(rfqId);
  if (!rfq) return { emailed: 0, whatsapped: 0, wechatted: 0, reached: 0, unreachable: 0 };
  const desk = await getTradeRfqDesk(rfqId);
  const asks = desk?.asks ?? [];
  if (!asks.length) return { emailed: 0, whatsapped: 0, wechatted: 0, reached: 0, unreachable: 0 };
  const extras = extrasOf(rfq);
  const notices = noticesOf(extras);
  const overrides = { ...overridesOf(extras), ...(input?.overrides ?? {}) };
  const mills = await listTradeSuppliers();
  const shown = displayRfqCode(String(rfq.code || ""));
  const specification = shownSpecification(String(rfq.product_label || ""), desk?.specification || String(rfq.specification || ""));
  const notice = supplierNoticeText({
    code: shown,
    product: String(rfq.product_label || ""),
    quantity: rfq.quantity_mt != null && String(rfq.quantity_mt) !== "" ? `${rfq.quantity_mt}MT` : "",
    destination: String(rfq.destination_port || rfq.destination_country || ""),
    timing: String(rfq.shipment_window || ""),
    deadline: String(rfq.validity_requested || ""),
    packing: String(rfq.packing || ""),
    incoterm: String(rfq.incoterm || ""),
    specification,
  });
  const rfqCopy = { ...rfq, specification };
  const blocked = await buyerBlock(rfq, notice);
  if (blocked) {
    await patchTradeRfq(rfqId, { extras: { ...extras, channel_block: blocked } });
    return { emailed: 0, whatsapped: 0, wechatted: 0, reached: 0, unreachable: asks.length, error: blocked };
  }
  const letter = supplierLetter(notice);
  const settings = await getDeskSettings();
  let emailed = 0;
  let whatsapped = 0;
  let wechatted = 0;
  let reached = 0;
  let unreachable = 0;
  for (const ask of asks) {
    if (input?.resendFailed && ask.status !== "failed" && ask.status !== "queued") continue;
    if (!input?.resendFailed && (ask.status === "sent" || ask.status === "quoted" || ask.status === "no_offer")) {
      reached += 1;
      continue;
    }
    const mill = mills.find((item) => item.id === ask.supplierId);
    if (!mill || mill.matchStatus !== "active") continue;
    const onboarding = onboardingFor(mill);
    const availability = channelAvailability({
      approved: true,
      email: mill.email,
      wechatOpenid: mill.wechatOpenid,
      onboarding,
    });
    const decision = chooseChannels(availability, onboarding, overrides[mill.id] ?? null);
    const prior = notices[mill.id] ?? {};
    const sentAlready = decision.channels.some((channel) => prior[channel] === "sent");
    if (sentAlready && !input?.resendFailed) {
      reached += 1;
      continue;
    }
    if (decision.unreachable) {
      unreachable += 1;
      notices[mill.id] = { ...prior, chosen: "", reason: decision.reason, unreachable: "yes" };
      await upsertRfqAsk({ rfqId, supplierId: mill.id, status: "failed", error: decision.reason, extras: { tradeId: shown, channel_notices: notices[mill.id] } }).catch(() => undefined);
      await logTradeMessage({
        direction: "out",
        channel: "other",
        supplierId: mill.id,
        rfqId,
        body: notice,
        payload: { event: "rfq_unreachable", reason: decision.reason },
      });
      continue;
    }
    let anyOk = false;
    const used: string[] = [];
    for (const channel of decision.channels) {
      if (prior[channel] === "sent" && !input?.resendFailed) {
        anyOk = true;
        used.push(channel);
        continue;
      }
      if (channel === "email") {
        const sent = await sendEmail(
          {
            kind: "supplier-rfq",
            to: mill.email.trim(),
            subject: `Aquifert enquiry ${shown}`,
            text: letter,
            html: letterHtml(letter),
            replyTo: enquiryMailboxAddress(),
          },
          settings.delivery,
        );
        const ok = sent.status === "sent";
        prior.email = ok ? "sent" : "failed";
        await logTradeMessage({
          direction: "out",
          channel: "email",
          supplierId: mill.id,
          rfqId,
          toAddress: mill.email.trim(),
          body: letter,
          payload: { event: "rfq_fanout", channel: "email", reason: decision.reason, error: ok ? undefined : sent.error },
        });
        if (ok) {
          emailed += 1;
          anyOk = true;
          used.push("email");
        }
      } else if (channel === "whatsapp") {
        const phone = onboarding.number || mill.whatsappE164 || "";
        const sent = await sendWhatsAppRfq(phone, notice).catch(() => ({ ok: false as const, error: "WhatsApp send failed", uncertain: true }));
        prior.whatsapp = sent.ok ? "sent" : "uncertain" in sent && sent.uncertain ? "uncertain" : "failed";
        await logTradeMessage({
          direction: "out",
          channel: "whatsapp",
          supplierId: mill.id,
          rfqId,
          toAddress: phone,
          body: notice,
          payload: { event: "rfq_fanout", channel: "whatsapp", reason: decision.reason, sid: sent.ok ? sent.sid : undefined, status: sent.ok ? sent.providerStatus : "failed", error: sent.ok ? undefined : sent.error },
        });
        if (sent.ok) {
          whatsapped += 1;
          anyOk = true;
          used.push("whatsapp");
        } else if ("uncertain" in sent && sent.uncertain) {
          decision.reason = sent.error || "WhatsApp delivery is uncertain. No fallback was sent.";
        } else if (!onboarding.multiChannel) {
          const fallback = chooseChannels(
            { ...availability, whatsapp: { ok: false, reason: sent.error || "WhatsApp failed." } },
            { ...onboarding, preferredChannels: onboarding.preferredChannels.filter((item) => item !== "whatsapp") },
          );
          if (!fallback.unreachable && fallback.channels[0] && fallback.channels[0] !== "whatsapp") {
            decision.channels.push(fallback.channels[0]);
            decision.reason = `WhatsApp failed (${sent.error}). Falling back to ${fallback.channels[0]}.`;
          }
        }
      } else {
        const sent = await sendWechat(mill, rfqCopy, notice);
        prior.wechat = sent.ok ? "sent" : "failed";
        await logTradeMessage({
          direction: "out",
          channel: "wechat",
          supplierId: mill.id,
          rfqId,
          toAddress: mill.wechatOpenid || "",
          body: notice,
          payload: { event: "rfq_fanout", channel: "wechat", reason: decision.reason, error: sent.ok ? undefined : sent.error },
        });
        if (sent.ok) {
          wechatted += 1;
          anyOk = true;
          used.push("wechat");
          await saveSupplierChatState(mill.id, {
            stage: "awaiting_previous_quote",
            quoteType: "previous",
            rfqId: String(rfq.code || ""),
            missingFields: [],
            followUpCount: 0,
            captured: {},
          }).catch(() => undefined);
        }
      }
    }
    notices[mill.id] = { ...prior, chosen: used.join(","), reason: decision.reason, unreachable: anyOk ? "" : "yes" };
    if (anyOk) {
      reached += 1;
      await upsertRfqAsk({
        rfqId,
        supplierId: mill.id,
        status: ask.status === "quoted" || ask.status === "no_offer" ? ask.status : "sent",
        extras: { tradeId: shown, channel_notices: notices[mill.id] },
      }).catch(() => undefined);
      await markSupplierLastRfq(mill.id, String(rfq.code || "")).catch(() => undefined);
    } else {
      unreachable += 1;
      await upsertRfqAsk({ rfqId, supplierId: mill.id, status: "failed", error: decision.reason, extras: { tradeId: shown, channel_notices: notices[mill.id] } }).catch(() => undefined);
    }
  }
  const next = { ...extras, channel_notices: notices, channel_overrides: overrides };
  if (reached > 0) {
    await patchTradeRfq(rfqId, {
      status: "rfq_sent",
      extras: { ...next, match_outcome: extras.match_outcome || "sent", fanout_at: extras.fanout_at || new Date().toISOString() },
    });
  } else {
    await patchTradeRfq(rfqId, { extras: next });
  }
  return { emailed, whatsapped, wechatted, reached, unreachable };
}
