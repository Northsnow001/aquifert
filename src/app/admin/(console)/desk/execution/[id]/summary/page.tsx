import { notFound } from "next/navigation";
import { SummarySend } from "@/components/admin/trade-book/summary";
import { regenerateSummary } from "@/lib/trade-book/service";
import { readTradeBook, tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function SummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let book = await readTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) notFound();
  if (!book.summaries.some((row) => row.tradeId === trade.id)) {
    await regenerateSummary(trade.ref);
    book = await readTradeBook();
  }
  const summary = book.summaries.find((row) => row.tradeId === trade.id);
  const payment = book.payments.find((row) => row.tradeId === trade.id);
  return <SummarySend trade={trade} versionId={summary?.versionId || ""} prepayment={payment ? `${payment.currency} ${payment.amount.toLocaleString("en-GB")}` : ""} />;
}
