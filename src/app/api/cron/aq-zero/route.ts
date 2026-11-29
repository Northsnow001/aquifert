import { createHash, timingSafeEqual } from "crypto";
import { isAdminUser } from "@/lib/admin-access";
import { openPriceWeek, listPriceWeeks, loadSettings } from "@/lib/aq-zero/store";
import { dataClient } from "@/lib/data/db";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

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
  const { settings, ready } = await loadSettings();
  if (!ready || !settings.enabled || !settings.autoCreateWeek) return Response.json({ ok: true, skipped: true });
  const weekId = await openPriceWeek("cron");
  const db = dataClient();
  let expired = 0;
  if (db) {
    const now = new Date().toISOString();
    const { data } = await db.from("aqz_published_prices").select("id").eq("status", "LIVE").lt("valid_until", now);
    for (const row of data ?? []) {
      await db.from("aqz_published_prices").update({ status: "EXPIRED" }).eq("id", row.id);
      expired += 1;
    }
    const weeks = await listPriceWeeks();
    for (const week of weeks) {
      const deadline = typeof week.deadline_at === "string" ? week.deadline_at : "";
      if (!deadline || deadline > now) continue;
      await db.from("trade_quotes").update({ is_late: true }).eq("kind", "weekly").eq("price_week_id", week.id).gt("received_at", deadline);
    }
  }
  return Response.json({ ok: true, weekId, expired });
}

export const GET = handle;
export const POST = handle;
