import { notFound } from "next/navigation";
import { SendComposer } from "@/components/admin/trade-book/send";
import { liveDocuments } from "@/lib/trade-book/rules";
import { ensureLocalTradeBook } from "@/lib/trade-book/seed";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function SendPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ party?: string }> }) {
  await ensureLocalTradeBook();
  const { id } = await params;
  const query = await searchParams;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade || trade.stage === "negotiation") notFound();
  const party = query.party === "supplier" ? "supplier" : "buyer";
  return <SendComposer key={party} trade={trade} documents={liveDocuments(book, trade.id)} versions={book.versions.filter((row) => row.tradeId === trade.id)} party={party} />;
}
