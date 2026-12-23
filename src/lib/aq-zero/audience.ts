import { isAdminUser } from "@/lib/admin-access";

/** AQ Zero desk tools and the subscriber view are open to every admin. */
export function canPreviewAqZero(user: { email?: string | null; admin?: boolean } | string | null | undefined) {
  if (!user) return false;
  if (typeof user === "string") return isAdminUser({ email: user });
  if (!user.email) return Boolean(user.admin);
  return isAdminUser({ email: user.email, admin: user.admin });
}
