import type { Metadata } from "next";
import { ZeroRegisterDialog } from "@/components/hub/zero-panel";
import { getHubAccess } from "@/lib/aq-modules/access";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { getSiteContent } from "@/lib/site-content/store";
import { findZeroRegistration } from "@/lib/zero-interest";
import { isZeroProgramme, zeroSummary, type ZeroProgrammeId } from "@/lib/zero-types";

export const metadata: Metadata = { title: "Join the waitlist" };
export const dynamic = "force-dynamic";

export default async function JoinWaitlistPage({ searchParams }: { searchParams: Promise<{ programme?: string }> }) {
  const { programme } = await searchParams;
  const { user } = await getHubAccess();
  const [registration, settings, content] = await Promise.all([
    findZeroRegistration(user).catch(() => null),
    getDeskSettings(),
    getSiteContent(),
  ]);
  const savedProgramme = registration?.programme;
  const initial: ZeroProgrammeId = isZeroProgramme(programme) ? programme : isZeroProgramme(savedProgramme) ? savedProgramme : "analytics";

  return (
    <div className="mx-auto w-full max-w-[540px] py-6">
      <ZeroRegisterDialog
        embedded
        initial={initial}
        name={user.name}
        email={user.email}
        last={registration ? zeroSummary(registration) : null}
        success={settings.zero.success}
        copy={content.hubOrder.waitlist}
      />
    </div>
  );
}
