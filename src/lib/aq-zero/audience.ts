/** The new AQ Zero hub and admin tools. Everyone else keeps the existing plan page. */
const AQ_ZERO_PREVIEW_EMAILS = new Set(["ayodeji.ogunmola09@gmail.com", "kaytoba49@gmail.com"]);

export function canPreviewAqZero(email: string | null | undefined) {
  return Boolean(email && AQ_ZERO_PREVIEW_EMAILS.has(email.trim().toLowerCase()));
}
