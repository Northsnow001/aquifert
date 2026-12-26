import { notFound, redirect } from "next/navigation";
import { CargoDashboard } from "@/components/admin/trade-book/cargo-dashboard";
import { runDueCargo } from "@/lib/trade-book/cargo-service";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function CargoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await runDueCargo();
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) notFound();
  if (trade.stage !== "cargo_in_transit" && trade.stage !== "discharge_complete") redirect(`/admin/desk/execution/${encodeURIComponent(trade.ref)}`);
  const milestones = book.milestones.filter((row) => row.tradeId === trade.id).sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <CargoDashboard
      trade={trade}
      track={book.vesselTracks.find((row) => row.tradeId === trade.id) ?? null}
      milestones={milestones}
      messages={book.cargoMessages.filter((row) => row.tradeId === trade.id)}
      audit={book.audit.filter((row) => row.tradeId === trade.id).sort((a, b) => b.at.localeCompare(a.at))}
    />
  );
}
