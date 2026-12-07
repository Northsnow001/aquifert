import { getSiteContent } from "@/lib/site-content/store";
import { SiteGlobalProvider } from "@/marketing/lib/site-global";

/** Header, footer and page wording come from Content Management, so this shell is read on each request. */
export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { global } = await getSiteContent();
  return (
    <SiteGlobalProvider value={global}>
      <div className="mkt">{children}</div>
    </SiteGlobalProvider>
  );
}
