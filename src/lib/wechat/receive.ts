import "server-only";

import { parseWechatFollow } from "@/lib/trade/invite-rules";
import { applySupplierWechatTurn, beginInvitedSupplierOnboarding } from "@/lib/trade/supplier-wechat-store";
import { onboardingKeyword } from "@/lib/trade/supplier-wechat";
import { getTradeSupplierByWechatOpenid, linkSupplierWechatFollow, logTradeMessage } from "@/lib/trade/store";
import { runKnownSupplierTurn, runUnknownSupplierTurn, threadFor } from "@/lib/wechat/agent-runner";
import { parseWechatXml, wechatFollowEvent, wechatTextEvent, type WechatXmlEvent } from "@/lib/wechat/inbound";
import { sendWechatText } from "@/lib/wechat/send";

const LINKED =
  "You are now linked to Aquifert Ltd. Message us when you have a quote to share.\n\n您已绑定 Aquifert Ltd。如有报价，请直接在此发送。";

function joinedAt(seconds: string) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n <= 0) return new Date().toISOString();
  return new Date(n * 1000).toISOString();
}

async function outbound(openid: string, millId: string | null | undefined, body: string, payload: Record<string, unknown>) {
  const sent = await sendWechatText(openid, body);
  await logTradeMessage({
    direction: "out",
    channel: "wechat",
    supplierId: millId || undefined,
    toAddress: openid,
    body,
    payload: { ...payload, error: sent.ok ? undefined : sent.error },
  });
}

async function handleFollow(event: WechatXmlEvent) {
  const parsed = parseWechatFollow({ openid: event.openid, eventKey: event.eventKey });
  if (!parsed.linked) {
    await logTradeMessage({
      direction: "in",
      channel: "wechat",
      fromAddress: event.openid,
      body: `WeChat ${event.event} with no invite email`,
      payload: { event: event.event, eventKey: event.eventKey },
    });
    return { kind: "follow" as const, linked: false };
  }
  const result = await linkSupplierWechatFollow({
    openid: parsed.openid,
    email: parsed.email,
    joinedAt: joinedAt(event.createTime),
  });
  if (result.ok) {
    const begun = await beginInvitedSupplierOnboarding(parsed.openid).catch(() => ({ started: false as const, reply: "" }));
    if (begun.started && begun.reply) {
      await outbound(parsed.openid, result.supplier.id, begun.reply, { agent: "supplier-wechat", kind: "invited_onboarding" });
    } else if (event.event === "subscribe") {
      await sendWechatText(parsed.openid, LINKED).catch(() => null);
    }
  }
  return { kind: "follow" as const, linked: result.ok, unmatched: "unmatched" in result ? result.unmatched : false };
}

async function handleText(event: WechatXmlEvent) {
  const supplier = await getTradeSupplierByWechatOpenid(event.openid);
  await logTradeMessage({
    direction: "in",
    channel: "wechat",
    supplierId: supplier?.id,
    fromAddress: event.openid,
    body: event.content,
    payload: { msgType: "text" },
  });
  if (supplier) {
    const { listDeskDeals } = await import("@/lib/desk-hitl/store");
    const { attachSupplierWechatReplies } = await import("@/lib/desk-hitl/supplier-thread");
    const deals = await listDeskDeals().catch(() => []);
    for (const deal of deals) {
      if (deal.status === "closed") continue;
      const hit = deal.offers.some((offer) => offer.wechatOpenId === event.openid || offer.supplierName === supplier.companyName);
      if (hit) await attachSupplierWechatReplies(deal).catch(() => undefined);
    }
  }
  const messageId = event.msgId || `${event.openid}:${event.createTime}:${event.content}`;
  try {
    const turn = await applySupplierWechatTurn({ openId: event.openid, messageId, text: event.content });
    if (turn.handled) {
      if (turn.reply) await outbound(event.openid, turn.supplierId || supplier?.id, turn.reply, { agent: "supplier-wechat", duplicate: turn.duplicate });
      if (turn.approval) {
        await import("@/lib/trade/admin-alerts")
          .then(({ notifySupplierApprovalRequest }) => notifySupplierApprovalRequest({ company: turn.approval?.companyName || "", contact: turn.approval?.contact || "", products: turn.approval?.products || "", openId: event.openid }))
          .catch(() => undefined);
      }
      if (turn.handoff) {
        await import("@/lib/trade/admin-alerts")
          .then(({ notifySupplierCatalogueHandoff }) => notifySupplierCatalogueHandoff({ supplierId: turn.supplierId, openId: event.openid }))
          .catch(() => undefined);
      }
      return { kind: "text" as const, millId: turn.supplierId || supplier?.id };
    }
  } catch (error) {
    console.error("[supplier-wechat]", error);
    if (onboardingKeyword(event.content) || supplier) {
      await outbound(event.openid, supplier?.id, "That could not be saved. Please try again shortly.", { agent: "supplier-wechat" });
      return { kind: "text" as const, millId: supplier?.id };
    }
  }
  const messages = await threadFor(event.openid, supplier?.id);
  if (supplier) {
    const turn = await runKnownSupplierTurn({ supplier, text: event.content, messages });
    await outbound(event.openid, supplier.id, turn.reply, { stage: turn.nextStage, agent: turn.agent, usedGemini: turn.usedGemini });
    return { kind: "text" as const, millId: supplier.id };
  }
  const turn = await runUnknownSupplierTurn({ openid: event.openid, text: event.content, messages });
  await outbound(event.openid, turn.millId, turn.reply, { agent: turn.agent, usedGemini: turn.usedGemini });
  return { kind: "text" as const, millId: turn.millId };
}

/** When n8n still answers WeChat, self-register, invited product questions, and a missing supplier email are handled here. */
export async function handleSupplierEmailOnboarding(xml: string) {
  const event = parseWechatXml(xml);
  if (!wechatTextEvent(event)) return { handled: false as const };
  const supplier = await getTradeSupplierByWechatOpenid(event.openid);
  const messageId = event.msgId || `${event.openid}:${event.createTime}:${event.content}`;
  const turn = await applySupplierWechatTurn({ openId: event.openid, messageId, text: event.content, onlyEmailOnboarding: true });
  if (!turn.handled) return { handled: false as const };
  if (turn.reply) await outbound(event.openid, turn.supplierId || supplier?.id, turn.reply, { agent: "supplier-wechat", duplicate: turn.duplicate });
  if (turn.approval) {
    await import("@/lib/trade/admin-alerts")
      .then(({ notifySupplierApprovalRequest }) => notifySupplierApprovalRequest({ company: turn.approval?.companyName || "", contact: turn.approval?.contact || "", products: turn.approval?.products || "", openId: event.openid }))
      .catch(() => undefined);
  }
  return { handled: true as const };
}

export async function handleWechatXml(xml: string) {
  const event = parseWechatXml(xml);
  if (wechatFollowEvent(event)) return handleFollow(event);
  if (wechatTextEvent(event)) return handleText(event);
  return { kind: "ignored" as const, msgType: event.msgType, event: event.event };
}
