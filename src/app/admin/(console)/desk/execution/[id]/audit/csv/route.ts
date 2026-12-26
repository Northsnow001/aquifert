import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { auditCsv } from "@/lib/trade-book/service";
import { openTradeBook } from "@/lib/trade-book/adopt";
import { tradeByRef } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return new Response("Sign in to export the audit trail.", { status: 401 });
  const { id } = await params;
  const book = await openTradeBook();
  const trade = tradeByRef(book, id);
  if (!trade) return new Response("That trade was not found.", { status: 404 });
  const action = new URL(request.url).searchParams.get("action") || "All";
  return new Response(auditCsv(book, trade.id, action), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${trade.ref}-audit.csv"` },
  });
}
