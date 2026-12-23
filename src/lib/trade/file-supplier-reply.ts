import "server-only";

import { getDeskDeal } from "@/lib/desk-hitl/store";
import { findRfqIdByCode, getTradeRfqDesk, insertWechatQuote, logTradeMessage } from "@/lib/trade/store";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { looksLikeSupplierRfqReply, parseSupplierRfqReply } from "@/lib/trade/supplier-reply";
import type { TradeSupplier } from "@/lib/trade/types";

function dealIdFor(requestId: string) {
  return `deal-${requestId.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(0, 80)}`;
}

async function askedOn(rfqId: string, supplierId: string) {
  const desk = await getTradeRfqDesk(rfqId).catch(() => null);
  return Boolean(desk?.asks.some((ask) => ask.supplierId === supplierId));
}

/** Files a supplier email or WhatsApp reply onto the RFQ. A priced quote then follows the usual desk shortlist. */
export async function fileSupplierRfqReply(input: {
  supplier: TradeSupplier;
  text: string;
  channel: "email" | "whatsapp";
  fromAddress: string;
}) {
  const text = input.text.trim();
  if (!text || !looksLikeSupplierRfqReply(text, input.supplier.lastRfqCode || "")) {
    return { handled: false as const, reply: "" };
  }
  const parsed = parseSupplierRfqReply(text, input.supplier.lastRfqCode || "");
  if (!parsed.rfqCode) return { handled: false as const, reply: "" };
  const rfqId = await findRfqIdByCode(parsed.rfqCode);
  if (!rfqId || !(await askedOn(rfqId, input.supplier.id))) return { handled: false as const, reply: "" };

  await logTradeMessage({
    direction: "in",
    channel: input.channel,
    supplierId: input.supplier.id,
    rfqId,
    fromAddress: input.fromAddress,
    body: text,
    payload: { event: "supplier_rfq_reply" },
  });

  const shown = displayRfqCode(parsed.rfqCode);
  if (!parsed.priced && !parsed.noOffer) {
    return {
      handled: true as const,
      reply: `Please send ${shown} with your price in USD/MT, or NO OFFER.`,
    };
  }

  await insertWechatQuote({
    supplierId: input.supplier.id,
    kind: "rfq",
    rfqCode: parsed.rfqCode,
    productLabel: "",
    unitPrice: parsed.unitPrice,
    currency: parsed.currency || "USD",
    loadPort: parsed.loadPort,
    destinationPort: parsed.destination,
    incoterm: parsed.incoterm,
    isNoOffer: parsed.noOffer,
    rawMessage: text,
    sourceChannel: input.channel,
    extras: { rfq_code: parsed.rfqCode },
  });

  const { considerRfqForDesk } = await import("@/lib/trade/desk-closer");
  await considerRfqForDesk(rfqId).catch((error) => {
    console.error("[desk promote]", error instanceof Error ? error.message : error);
  });
  const deal = await getDeskDeal(dealIdFor(parsed.rfqCode)).catch(() => null);
  if (deal) {
    const { addQuotesToDeskDeal } = await import("@/lib/desk-hitl/store");
    const { listDeskCandidateQuotes } = await import("@/lib/trade/store");
    const quotes = await listDeskCandidateQuotes(rfqId);
    await addQuotesToDeskDeal(
      deal.id,
      quotes.map((quote) => ({
        id: quote.offerCode || quote.supplierId,
        supplierName: quote.supplierName,
        unitPrice: quote.unitPrice,
        currency: quote.currency,
        incoterm: quote.incoterm,
        quantityMt: quote.quantityMt,
        loadPort: quote.loadPort,
        destination: quote.destination,
        receivedAt: quote.receivedAt,
        notes: "",
        wechatOpenId: quote.wechatOpenid,
        supplierEmail: quote.supplierEmail || "",
        shortlisted: true,
      })),
    ).catch(() => undefined);
  }

  return {
    handled: true as const,
    reply: parsed.noOffer ? `Thank you. ${shown} is recorded as no offer.` : `Thank you. Your reply for ${shown} has been recorded.`,
  };
}
