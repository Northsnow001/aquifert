import "server-only";

import { putLibraryFile } from "@/lib/data/files";
import { fileSupplierRfqReply } from "@/lib/trade/file-supplier-reply";
import { findRfqIdByCode, getTradeBuyerByWhatsApp, getTradeSupplierByWhatsApp, logTradeMessage } from "@/lib/trade/store";
import { looksLikeSupplierRfqReply } from "@/lib/trade/supplier-reply";
import { toE164 } from "@/lib/whatsapp/parse";
import { sendWhatsAppText } from "@/lib/whatsapp/send";
import { confirmSupplierWhatsApp } from "@/lib/whatsapp/supplier-onboard-store";

const MEDIA_MAX = 10 * 1024 * 1024;

async function storeMedia(url: string, type: string, sid: string) {
  if (!url) return null;
  const account = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!account || !token) return null;
  const auth = Buffer.from(`${account}:${token}`).toString("base64");
  const response = await fetch(url, { headers: { Authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) return null;
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MEDIA_MAX) return null;
  const id = `wa-${sid || Date.now().toString(36)}`;
  const ext = type.includes("pdf") ? "pdf" : type.includes("png") ? "png" : type.includes("jpeg") || type.includes("jpg") ? "jpg" : "bin";
  await putLibraryFile(id, `whatsapp.${ext}`, bytes, type || "application/octet-stream");
  return { id, name: `whatsapp.${ext}`, type, size: bytes.length };
}

/** A supplier WhatsApp quote is filed before the buyer desk or n8n sees the message. */
export async function receiveSupplierWhatsAppQuote(input: {
  from: string;
  body: string;
  deliver: boolean;
  mediaUrl?: string;
  mediaType?: string;
  messageSid?: string;
}) {
  const phone = toE164(input.from);
  const text = input.body.trim();
  if (!phone || (!text && !input.mediaUrl)) return { handled: false as const, reply: "" };
  const buyer = await getTradeBuyerByWhatsApp(phone).catch(() => null);
  if (buyer) return { handled: false as const, reply: "" };
  const supplier = await getTradeSupplierByWhatsApp(phone).catch(() => null);
  if (!supplier) return { handled: false as const, reply: "" };

  const onboard = await confirmSupplierWhatsApp(phone, text).catch(() => ({ handled: false as const, reply: "" }));
  if (onboard.handled) {
    if (input.deliver && onboard.reply) await sendWhatsAppText(phone, onboard.reply).catch(() => undefined);
    return onboard;
  }

  const media = input.mediaUrl ? await storeMedia(input.mediaUrl, input.mediaType || "", input.messageSid || "").catch(() => null) : null;
  if (text && looksLikeSupplierRfqReply(text, supplier.lastRfqCode || "")) {
    const filed = await fileSupplierRfqReply({ supplier, text, channel: "whatsapp", fromAddress: phone });
    if (filed.handled) {
      if (input.deliver && filed.reply) await sendWhatsAppText(phone, filed.reply).catch(() => undefined);
      return filed;
    }
  }

  const rfqId = supplier.lastRfqCode ? await findRfqIdByCode(supplier.lastRfqCode).catch(() => null) : null;
  await logTradeMessage({
    direction: "in",
    channel: "whatsapp",
    supplierId: supplier.id,
    rfqId: rfqId || undefined,
    fromAddress: phone,
    body: text || (media ? `Attachment ${media.name}` : ""),
    payload: { event: "supplier_whatsapp", sid: input.messageSid, media },
  });
  const reply = supplier.lastRfqCode
    ? `Received. Please include ${supplier.lastRfqCode} with your price in USD/MT, or NO OFFER.`
    : "Received. Please include the RFQ number with your price in USD/MT, or NO OFFER.";
  if (input.deliver) await sendWhatsAppText(phone, reply).catch(() => undefined);
  return { handled: true as const, reply };
}
