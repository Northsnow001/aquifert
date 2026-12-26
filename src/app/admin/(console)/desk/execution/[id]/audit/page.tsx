import { notFound } from "next/navigation";
import { AuditTrail } from "@/components/admin/trade-book/audit";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function AuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) notFound();
  const rows = book.audit.filter((row) => row.tradeId === trade.id).sort((a, b) => b.at.localeCompare(a.at));
  return <AuditTrail refCode={trade.ref} rows={rows} documents={book.documents.filter((doc) => doc.tradeId === trade.id)} />;
}
