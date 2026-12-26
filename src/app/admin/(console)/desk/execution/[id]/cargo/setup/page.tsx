import { notFound, redirect } from "next/navigation";
import { CargoPlan } from "@/components/admin/trade-book/cargo-plan";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function CargoSetupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) notFound();
  const cadence = book.cadences.find((row) => row.tradeId === trade.id);
  if (!cadence || trade.stage !== "cargo_in_transit") redirect(`/admin/desk/execution/${encodeURIComponent(trade.ref)}`);
  return <CargoPlan trade={trade} cadence={cadence} milestones={book.milestones.filter((row) => row.tradeId === trade.id).sort((a, b) => a.sortOrder - b.sortOrder)} />;
}
