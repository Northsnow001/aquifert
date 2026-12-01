import { WeekCycle } from "@/components/aq-zero/admin/week-cycle";
import { SettingsBoard, settingsDraft } from "@/components/aq-zero/admin/settings-board";
import { AdminPageIntro } from "@/components/aq-zero-design/features/admin/AdminPageIntro";
import { loadSettings } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

export default async function AqZeroSettingsPage() {
  const { settings } = await loadSettings();
  return (
    <>
      <AdminPageIntro title="Settings" description="Schedule, currency, firm-offer terms and the welcome questions. Prices and terms are not hard-coded." />
      <WeekCycle focus="open" />
      <SettingsBoard draft={settingsDraft(settings)} />
    </>
  );
}
