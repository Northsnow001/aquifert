import { brandedHtml, brandedText, escapeHtml, firstName, inline, type EmailBlock } from "@/lib/email/brand";
import { plainText } from "@/lib/content-types";
import { hubPathFor, SHARE_SITE, type ShareKind } from "@/lib/share-links";

const ORDER_URL = "https://www.aquifert.com";

export const WEEKLY_REPORT_TITLE = "aquifert weekly report";

export function distributeEmail(input: {
  kind: ShareKind;
  key: string;
  subject: string;
  body: string;
  name: string;
  deskEmail?: string;
}) {
  const first = firstName(input.name) || "there";
  const read = `${SHARE_SITE}${hubPathFor(input.kind, input.key)}`;
  const label = input.kind === "telex" ? "Telex" : "AQ View";
  const subject = input.subject.trim() || WEEKLY_REPORT_TITLE;
  const blocks: EmailBlock[] = [
    { kind: "text", html: inline(`Hi ${first},`) },
    ...articleBlocks(input.body),
    { kind: "button", label: `Read this ${label}`, href: read },
    {
      kind: "text",
      html: `<a href="${ORDER_URL}" style="color:#16304D; font-weight:bold;">To order fertiliser, go to www.aquifert.com</a>`,
    },
    {
      kind: "text",
      html: `<a href="${ORDER_URL}" style="color:#16304D; font-weight:bold;">Join us at www.aquifert.com</a>`,
    },
  ];
  const email = {
    title: subject,
    preheader: plainText(input.body).slice(0, 140) || subject,
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: WEEKLY_REPORT_TITLE,
    heading: subject,
    blocks,
    footerNote: "You are receiving this because you are an Aquifert buyer.",
    deskEmail: input.deskEmail,
  };
  return { subject, html: brandedHtml(email), text: brandedText(email) };
}

function articleBlocks(markdown: string): EmailBlock[] {
  const parts = markdown.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).slice(0, 40);
  if (!parts.length) return [{ kind: "text", html: "The full note is on Aquifert." }];
  return parts.map((part) => {
    const heading = part.match(/^#{1,3}\s+(.+)$/);
    if (heading) return { kind: "text", html: `<strong>${escapeHtml(heading[1])}</strong>` };
    return { kind: "text", html: inline(part.replace(/^[-*]\s+/gm, "• ")) };
  });
}
