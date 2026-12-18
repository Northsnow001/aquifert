import { NextResponse } from "next/server";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { buildTradeSummaryPdf } from "@/lib/trade-execution/summary-pdf";
import { stepsFor } from "@/lib/trade-execution/service";
import { effectiveStep } from "@/lib/trade-execution/tracker";
import { dealInExecution } from "@/lib/trade-execution/rules";
import { tradeFlags } from "@/lib/trade-execution/flags";

const mail = (value: string | null | undefined) => value?.trim().toLowerCase() ?? "";

export async function GET(_request: Request, { params }: { params: Promise<{ ref: string }> }) {
  if (!tradeFlags().buyerTrades) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Sign in to open this document." }, { status: 401 });
  const { ref } = await params;
  const deal = await getDeskDeal(decodeURIComponent(ref));
  if (!deal) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isAdminUser(user) && mail(deal.buyerEmail) !== mail(user.email)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const steps = await stepsFor(deal.id);
  const step = effectiveStep(steps, dealInExecution(deal));
  const bytes = await buildTradeSummaryPdf(deal, step, step === 10 ? "final" : "interim");
  const download = new URL(_request.url).searchParams.get("download") === "1";
  const { displayRfqCode } = await import("@/lib/trade/rfq-code");
  const { downloadFilename } = await import("@/lib/trade-execution/final-documents");
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${downloadFilename(displayRfqCode(deal.requestId), "Trade_summary")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
