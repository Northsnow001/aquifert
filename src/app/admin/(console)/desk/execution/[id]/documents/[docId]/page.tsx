import { notFound } from "next/navigation";
import { CompareDocument } from "@/components/admin/trade-book/compare";
import { refreshComparison } from "@/lib/trade-book/service";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { readTradeBook, tradeByRef } from "@/lib/trade-book/store";
import { versionsOf } from "@/lib/trade-book/rules";

export const dynamic = "force-dynamic";

export default async function ComparePage({ params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await params;
  let book = await openTradeBook();
  const trade = tradeByRef(book, id);
  const doc = book.documents.find((item) => item.id === docId && !item.removedAt);
  if (!trade || !doc || doc.tradeId !== trade.id) notFound();
  if (doc.currentOriginalVersionId) {
    try { await refreshComparison(doc.id); } catch { /* the page still shows the last comparison */ }
    book = await readTradeBook();
  }
  const liveDoc = book.documents.find((item) => item.id === docId) ?? doc;
  return <CompareDocument trade={trade} doc={liveDoc} versions={versionsOf(book, doc.id)} comparisons={book.comparisons} />;
}
