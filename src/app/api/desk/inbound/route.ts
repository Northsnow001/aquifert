import { NextResponse, type NextRequest } from "next/server";
import { asksForNewOrder, buyerIsOpeningAnotherTrade, deskPhase, inboundAgentEvent } from "@/lib/desk-hitl/logic";
import { deskHitlAuthorized } from "@/lib/desk-hitl/n8n-auth";
import { recordBuyerInbound } from "@/lib/desk-hitl/store";
import { buyerDocumentFromDeal } from "@/lib/firm-order/from-deal";
import { getLatestBuyerRfq, getTradeBuyerByWhatsApp } from "@/lib/trade/store";
import { deskHoldingReply, deskOwnsBuyerChat } from "@/lib/whatsapp/rfq-collect-logic";
import { syncRfqIntake } from "@/lib/whatsapp/rfq-intake";

export const runtime = "nodejs";

/** Keeps the enquiry chat in step with WhatsApp, including before a shortlist exists. */
async function logBuyerLine(phone: string, text: string) {
  const body = text.trim();
  if (!phone.trim() || !body) return;
  try {
    const { recordWhatsAppLine } = await import("@/lib/trade/store");
    await recordWhatsAppLine({ phone, direction: "in", body });
  } catch (error) {
    console.error("[desk] buyer line", error);
  }
}

/** n8n WhatsApp inbound: POST { phone, text, requestId? }. */
export async function POST(req: NextRequest) {
  if (!deskHitlAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const phone = typeof body?.phone === "string" ? body.phone : typeof body?.from === "string" ? body.from : "";
  const text = typeof body?.text === "string" ? body.text : typeof body?.body === "string" ? body.body : "";
  const email = typeof body?.email === "string" ? body.email : typeof body?.buyerEmail === "string" ? body.buyerEmail : "";
  const wake = await syncRfqIntake(phone, text);
  const result = await recordBuyerInbound({
    phone,
    requestId: typeof body?.requestId === "string" ? body.requestId : undefined,
    text,
    email,
    deliver: false,
    collectingNew: wake,
  });
  if ("error" in result) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  await logBuyerLine(phone, text);
  const echo = { phone, text, body: text, email: email || "" };
  const openingNew = buyerIsOpeningAnotherTrade(text);
  if (asksForNewOrder(text)) {
    return NextResponse.json({
      ok: true,
      event: "chat",
      phase: "rfq",
      freshTrade: true,
      dealId: "id" in result ? result.id : result.dealId,
      requestId: "",
      reply: "",
      ...echo,
      body: `${text}\n\nNEW TRADE. Ignore every earlier Trade ID, product, price, and indication. Collect this enquiry on its own.`,
    });
  }
  if (!("status" in result) && (result.event === "choose_trade" || result.freshTrade)) {
    return NextResponse.json({
      ok: true,
      event: result.freshTrade && result.event !== "choose_trade" ? "chat" : "desk",
      phase: result.freshTrade && result.event !== "choose_trade" ? "rfq" : "waiting_indication",
      reply: result.reply || deskHoldingReply({ code: result.requestId || "" }),
      freshTrade: Boolean(result.freshTrade),
      dealId: result.dealId,
      requestId: result.freshTrade && result.event !== "choose_trade" ? "" : result.requestId,
      ...echo,
      ...(result.freshTrade && result.event !== "choose_trade"
        ? { body: `${text}\n\nNEW TRADE. Ignore every earlier Trade ID, product, price, and indication. Collect this enquiry on its own.` }
        : {}),
    });
  }
  const buyer = phone ? await getTradeBuyerByWhatsApp(phone).catch(() => null) : null;
  const latest = buyer ? await getLatestBuyerRfq(buyer.id).catch(() => null) : null;
  const latestStatus = latest ? String(latest.status || "") : "";
  const latestOwned = deskOwnsBuyerChat(latestStatus);
  if (!("status" in result)) {
    const handedToFirmOffer = latestStatus === "firm_interest" || latestStatus === "firm_offer_sent";
    const bookIsClear = result.event === "chat" && !result.dealId && !result.requestId && !latestOwned && !handedToFirmOffer;
    const routed = inboundAgentEvent({
      wake: wake || bookIsClear,
      openingNew: openingNew || bookIsClear,
      status: "",
      fallbackEvent: result.event,
      latestRfqOwnedByDesk: latestOwned && !bookIsClear,
    });
    const event = handedToFirmOffer && routed === "chat" ? "desk" : routed;
    const requestId = result.requestId || (event === "desk" ? String(latest?.code || "") : "");
    const phase = event === "desk" ? "waiting_indication" : wake && openingNew && event === "chat" ? "rfq" : result.phase ?? deskPhase({ event });
    return NextResponse.json({
      ok: true,
      event,
      phase,
      dealId: result.dealId,
      requestId,
      ...(event === "desk"
        ? {
            reply: deskHoldingReply({
              code: requestId,
              product: latest ? String(latest.product_label || "") : "",
              status: latestStatus,
              firmOfferSent: latestStatus === "firm_offer_sent" || latestStatus === "firm_interest",
            }),
          }
        : {}),
      ...echo,
    });
  }
  const buyerDocs =
    result.status === "firm_interest"
      ? {
          firm_offer: buyerDocumentFromDeal(result, "firm_offer"),
          proforma: buyerDocumentFromDeal(result, "proforma"),
          sales_contract: buyerDocumentFromDeal(result, "sales_contract"),
        }
      : null;
  const collectingTerms = result.status === "firm_interest" && !result.execution?.confirmedAt;
  const event = inboundAgentEvent({
    wake,
    openingNew,
    status: collectingTerms ? "firm_interest" : result.status,
    fallbackEvent: "chat",
    latestRfqOwnedByDesk: latestOwned,
  });
  const phase =
    event === "desk"
      ? "waiting_indication"
      : wake && openingNew && event === "chat"
        ? "rfq"
        : deskPhase({
          event,
          collectingTerms,
          status: result.status,
          firmOfferStatus: result.firmOffer?.status,
          piStatus: result.pi?.status,
        });
  return NextResponse.json({
    ok: true,
    dealId: result.id,
    requestId: result.requestId,
    status: result.status,
    event,
    phase,
    ...(event === "desk"
      ? {
          reply: deskHoldingReply({
            code: result.requestId,
            product: result.product,
            status: result.status,
            firmOfferSent: result.firmOffer?.status === "sent",
            piSent: result.pi?.status === "sent",
          }),
        }
      : {}),
    collectingTerms,
    buyerPhone: result.buyerPhone,
    buyerPrice: result.buyerPrice,
    buyer_documents: buyerDocs,
    ...echo,
  });
}
