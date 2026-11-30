import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { tradeFlags } from "@/lib/trade-execution/flags";

export default async function TradeLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/trade");
  if (!isAdminUser(user) && !tradeFlags().buyerTrades) redirect("/hub");
  return children;
}
