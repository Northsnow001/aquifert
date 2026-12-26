import { redirect } from "next/navigation";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";
import { tradeFlags } from "@/lib/trade-execution/flags";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function LegacyExecutionDealPage({ params }: { params: Promise<{ id: string }> }) {
  if (!tradeFlags().execution) redirect("/admin/desk");
  const { id } = await params;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (trade && trade.stage !== "negotiation") redirect(`/admin/desk/execution/${encodeURIComponent(trade.ref)}`);
  redirect("/admin/desk/execution");
}
