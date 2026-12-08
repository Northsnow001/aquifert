import { NextResponse, type NextRequest } from "next/server";
import { deskPhase } from "@/lib/desk-hitl/logic";
import { deskHitlAuthorized } from "@/lib/desk-hitl/n8n-auth";
import { recordBuyerInbound } from "@/lib/desk-hitl/store";
import { buyerDocumentFromDeal } from "@/lib/firm-order/from-deal";
import { getLatestBuyerRfq, getTradeBuyerByWhatsApp } from "@/lib/trade/store";
import { buyerIsStartingFresh, deskOwnsBuyerChat } from "@/lib/whatsapp/rfq-collect-logic";

export const runtime = "nodejs";

/** n8n WhatsApp inbound: POST { phone, text, requestId? }. */
export async function POST(req: NextRequest) {
  if (!deskHitlAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const phone = typeof body?.phone === "string" ? body.phone : typeof body?.from === "string" ? body.from : "";
  const text = typeof body?.text === "string" ? body.text : typeof body?.body === "string" ? body.body : "";
  const email = typeof body?.email === "string" ? body.email : typeof body?.buyerEmail === "string" ? body.buyerEmail : "";
  const result = await recordBuyerInbound({
    phone,
    requestId: typeof body?.requestId === "string" ? body.requestId : undefined,
    text,
    email,
    deliver: false,
  });
  if ("error" in result) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  const echo = { phone, text, body: text, email: email || "" };
  if (!("status" in result)) {
    let event: string = result.event;
    let requestId = result.requestId;
    const fresh = buyerIsStartingFresh(text);
    if (fresh) {
      event = "chat";
    } else if (event === "chat" && phone) {
      const buyer = await getTradeBuyerByWhatsApp(phone).catch(() => null);
      const latest = buyer ? await getLatestBuyerRfq(buyer.id).catch(() => null) : null;
      const status = latest ? String(latest.status || "") : "";
      if (deskOwnsBuyerChat(status)) {
        event = "desk";
        requestId = requestId || String(latest?.code || "");
      }
    }
    return NextResponse.json({
      ok: true,
      event,
      phase: event === "desk" ? "waiting_indication" : fresh ? "rfq" : result.phase ?? deskPhase({ event }),
      dealId: result.dealId,
      requestId,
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
  const humanOwns = result.status === "waiting_desk" || result.status === "indication_sent" || result.status === "negotiating";
  const fresh = buyerIsStartingFresh(text);
  const event = fresh ? "chat" : collectingTerms ? "firm_interest" : humanOwns ? "desk" : "chat";
  const phase =
    event === "desk"
      ? "waiting_indication"
      : fresh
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
    collectingTerms,
    buyerPhone: result.buyerPhone,
    buyerPrice: result.buyerPrice,
    buyer_documents: buyerDocs,
    ...echo,
  });
}
