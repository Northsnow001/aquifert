import "server-only";

import { getTradeBuyerByWhatsApp, listBuyerOpenRfqs, readBuyerExtras, writeBuyerExtras } from "@/lib/trade/store";
import { parseEnquiryIntake, routeBuyerWhatsApp, type BuyerTradeRoute } from "@/lib/whatsapp/rfq-collect-logic";

const INTAKE_KEY = "whatsapp_intake";

export type SyncedBuyerTrade =
  | { kind: "none" }
  | (BuyerTradeRoute & { buyerId: string });

/** Bind this WhatsApp line to one trade, and remember a new order apart from the desk. */
export async function syncBuyerEnquiry(phone: string, text: string): Promise<SyncedBuyerTrade> {
  const buyer = phone ? await getTradeBuyerByWhatsApp(phone).catch(() => null) : null;
  if (!buyer) return { kind: "none" };
  const [trades, extras] = await Promise.all([
    listBuyerOpenRfqs(buyer.id).catch(() => []),
    readBuyerExtras(buyer.id).catch(() => ({}) as Record<string, unknown>),
  ]);
  const intake = parseEnquiryIntake(extras[INTAKE_KEY]);
  const decided = routeBuyerWhatsApp({ text, trades, intake });
  const nextExtras = { ...extras };
  if (decided.nextIntake) nextExtras[INTAKE_KEY] = decided.nextIntake;
  else delete nextExtras[INTAKE_KEY];
  await writeBuyerExtras(buyer.id, nextExtras).catch(() => null);
  return { ...decided.route, buyerId: buyer.id };
}
