import { AlertsBoard } from "@/components/admin/alerts/alerts-board";
import { PageHeader } from "@/components/admin/ui";
import { listInAppAlerts } from "@/lib/in-app-alerts/store";

export const dynamic = "force-dynamic";

export default async function AlertsPage() {
  const alerts = await listInAppAlerts();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="In-app alerts"
        description="Publish a notice or advert. Choose All users, AQ One, AQ Flow or AQ Zero. It keeps appearing on that side of the app until you unpublish it."
      />
      <AlertsBoard alerts={alerts} />
    </div>
  );
}
