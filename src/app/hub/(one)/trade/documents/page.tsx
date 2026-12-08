import { redirect } from "next/navigation";
import { BuyerPortal } from "@/components/hub/trades/portal";
import { memberTrades } from "@/lib/buyer-trades/live";
import { getSession } from "@/lib/session";
import { tradeHeadings, tradeLabels } from "@/lib/site-content/page-heading";

export const dynamic = "force-dynamic";

export default async function TradeDocumentsPage() {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/trade/documents");
  const trades = await memberTrades(user);
  return <BuyerPortal view="documents" trades={trades} steps={{}} headings={await tradeHeadings()} labels={await tradeLabels("documents")} />;
}
