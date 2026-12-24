import { notFound } from "next/navigation";
import { NegotiationOffer } from "@/components/admin/trade-book/negotiation";
import { ensureLocalTradeBook } from "@/lib/trade-book/seed";
import { readTradeBook, tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function NegotiationTradePage({ params }: { params: Promise<{ ref: string }> }) {
  await ensureLocalTradeBook();
  const { ref } = await params;
  const book = await readTradeBook();
  const trade = tradeByRef(book, ref);
  if (!trade) notFound();
  return <NegotiationOffer trade={trade} />;
}
