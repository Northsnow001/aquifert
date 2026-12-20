import "server-only";

import { letterHtml } from "@/lib/email-enquiries/rfq-copy";
import { enquiryMailboxAddress } from "@/lib/email-enquiries/mailbox-settings";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { sendEmail } from "@/lib/mailer";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { supplierNoticeText } from "@/lib/trade/supplier-wechat";
import {
  getTradeRfqDesk,
  getTradeRfqRecord,
  listTradeSuppliers,
  logTradeMessage,
  markSupplierLastRfq,
  patchTradeRfq,
  upsertRfqAsk,
} from "@/lib/trade/store";
import { sendWhatsAppText } from "@/lib/whatsapp/send";

function extrasOf(row: Record<string, unknown> | null) {
  const extras = row?.extras;
  return extras && typeof extras === "object" && !Array.isArray(extras) ? { ...(extras as Record<string, unknown>) } : {};
}

function noticesOf(extras: Record<string, unknown>) {
  const raw = extras.channel_notices;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? { ...(raw as Record<string, Record<string, string>>) } : {};
}

function supplierLetter(notice: string) {
  return `${notice}\n\nPlease reply to this email with the RFQ number, your price in USD/MT, Incoterms, quantity, packing, load port and validity — or NO OFFER.\n\nKind regards,\nAquifert`;
}

/** Asks the matched suppliers on email and WhatsApp. WeChat is sent by the existing fan-out. Buyer identity is not included. */
export async function notifyMatchedSuppliers(rfqId: string) {
  const rfq = await getTradeRfqRecord(rfqId);
  if (!rfq) return { emailed: 0, whatsapped: 0, reached: 0 };
  const desk = await getTradeRfqDesk(rfqId);
  const asks = desk?.asks ?? [];
  if (!asks.length) return { emailed: 0, whatsapped: 0, reached: 0 };
  const extras = extrasOf(rfq);
  const notices = noticesOf(extras);
  const mills = await listTradeSuppliers();
  const shown = displayRfqCode(String(rfq.code || ""));
  const notice = supplierNoticeText({
    code: shown,
    product: String(rfq.product_label || ""),
    quantity: rfq.quantity_mt != null && String(rfq.quantity_mt) !== "" ? `${rfq.quantity_mt}MT` : "",
    destination: String(rfq.destination_port || rfq.destination_country || ""),
    timing: String(rfq.shipment_window || ""),
    deadline: String(rfq.validity_requested || ""),
  });
  const letter = supplierLetter(notice);
  const settings = await getDeskSettings();
  let emailed = 0;
  let whatsapped = 0;
  let reached = 0;
  for (const ask of asks) {
    const mill = mills.find((item) => item.id === ask.supplierId);
    if (!mill) continue;
    const prior = notices[mill.id] ?? {};
    let emailOk = prior.email === "sent";
    let whatsappOk = prior.whatsapp === "sent";
    const email = mill.email.trim();
    if (email.includes("@") && !emailOk) {
      const sent = await sendEmail(
        {
          kind: "supplier-rfq",
          to: email,
          subject: `Aquifert enquiry ${shown}`,
          text: letter,
          html: letterHtml(letter),
          replyTo: enquiryMailboxAddress(),
        },
        settings.delivery,
      );
      emailOk = sent.status === "sent";
      await logTradeMessage({
        direction: "out",
        channel: "email",
        supplierId: mill.id,
        rfqId,
        toAddress: email,
        body: letter,
        payload: { event: "rfq_fanout", channel: "email", error: emailOk ? undefined : sent.error },
      });
      if (emailOk) emailed += 1;
    }
    const phone = mill.whatsappE164?.trim() || "";
    if (phone && !whatsappOk) {
      const sent = await sendWhatsAppText(phone, notice).catch(() => ({ ok: false as const, error: "WhatsApp send failed" }));
      whatsappOk = sent.ok;
      await logTradeMessage({
        direction: "out",
        channel: "whatsapp",
        supplierId: mill.id,
        rfqId,
        toAddress: phone,
        body: notice,
        payload: { event: "rfq_fanout", channel: "whatsapp", error: sent.ok ? undefined : sent.error },
      });
      if (whatsappOk) whatsapped += 1;
    }
    notices[mill.id] = {
      email: emailOk ? "sent" : email.includes("@") ? "failed" : "",
      whatsapp: whatsappOk ? "sent" : phone ? "failed" : "",
    };
    const wechatOk = ask.status === "sent" || ask.status === "quoted" || ask.status === "no_offer";
    if (emailOk || whatsappOk || wechatOk) {
      reached += 1;
      await upsertRfqAsk({
        rfqId,
        supplierId: mill.id,
        status: ask.status === "quoted" || ask.status === "no_offer" ? ask.status : "sent",
        extras: { tradeId: shown, channel_notices: notices[mill.id] },
      }).catch(() => undefined);
      await markSupplierLastRfq(mill.id, String(rfq.code || "")).catch(() => undefined);
    }
  }
  const next = { ...extras, channel_notices: notices };
  if (reached > 0) {
    await patchTradeRfq(rfqId, {
      status: "rfq_sent",
      extras: { ...next, match_outcome: extras.match_outcome || "sent", fanout_at: extras.fanout_at || new Date().toISOString() },
    });
  } else {
    await patchTradeRfq(rfqId, { extras: next });
  }
  return { emailed, whatsapped, reached };
}
