/** AQ Zero admin tools and the admin subscriber view. Paying members keep their own access. */
const AQ_ZERO_ADMIN_EMAILS = new Set(["kaytoba49@gmail.com", "deji.ogunmola09@gmail.com"]);

export function canPreviewAqZero(user: { email?: string | null; admin?: boolean } | string | null | undefined) {
  const email = typeof user === "string" ? user : user?.email;
  return Boolean(email && AQ_ZERO_ADMIN_EMAILS.has(email.trim().toLowerCase()));
}
