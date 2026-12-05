import { CloseTradeList } from "@/components/admin/close-trade/list";
import { DeskShortlistsShell } from "@/components/admin/desk-shortlists/shell";
import { ShortlistBoard } from "@/components/admin/desk-shortlists/list-board";
import { settleSupplierTrades } from "@/lib/desk-hitl/supplier-intake-store";
import { listDeskDeals } from "@/lib/desk-hitl/store";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { executionIds } from "@/lib/trade-execution/service";

export const dynamic = "force-dynamic";

export default async function DeskShortlistsPage() {
  const deals = await settleSupplierTrades(await listDeskDeals());
  if (tradeFlags().closeTrade) {
    const ids = [...(await executionIds())];
    return (
      <DeskShortlistsShell>
        <CloseTradeList deals={deals} executionIds={ids} />
      </DeskShortlistsShell>
    );
  }
  const closedCount = deals.filter((deal) => deal.status === "closed").length;
  return (
    <DeskShortlistsShell>
      <ShortlistBoard deals={deals} closedCount={closedCount} />
    </DeskShortlistsShell>
  );
}
