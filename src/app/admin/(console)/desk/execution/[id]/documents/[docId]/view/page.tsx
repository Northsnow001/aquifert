import { notFound } from "next/navigation";
import { DocumentDetails } from "@/components/admin/trade-book/details";
import { versionsOf } from "@/lib/trade-book/rules";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function DocumentViewPage({ params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await params;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  const doc = book.documents.find((item) => item.id === docId && !item.removedAt);
  if (!trade || !doc || doc.tradeId !== trade.id) notFound();
  return <DocumentDetails trade={trade} doc={doc} versions={versionsOf(book, doc.id)} comparisons={book.comparisons} />;
}
