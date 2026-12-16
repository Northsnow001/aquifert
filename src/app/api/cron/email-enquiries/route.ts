import { createHash, timingSafeEqual } from "crypto";
import { isAdminUser } from "@/lib/admin-access";
import { checkEnquiryMailbox } from "@/lib/email-enquiries/mailbox";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const digest = (value: string) => createHash("sha256").update(value).digest();

function authorised(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return given.length > 0 && given.length === secret.length && timingSafeEqual(digest(given), digest(secret));
}

async function handle(request: Request) {
  if (!authorised(request)) {
    const user = await getSession();
    if (!user || !isAdminUser(user)) return Response.json({ ok: false }, { status: 401 });
  }
  const result = await checkEnquiryMailbox();
  return Response.json({ ok: result.ok, imported: result.imported });
}

export const GET = handle;
export const POST = handle;
