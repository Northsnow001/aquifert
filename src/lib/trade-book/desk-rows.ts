import "server-only";

import { tradePhase } from "@/components/admin/desk-shortlists/present";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { listDeskDeals } from "@/lib/desk-hitl/store";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { executionIds, inExecution, stepsForMany } from "@/lib/trade-execution/service";
import { trackerName } from "@/lib/trade-execution/tracker";
import type { TradeBook } from "@/lib/trade-book/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

export type ExecutionListRow = {
  ref: string;
  href: string;
  product: string;
  specification: string;
  buyer: string;
  buyerPlace: string;
  supplier: string;
  supplierPlace: string;
  quantity: string;
  done: number;
  total: number;
  stage: string;
  filter: "awaiting" | "ready" | "signing" | "other";
  earlier: boolean;
};

function liveDeskDeal(deal: DeskDeal, ids: Set<string>) {
  return deal.status !== "closed" && (inExecution(deal, ids) || tradePhase(deal) >= 2);
}

/** Desk trades already in the earlier execution workspace, unless a trade-book row already holds that deal. */
export async function earlierExecutionRows(book: TradeBook): Promise<ExecutionListRow[]> {
  const linked = new Set(book.trades.map((trade) => trade.dealId).filter(Boolean));
  const [deals, ids] = await Promise.all([listDeskDeals(), executionIds()]);
  const live = deals.filter((deal) => liveDeskDeal(deal, ids) && !linked.has(deal.id));
  const steps = await stepsForMany(live.map((deal) => ({ id: deal.id, inExecution: inExecution(deal, ids) })));
  return live
    .slice()
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map((deal) => {
      const offer = selectedOffer(deal);
      const quantity = deal.quantityMt ?? offer?.quantityMt ?? null;
      return {
        ref: displayRfqCode(deal.requestId) || deal.id,
        href: `/admin/desk/execution/legacy/${encodeURIComponent(deal.id)}`,
        product: deal.product,
        specification: shownSpecification(deal.product, deal.specification || "") || "to confirm",
        buyer: deal.buyerCompany || deal.buyerName || "Buyer",
        buyerPlace: deal.destination || "",
        supplier: offer?.supplierName || "Supplier to confirm",
        supplierPlace: offer?.loadPort || "",
        quantity: quantity == null ? "to confirm" : `${quantity.toLocaleString("en-GB")} MT`,
        done: 0,
        total: 0,
        stage: trackerName(steps[deal.id] ?? null),
        filter: "other" as const,
        earlier: true,
      };
    });
}

export async function executionListCount(book: TradeBook) {
  const bookCount = book.trades.filter((trade) => trade.stage !== "negotiation" && !trade.withdrawnAt).length;
  const earlier = await earlierExecutionRows(book);
  return bookCount + earlier.length;
}
