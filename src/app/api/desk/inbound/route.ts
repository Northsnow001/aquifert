import { NextResponse, type NextRequest } from "next/server";
import { buyerIsOpeningAnotherTrade, deskPhase, inboundAgentEvent } from "@/lib/desk-hitl/logic";
import { deskHitlAuthorized } from "@/lib/desk-hitl/n8n-auth";
import { recordBuyerInbound } from "@/lib/desk-hitl/store";
import { buyerDocumentFromDeal } from "@/lib/firm-order/from-deal";
import { getLatestBuyerRfq, getTradeBuyerByWhatsApp } from "@/lib/trade/store";
import { chooseTradeReply, conversationAgentBody, deskHoldingReply, deskOwnsBuyerChat, enquiryAgentBody, tradeAboutReply, tradeListReply } from "@/lib/whatsapp/rfq-collect-logic";
import { syncBuyerEnquiry } from "@/lib/whatsapp/rfq-intake";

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
  const synced = await syncBuyerEnquiry(phone, text);
  const wake = synced.kind === "enquiry";
  await logBuyerLine(phone, text);
  const echo = { phone, text, body: text, email: email || "" };
  if (synced.kind === "enquiry") {
    return NextResponse.json({
      ok: true,
      event: "chat",
      phase: "rfq",
      freshTrade: synced.opening,
      memoryKey: synced.intakeId,
      requestId: "",
      reply: "",
      ...echo,
      body: enquiryAgentBody({
        text,
        opening: synced.opening,
        lines: synced.lines,
        savedNote: synced.savedNote,
        resumed: synced.resumed,
        tradeBrief: synced.tradeBrief,
      }),
    });
  }
  if (synced.kind === "list" || synced.kind === "about") {
    return NextResponse.json({
      ok: true,
      event: "desk",
      phase: "waiting_indication",
      freshTrade: false,
      memoryKey: "",
      requestId: synced.kind === "about" ? synced.trade.code : "",
      reply: synced.kind === "about" ? tradeAboutReply(synced.trade) : tradeListReply(synced.trades),
      ...echo,
    });
  }
  if (synced.kind === "talk") {
    return NextResponse.json({
      ok: true,
      event: "chat",
      phase: "rfq",
      freshTrade: false,
      memoryKey: "conversation",
      requestId: "",
      reply: "",
      ...echo,
      body: conversationAgentBody(text),
    });
  }
  if (synced.kind === "chat") {
    return NextResponse.json({
      ok: true,
      event: "desk",
      phase: "waiting_indication",
      freshTrade: false,
      memoryKey: "",
      requestId: "",
      reply: synced.reply,
      ...echo,
    });
  }
  if (synced.kind === "choose") {
    return NextResponse.json({
      ok: true,
      event: "desk",
      phase: "waiting_indication",
      freshTrade: false,
      memoryKey: "",
      requestId: "",
      reply: chooseTradeReply(synced.trades),
      ...echo,
    });
  }
  const held = synced.kind === "desk" ? synced.trade : null;
  const result = await recordBuyerInbound({
    phone,
    requestId: typeof body?.requestId === "string" ? body.requestId : undefined,
    text,
    email,
    deliver: false,
    collectingNew: wake,
  });
  if ("error" in result) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  const openingNew = buyerIsOpeningAnotherTrade(text);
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
  const latestStatus = held?.status || (latest ? String(latest.status || "") : "");
  const latestOwned = deskOwnsBuyerChat(latestStatus);
  if (!("status" in result)) {
    if (result.event === "desk" && result.reply) {
      return NextResponse.json({
        ok: true,
        event: "desk",
        phase: "waiting_indication",
        dealId: result.dealId,
        requestId: result.requestId,
        reply: result.reply,
        ...echo,
      });
    }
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
    const requestId = held?.code || result.requestId || (event === "desk" ? String(latest?.code || "") : "");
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
              code: held?.code || requestId,
              product: held?.product || (latest ? String(latest.product_label || "") : ""),
              status: held?.status || latestStatus,
              firmOfferSent: (held?.status || latestStatus) === "firm_offer_sent" || (held?.status || latestStatus) === "firm_interest",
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
    requestId: held?.code || result.requestId,
    status: result.status,
    event,
    phase,
    ...(event === "desk"
      ? {
          reply: [...result.messages].reverse().find((row) => row.from === "desk")?.text || deskHoldingReply({
            code: held?.code || result.requestId,
            product: held?.product || result.product,
            status: held?.status || result.status,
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
