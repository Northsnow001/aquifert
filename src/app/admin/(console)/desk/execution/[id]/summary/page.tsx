import { notFound } from "next/navigation";
import { SummarySend } from "@/components/admin/trade-book/summary";
import { regenerateSummary, summaryDocumentRows, summaryKeyDates } from "@/lib/trade-book/service";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { readTradeBook, tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function SummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) notFound();
  const discharged = trade.stage === "discharge_complete" || trade.stage === "execution_complete";
  if (discharged && !book.summaries.some((row) => row.tradeId === trade.id)) {
    await regenerateSummary(trade.ref);
    book = await readTradeBook();
  }
  if (!discharged) {
    return <p>The trade summary is generated when discharge completes.</p>;
  }
  const summary = book.summaries.find((row) => row.tradeId === trade.id);
  const payment = book.payments.find((row) => row.tradeId === trade.id);
  return <SummarySend trade={trade} versionId={summary?.versionId || ""} prepayment={payment ? `${payment.currency} ${payment.amount.toLocaleString("en-GB")}` : ""} documents={summaryDocumentRows(book, trade)} dates={summaryKeyDates(book, trade)} generatedAt={summary?.generatedAt || ""} />;
}
