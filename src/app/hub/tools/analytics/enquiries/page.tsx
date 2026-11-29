import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Freight enquiries now live on the Freight Board. Keep the old address working. */
export default async function EnquiriesRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value) query.set(key, value);
  }
  const suffix = query.toString();
  redirect(suffix ? `/hub/tools/analytics/board?${suffix}` : "/hub/tools/analytics/board");
}
