import { NextResponse } from "next/server";
import { readBuyerShare } from "@/lib/desk-hitl/buyer-share-file";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getSession } from "@/lib/session";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { downloadFilename } from "@/lib/trade-execution/final-documents";

export const runtime = "nodejs";

const mail = (value: string | null | undefined) => value?.trim().toLowerCase() ?? "";

export async function GET(request: Request, { params }: { params: Promise<{ ref: string; kind: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Sign in to open this document." }, { status: 401 });
  const { ref, kind } = await params;
  const deal = await getDeskDeal(decodeURIComponent(ref));
  if (!deal || mail(deal.buyerEmail) !== mail(user.email)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const file = await readBuyerShare(deal, decodeURIComponent(kind));
  if (!file) return NextResponse.json({ error: "That document is not on your trade." }, { status: 404 });

  const download = new URL(request.url).searchParams.get("download") === "1";
  const labels: Record<string, string> = {
    firm_offer: "Firm_offer",
    proforma: "Proforma_invoice",
    sales_contract: "Sales_contract",
    coa: "Typical_COA",
    tds: "Typical_TDS",
    final_coa: "Final_COA",
    final_tds: "Final_TDS",
    trade_summary: "Trade_summary",
  };
  const pdf = file.contentType === "application/pdf" || file.filename.toLowerCase().endsWith(".pdf");
  const filename = download && pdf
    ? downloadFilename(displayRfqCode(deal.requestId), labels[decodeURIComponent(kind)] || file.filename.replace(/\.pdf$/i, ""))
    : file.filename.replace(/["\r\n]/g, "");
  return new NextResponse(new Uint8Array(file.content), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
