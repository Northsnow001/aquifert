import { notFound, redirect } from "next/navigation";
import { RequestComposer } from "@/components/admin/trade-book/request";
import { ensureLocalTradeBook } from "@/lib/trade-book/seed";
import { ensurePartyDocuments } from "@/lib/trade-book/service";
import { liveDocuments } from "@/lib/trade-book/rules";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { readTradeBook, tradeByRef } from "@/lib/trade-book/store";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function RequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ party?: string; doc?: string }> }) {
  await ensureLocalTradeBook();
  const { id } = await params;
  const query = await searchParams;
  const party = query.party === "supplier" ? "supplier" : "buyer";
  const user = await getSession();
  let book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) notFound();
  if (trade.stage === "negotiation") redirect(`/admin/desk/negotiation/${encodeURIComponent(trade.ref)}`);
  await ensurePartyDocuments(trade.ref, party, user?.name || "Trade desk");
  book = await readTradeBook();
  const live = tradeByRef(book, trade.ref) ?? trade;
  return <RequestComposer key={`${live.ref}-${party}`} trade={live} party={party} documents={liveDocuments(book, live.id)} preselect={query.doc || ""} />;
}
