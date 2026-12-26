import { notFound } from "next/navigation";
import { CargoThread } from "@/components/admin/trade-book/cargo-thread";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function CargoThreadPage({ params }: { params: Promise<{ id: string; milestoneId: string }> }) {
  const { id, milestoneId } = await params;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  const milestone = book.milestones.find((row) => row.id === milestoneId && row.tradeId === trade?.id);
  if (!trade || !milestone) notFound();
  return <CargoThread trade={trade} milestone={milestone} messages={book.cargoMessages.filter((row) => row.milestoneId === milestone.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))} />;
}
