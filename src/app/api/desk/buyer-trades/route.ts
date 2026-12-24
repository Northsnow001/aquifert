import { NextResponse, type NextRequest } from "next/server";
import { deskHitlAuthorized } from "@/lib/desk-hitl/n8n-auth";
import { getTradeBuyerByWhatsApp, listBuyerOpenRfqs } from "@/lib/trade/store";
import { tradeListReply, type OpenTrade } from "@/lib/whatsapp/rfq-collect-logic";

export const runtime = "nodejs";

/** Buyer-agent lookup. Returns a short, buyer-safe note. Supplier prices are never included. */
export async function POST(req: NextRequest) {
  if (!deskHitlAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const phone = typeof body?.phone === "string" ? body.phone : "";
  const buyer = phone ? await getTradeBuyerByWhatsApp(phone).catch(() => null) : null;
  if (!buyer) return NextResponse.json({ ok: true, count: 0, reply: tradeListReply([]) });
  const rows = await listBuyerOpenRfqs(buyer.id).catch(() => []);
  const trades: OpenTrade[] = rows.map((trade) => ({
    id: trade.id,
    code: trade.code,
    status: trade.status,
    product: trade.product,
    specification: trade.specification,
    quantityMt: trade.quantityMt,
    destination: trade.destination,
    createdAt: trade.createdAt,
    updatedAt: trade.updatedAt,
  }));
  return NextResponse.json({ ok: true, count: trades.length, reply: tradeListReply(trades) });
}
