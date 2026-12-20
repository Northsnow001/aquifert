import "server-only";

import { fileSupplierRfqReply } from "@/lib/trade/file-supplier-reply";
import { getTradeBuyerByWhatsApp, getTradeSupplierByWhatsApp } from "@/lib/trade/store";
import { looksLikeSupplierRfqReply } from "@/lib/trade/supplier-reply";
import { toE164 } from "@/lib/whatsapp/parse";
import { sendWhatsAppText } from "@/lib/whatsapp/send";

/** A supplier WhatsApp quote is filed before the buyer desk or n8n sees the message. */
export async function receiveSupplierWhatsAppQuote(input: { from: string; body: string; deliver: boolean }) {
  const phone = toE164(input.from);
  const text = input.body.trim();
  if (!phone || !text) return { handled: false as const, reply: "" };
  const buyer = await getTradeBuyerByWhatsApp(phone).catch(() => null);
  if (buyer) return { handled: false as const, reply: "" };
  const supplier = await getTradeSupplierByWhatsApp(phone).catch(() => null);
  if (!supplier || !looksLikeSupplierRfqReply(text, supplier.lastRfqCode || "")) {
    return { handled: false as const, reply: "" };
  }
  const filed = await fileSupplierRfqReply({ supplier, text, channel: "whatsapp", fromAddress: phone });
  if (!filed.handled) return filed;
  if (input.deliver && filed.reply) await sendWhatsAppText(phone, filed.reply).catch(() => undefined);
  return filed;
}
