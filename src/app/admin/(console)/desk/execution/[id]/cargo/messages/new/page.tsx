import { notFound, redirect } from "next/navigation";
import { CargoCompose } from "@/components/admin/trade-book/cargo-compose";
import { composerDraft } from "@/lib/trade-book/cargo-service";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function CargoMessagePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ milestone?: string; audience?: string; message?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) notFound();
  if (trade.stage !== "cargo_in_transit") redirect(`/admin/desk/execution/${encodeURIComponent(trade.ref)}`);
  const existing = query.message ? book.cargoMessages.find((row) => row.id === query.message && row.tradeId === trade.id && (row.status === "scheduled" || row.status === "draft")) : null;
  const audience = existing ? (existing.direction === "to_buyer" ? "buyer" : "supplier") : query.audience === "buyer" ? "buyer" : "supplier";
  const milestone = book.milestones.find((row) => row.id === (existing?.milestoneId || query.milestone) && row.tradeId === trade.id) ?? book.milestones.find((row) => row.tradeId === trade.id);
  if (!milestone) redirect(`/admin/desk/execution/${encodeURIComponent(trade.ref)}/cargo/setup`);
  const { draft } = composerDraft(book, trade, milestone.id, audience);
  return <CargoCompose trade={trade} milestone={milestone} audience={audience} messageId={existing?.id || ""} scheduledFor={existing?.scheduledFor || ""} draft={existing ? { to: existing.to, cc: existing.cc, subject: existing.subject, body: existing.body } : { to: draft.to, cc: draft.cc || "", subject: draft.subject, body: draft.body }} versions={book.versions.filter((row) => row.tradeId === trade.id)} />;
}
