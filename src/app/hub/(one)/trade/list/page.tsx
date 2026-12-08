import { redirect } from "next/navigation";
import { BuyerPortal } from "@/components/hub/trades/portal";
import { memberTrades } from "@/lib/buyer-trades/live";
import { getSession } from "@/lib/session";
import { tradeHeadings, tradeLabels } from "@/lib/site-content/page-heading";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { stepsForMany } from "@/lib/trade-execution/service";

export const dynamic = "force-dynamic";

export default async function TradeListPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/trade/list");
  const { tab } = await searchParams;
  const trades = await memberTrades(user);
  const steps = tradeFlags().buyerTrades ? await stepsForMany(trades.map((trade) => ({ id: trade.id, inExecution: false }))) : {};
  const listTab = tab === "completed" || tab === "all" ? tab : "active";
  return <BuyerPortal view="list" trades={trades} steps={steps} listTab={listTab} headings={await tradeHeadings()} labels={await tradeLabels()} />;
}
