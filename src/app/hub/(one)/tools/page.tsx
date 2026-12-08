import { ToolsBoard } from "@/components/tools/tools-board";
import { getHubAccess } from "@/lib/aq-modules/access";
import { getHubContent } from "@/lib/hub-content";
import { sanitizeRichText } from "@/lib/sanitize";
import { getSiteContent } from "@/lib/site-content/store";

export const dynamic = "force-dynamic";

export default async function ToolsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const [{ user, admin }, { toolsCommentary }, { view }, site] = await Promise.all([getHubAccess(), getHubContent(), searchParams, getSiteContent()]);
  return <ToolsBoard commentaryHtml={sanitizeRichText(toolsCommentary.html)} mapLocked={!admin && user.plan === "core"} plan={user.plan} view={view} title={site.hubTools.heading.title} copy={site.hubTools} />;
}
