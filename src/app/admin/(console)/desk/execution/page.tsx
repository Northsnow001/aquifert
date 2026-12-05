import { redirect } from "next/navigation";
import { ExecutionList } from "@/components/admin/trade-execution/list";
import { settleSupplierTrades } from "@/lib/desk-hitl/supplier-intake-store";
import { listDeskDeals } from "@/lib/desk-hitl/store";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { executionIds, inExecution, stepsForMany } from "@/lib/trade-execution/service";

export const dynamic = "force-dynamic";

export default async function TradeExecutionPage() {
  if (!tradeFlags().execution) redirect("/admin/desk");
  const deals = await settleSupplierTrades(await listDeskDeals());
  const ids = await executionIds();
  const live = deals.filter((deal) => deal.status !== "closed" && inExecution(deal, ids));
  const steps = await stepsForMany(live.map((deal) => ({ id: deal.id, inExecution: true })));
  return <ExecutionList rows={live.map((deal) => ({ deal, step: steps[deal.id] ?? 1 }))} />;
}
