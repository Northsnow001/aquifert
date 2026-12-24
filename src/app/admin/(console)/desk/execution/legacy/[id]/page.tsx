import { notFound, redirect } from "next/navigation";
import { ExecutionWorkspace } from "@/components/admin/trade-execution/workspace";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { tradeFlags } from "@/lib/trade-execution/flags";
import { auditFor, certificatesFor, stepsFor, visibilityFor } from "@/lib/trade-execution/service";
import { dealInExecution } from "@/lib/trade-execution/rules";
import { kycFor } from "@/lib/trade-execution/sop-store";
import { effectiveStep } from "@/lib/trade-execution/tracker";

export const dynamic = "force-dynamic";

export default async function LegacyExecutionDealPage({ params }: { params: Promise<{ id: string }> }) {
  if (!tradeFlags().execution) redirect("/admin/desk");
  const { id } = await params;
  const deal = await getDeskDeal(id);
  if (!deal) notFound();
  const [steps, visibility, certs, audits, kyc] = await Promise.all([stepsFor(deal.id), visibilityFor(deal.id), certificatesFor(deal.id), auditFor(deal.id), kycFor(deal)]);
  const visible = Object.fromEntries(visibility.map((row) => [row.doc_id, row.visible]));
  return <ExecutionWorkspace deal={deal} step={effectiveStep(steps, dealInExecution(deal))} visible={visible} certs={certs} audits={audits} kyc={kyc} />;
}
