import { redirect } from "next/navigation";
import { DeskShortlistsShell } from "@/components/admin/desk-shortlists/shell";
import { ShortlistBoard } from "@/components/admin/desk-shortlists/list-board";
import { tradePhase } from "@/components/admin/desk-shortlists/present";
import { listDeskDeals } from "@/lib/desk-hitl/store";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { executionIds, inExecution } from "@/lib/trade-execution/service";

export const dynamic = "force-dynamic";

export default async function LegacyExecutionPage() {
  if (!tradeFlags().execution) redirect("/admin/desk");
  const deals = await listDeskDeals();
  const ids = await executionIds();
  const live = deals.filter((deal) => deal.status !== "closed" && (inExecution(deal, ids) || tradePhase(deal) >= 2));
  return (
    <DeskShortlistsShell>
      <ShortlistBoard
        deals={live}
        closedCount={0}
        heading={{
          title: "Earlier trade execution",
          lead: "The previous execution workspace stays available for trades already being worked there.",
        }}
        openQuery="stage=execution"
      />
    </DeskShortlistsShell>
  );
}
