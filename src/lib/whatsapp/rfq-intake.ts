import "server-only";

import { getTradeBuyerByWhatsApp, listBuyerOpenRfqs, readBuyerExtras, writeBuyerExtras } from "@/lib/trade/store";
import { parseEnquiryIntake, parseParkedEnquiries, routeBuyerWhatsApp, type BuyerTradeRoute } from "@/lib/whatsapp/rfq-collect-logic";

const INTAKE_KEY = "whatsapp_intake";
const PARKED_KEY = "whatsapp_parked";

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
  const parked = parseParkedEnquiries(extras[PARKED_KEY]);
  const decided = routeBuyerWhatsApp({ text, trades, intake, parked });
  const nextExtras = { ...extras };
  if (decided.nextIntake) nextExtras[INTAKE_KEY] = decided.nextIntake;
  else delete nextExtras[INTAKE_KEY];
  if (decided.nextParked) {
    if (decided.nextParked.length) nextExtras[PARKED_KEY] = decided.nextParked;
    else delete nextExtras[PARKED_KEY];
  }
  await writeBuyerExtras(buyer.id, nextExtras).catch(() => null);
  return { ...decided.route, buyerId: buyer.id };
}
