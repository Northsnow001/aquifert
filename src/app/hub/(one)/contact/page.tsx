import { ContactBoard } from "@/components/hub/contact-board";
import { getSession } from "@/lib/session";
import { getSiteContent } from "@/lib/site-content/store";

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string | string[] }> }) {
  const [user, { topic }, site] = await Promise.all([getSession(), searchParams, getSiteContent()]);
  const about = (Array.isArray(topic) ? topic[0] : (topic ?? "")).replace(/[^\p{L}\p{N} &'(),./-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const page = site.hubContact;
  return (
    <ContactBoard
      name={user?.name ?? ""}
      email={user?.email ?? ""}
      topic={about}
      eyebrow={page.heading.eyebrow}
      title={page.heading.title}
      intro={page.heading.description}
      tip={page.heading.tip}
      channels={page.channels}
      form={page.form}
    />
  );
}
