/** Browser tab, WhatsApp and social cards for the public site. */
export const SITE_SHARE_TITLE =
  "Aquifert - Knowledge | Fertiliser | Delivered - Informing decision with transparency on your fertiliser sourcing";

/** The line under the title on a WhatsApp or social card. */
export const SITE_SHARE_DESCRIPTION = "Informing decision with transparency on your fertiliser sourcing";

const RETIRED_SHARE = /true landed cost|b2b fertiliz|membership replaces margin|water-soluble fertiliz/i;

/** Older saved share text, so a stored page still shows the current card. */
export function currentShareText(kind: "title" | "description", value: string) {
  if (!RETIRED_SHARE.test(value)) return value;
  return kind === "title" ? SITE_SHARE_TITLE : SITE_SHARE_DESCRIPTION;
}
