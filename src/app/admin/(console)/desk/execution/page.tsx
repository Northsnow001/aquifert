import { redirect } from "next/navigation";
import { DeskShortlistsShell } from "@/components/admin/desk-shortlists/shell";
import { ShortlistBoard } from "@/components/admin/desk-shortlists/list-board";
import { tradePhase } from "@/components/admin/desk-shortlists/present";
import { settleSupplierTrades } from "@/lib/desk-hitl/supplier-intake-store";
import { listDeskDeals } from "@/lib/desk-hitl/store";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { executionIds, inExecution } from "@/lib/trade-execution/service";

export const dynamic = "force-dynamic";

export default async function TradeExecutionPage() {
  if (!tradeFlags().execution) redirect("/admin/desk");
  const deals = await settleSupplierTrades(await listDeskDeals());
  const ids = await executionIds();
  const live = deals.filter((deal) => deal.status !== "closed" && (inExecution(deal, ids) || tradePhase(deal) >= 2));
  return (
    <DeskShortlistsShell>
      <ShortlistBoard
        deals={live}
        closedCount={0}
        heading={{
          title: "Trade execution",
          lead: "Proforma invoice, sales contract, supplier pack and certificates. Open a trade to work those documents.",
        }}
        rowHref={(id) => `/admin/desk/${id}?stage=execution`}
      />
    </DeskShortlistsShell>
  );
}
