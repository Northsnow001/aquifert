import { redirect } from "next/navigation";
import { BuyerTrades } from "@/components/hub/trades/buyer-trades";
import { TradeSectionNav } from "@/components/hub/trades/trade-section-nav";
import { TradesHome } from "@/components/hub/trades/trades-home";
import { memberTrades } from "@/lib/buyer-trades/live";
import { getSession } from "@/lib/session";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { stepsForMany } from "@/lib/trade-execution/service";

export const dynamic = "force-dynamic";

export default async function TradePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/trade");
  const { tab } = await searchParams;
  const view = tab === "completed" || tab === "all" ? tab : "active";
  const trades = await memberTrades(user);
  if (tradeFlags().buyerTrades) {
    const steps = await stepsForMany(trades.map((trade) => ({ id: trade.id, inExecution: false })));
    return <BuyerTrades view="trades" trades={trades} steps={steps} />;
  }
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <TradeSectionNav current="trades" />
      <TradesHome tab={view} trades={trades} />
    </div>
  );
}
