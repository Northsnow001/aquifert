import { redirect } from "next/navigation";
import { BuyerTrades } from "@/components/hub/trades/buyer-trades";
import { memberTrades } from "@/lib/buyer-trades/live";
import { getSession } from "@/lib/session";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { stepsForMany } from "@/lib/trade-execution/service";

export const dynamic = "force-dynamic";

export default async function WherePage() {
  if (!tradeFlags().buyerTrades) redirect("/hub/trade");
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/trade/where");
  const trades = await memberTrades(user);
  const steps = await stepsForMany(trades.map((trade) => ({ id: trade.id, inExecution: false })));
  return <BuyerTrades view="where" trades={trades} steps={steps} />;
}
