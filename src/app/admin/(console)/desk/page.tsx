import { DeskShortlistsShell } from "@/components/admin/desk-shortlists/shell";
import { ShortlistBoard } from "@/components/admin/desk-shortlists/list-board";
import { listDeskDeals } from "@/lib/desk-hitl/store";

export const dynamic = "force-dynamic";

export default async function DeskShortlistsPage() {
  const deals = await listDeskDeals();
  const closedCount = deals.filter((deal) => deal.status === "closed").length;
  return (
    <DeskShortlistsShell>
      <ShortlistBoard deals={deals} closedCount={closedCount} />
    </DeskShortlistsShell>
  );
}
