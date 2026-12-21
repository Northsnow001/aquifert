import "server-only";

import { getRecord, putRecords } from "@/lib/data/records";
import { DESK_DEALS } from "@/lib/data/tables";
import type { DeskDeal, DeskOffer, SupplierMessage } from "@/lib/desk-hitl/types";
import { listTradeThread } from "@/lib/trade/store";

function rfqNumber(value: string) {
  return value.match(/(\d+)\s*$/)?.[1] ?? "";
}

function namesAnotherRfq(body: string, requestId: string) {
  const mine = rfqNumber(requestId);
  const found = [...body.matchAll(/rfq\s*#?\s*(\d+)/gi)].map((match) => match[1]);
  return found.some((number) => number !== mine);
}

async function openIdFor(offer: DeskOffer) {
  if (offer.wechatOpenId?.trim()) return offer.wechatOpenId.trim();
  const email = offer.supplierEmail?.trim().toLowerCase() || "";
  if (!email.includes("@")) return "";
  const { dataClient } = await import("@/lib/data/db");
  const db = dataClient();
  if (!db) return "";
  const { data } = await db.from("trade_suppliers").select("wechat_openid").ilike("email", email).limit(1).maybeSingle();
  return typeof data?.wechat_openid === "string" ? data.wechat_openid.trim() : "";
}

function repliesFor(offer: DeskOffer, deal: DeskDeal, thread: { direction: string; body: string; createdAt: string }[]) {
  const since = Date.parse(offer.receivedAt || "") || 0;
  const seen = new Set((offer.messages ?? []).map((message) => message.text.trim()));
  const additions: SupplierMessage[] = [];
  for (const row of thread) {
    if (row.direction !== "in") continue;
    const body = row.body.trim();
    if (!body || seen.has(body)) continue;
    const at = Date.parse(row.createdAt);
    if (since && Number.isFinite(at) && at < since - 7 * 24 * 60 * 60 * 1000) continue;
    if (namesAnotherRfq(body, deal.requestId)) continue;
    seen.add(body);
    additions.push({
      id: `wx-${row.createdAt}-${additions.length}`,
      at: row.createdAt || new Date().toISOString(),
      from: "supplier",
      channel: "wechat",
      text: body,
    });
  }
  return additions;
}

/** Copies WeChat replies already received onto the supplier thread for this trade. */
export async function attachSupplierWechatReplies(deal: DeskDeal): Promise<DeskDeal> {
  const current = (await getRecord(DESK_DEALS, deal.id)) ?? deal;
  let changed = false;
  const offers: DeskOffer[] = [];
  for (const offer of current.offers ?? []) {
    const openid = await openIdFor(offer).catch(() => "");
    if (!openid) {
      offers.push(offer);
      continue;
    }
    const thread = await listTradeThread({ channel: "wechat", address: openid }).catch(() => []);
    const additions = repliesFor(offer, current, thread);
    if (!additions.length && offer.wechatOpenId === openid) {
      offers.push(offer);
      continue;
    }
    changed = true;
    const messages = [...(offer.messages ?? []), ...additions].sort((a, b) => a.at.localeCompare(b.at));
    offers.push({ ...offer, wechatOpenId: openid, messages });
  }
  if (!changed) return current;
  const latest = (await getRecord(DESK_DEALS, current.id)) ?? current;
  const merged = latest.offers.map((offer) => {
    const attached = offers.find((item) => item.id === offer.id);
    if (!attached) return offer;
    const seen = new Set((offer.messages ?? []).map((message) => message.text.trim()));
    const extra = (attached.messages ?? []).filter((message) => message.text.trim() && !seen.has(message.text.trim()));
    if (!extra.length && offer.wechatOpenId === attached.wechatOpenId) return offer;
    return {
      ...offer,
      wechatOpenId: attached.wechatOpenId || offer.wechatOpenId,
      messages: [...(offer.messages ?? []), ...extra].sort((a, b) => a.at.localeCompare(b.at)),
    };
  });
  const next = { ...latest, offers: merged, updatedAt: new Date().toISOString() };
  await putRecords(DESK_DEALS, [next]);
  return (await getRecord(DESK_DEALS, current.id)) ?? next;
}
