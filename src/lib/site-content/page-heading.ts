import "server-only";

import type { AppPageKey } from "@/lib/site-content/app-pages";
import { getSiteContent } from "@/lib/site-content/store";

/** The saved heading for one app page. Missing text falls back to the launch wording. */
export async function pageHeading(key: AppPageKey) {
  const content = await getSiteContent();
  return content[key].heading;
}

export async function tradeHeadings() {
  const [trades, documents] = await Promise.all([pageHeading("hubTrades"), pageHeading("hubTradeDocuments")]);
  return {
    overview: trades.title,
    overviewIntro: trades.description,
    list: trades.tip || "Trades",
    documents: documents.title,
    documentsIntro: documents.description,
  };
}

/** Empty-state and side-card wording for the trade pages. */
export async function tradeLabels(view: "trades" | "documents" = "trades") {
  const site = await getSiteContent();
  return {
    account: site.hubTrades.empty.account,
    view: site.hubTrades.empty.view,
    coming: site.hubTrades.side.coming,
    updates: view === "documents" ? site.hubTradeDocuments.side.updates : site.hubTrades.side.updates,
    filters: site.hubTradeDocuments.empty.filters,
    trade: site.hubTradeDocuments.empty.trade,
    payments: site.hubTradeDocuments.side.payments,
  };
}
