import Link from "next/link";
import { redirect } from "next/navigation";
import { TradeBookList } from "@/components/admin/trade-book/list";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { earlierExecutionRows, type ExecutionListRow } from "@/lib/trade-book/desk-rows";
import { listFilter, progressOf, tradeStageLabel } from "@/lib/trade-book/rules";
import { ensureLocalTradeBook, seedTradeBook, type SeedStage } from "@/lib/trade-book/seed";
import { readTradeBook } from "@/lib/trade-book/store";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function TradeExecutionPage({ searchParams }: { searchParams: Promise<{ seed?: string }> }) {
  if (!tradeFlags().execution) redirect("/admin/desk");
  if (!tradeFlags().tradeBook) redirect("/admin/desk/execution/legacy");
  const query = await searchParams;
  if (!process.env.VERCEL && (query.seed === "documents" || query.seed === "signed")) await seedTradeBook(query.seed as SeedStage);
  else await ensureLocalTradeBook();
  const book = await readTradeBook();
  const rows: ExecutionListRow[] = book.trades.filter((trade) => trade.stage !== "negotiation" && !trade.withdrawnAt).map((trade) => {
    const stage = tradeStageLabel(book, trade);
    const progress = progressOf(book, trade.id);
    return {
      ref: trade.ref,
      href: `/admin/desk/execution/${encodeURIComponent(trade.ref)}`,
      product: trade.product,
      specification: shownSpecification(trade.product, trade.specification === trade.product ? "" : trade.specification),
      buyer: trade.buyer.company,
      buyerPlace: trade.buyer.place,
      supplier: trade.supplier.company,
      supplierPlace: trade.supplier.place,
      quantity: `${trade.quantityMt.toLocaleString("en-GB")} MT`,
      done: progress.done,
      total: progress.total,
      stage,
      filter: listFilter(stage),
      earlier: false,
    };
  });
  rows.push(...await earlierExecutionRows(book));
  const waiting = book.trades.filter((trade) => trade.stage === "negotiation" && !trade.withdrawnAt);
  return (
    <>
      {waiting.length ? (
        <p style={{ marginBottom: 12 }}>
          {waiting.map((trade) => (
            <Link key={trade.ref} href={`/admin/desk/negotiation/${encodeURIComponent(trade.ref)}`} style={{ marginRight: 12 }}>
              {trade.ref} is ready to accept
            </Link>
          ))}
        </p>
      ) : null}
      {process.env.VERCEL ? null : (
        <p className="tb-muted" style={{ marginBottom: 12 }}>
          Local demo:
          <a href="/admin/desk/execution?seed=documents"> documents complete</a>
          {" · "}
          <a href="/admin/desk/execution?seed=signed"> signing</a>
        </p>
      )}
      <TradeBookList rows={rows} />
    </>
  );
}
