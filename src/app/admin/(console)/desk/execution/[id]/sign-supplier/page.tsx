import { notFound } from "next/navigation";
import { SignSupplier } from "@/components/admin/trade-book/sign-supplier";
import { liveDocuments } from "@/lib/trade-book/rules";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function SignSupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade || trade.stage === "negotiation") notFound();
  return <SignSupplier trade={trade} documents={liveDocuments(book, trade.id)} versions={book.versions.filter((row) => row.tradeId === trade.id)} />;
}
