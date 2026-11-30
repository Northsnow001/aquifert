import { listDeskDeals } from "@/lib/desk-hitl/store";
import { dealInExecution } from "@/lib/trade-execution/rules";
import { acceptIntoExecution } from "@/lib/trade-execution/service";

/** Records step 1 for trades the buyer has already accepted. Safe to run again. */
const deals = await listDeskDeals();
let recorded = 0;
for (const deal of deals) {
  if (!dealInExecution(deal)) continue;
  const result = await acceptIntoExecution(deal, "backfill", { notify: false });
  if ("ok" in result) recorded += 1;
}
console.log(`Recorded ${recorded} trades already in execution.`);
