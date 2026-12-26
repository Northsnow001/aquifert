import { notFound, redirect } from "next/navigation";
import { TradeWorkspace } from "@/components/admin/trade-book/workspace";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { money } from "@/lib/trade-book/rules";
import { ensureLocalTradeBook } from "@/lib/trade-book/seed";
import { markSeen, signingChecks } from "@/lib/trade-book/service";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";
import { workspaceView } from "@/lib/trade-book/view";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function TradeExecutionDealPage({ params }: { params: Promise<{ id: string }> }) {
  if (!tradeFlags().execution) redirect("/admin/desk");
  const { id } = await params;
  if (!tradeFlags().tradeBook) redirect(`/admin/desk/execution/legacy/${encodeURIComponent(id)}`);
  await ensureLocalTradeBook();
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) notFound();
  if (trade.stage === "negotiation") redirect(`/admin/desk/negotiation/${encodeURIComponent(trade.ref)}`);
  const view = workspaceView(book, trade);
  const checks = signingChecks(book, trade);
  await markSeen(trade.ref);
  const live = trade;
  return (
    <TradeWorkspace
      trade={live}
      stage={view.stage}
      documents={view.documents}
      subtitle={view.subtitle}
      sell={view.sell}
      buy={view.buy}
      audit={view.audit}
      checks={{
        buyerSigned: checks.buyerSigned,
        buyerDiVerified: checks.buyerDiVerified,
        prepaymentConfirmed: checks.prepaymentConfirmed,
        paymentAmount: checks.payment ? money(checks.payment.amount, checks.payment.currency) : "",
      }}
    />
  );
}
