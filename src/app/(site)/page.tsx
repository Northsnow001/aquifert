import { siteMetadata } from "@/lib/site-content/metadata";
import { getSiteContent } from "@/lib/site-content/store";
import Landing from "@/marketing/pages/Landing";

export async function generateMetadata() {
  return siteMetadata("home");
}

export default async function HomePage() {
  const { home } = await getSiteContent();
  return <Landing content={home} />;
}
