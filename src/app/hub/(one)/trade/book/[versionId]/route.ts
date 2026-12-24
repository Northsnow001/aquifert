import { isAdminUser } from "@/lib/admin-access";
import { readLibraryFile } from "@/lib/data/files";
import { getSession } from "@/lib/session";
import { bookAudience } from "@/lib/trade-book/portal";
import { portalVersion } from "@/lib/trade-book/rules";
import { readTradeBook } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ versionId: string }> }) {
  const user = await getSession();
  if (!user) return new Response("Sign in to open this document.", { status: 401 });
  const { versionId } = await params;
  const book = await readTradeBook();
  const version = book.versions.find((row) => row.id === versionId);
  const doc = version ? book.documents.find((item) => item.id === version.documentId && !item.removedAt) : null;
  const trade = doc ? book.trades.find((item) => item.id === doc.tradeId) : null;
  if (!version || !doc || !trade || !doc.clientVisible) return new Response("That document is not on your trade.", { status: 404 });
  const audience = bookAudience(trade, user.email, isAdminUser(user), new URL(request.url).searchParams.get("as") || undefined);
  if (!audience || audience !== doc.clientAudience) return new Response("That document is not on your trade.", { status: 404 });
  const allowed = portalVersion(book, doc);
  if (!allowed || allowed.id !== version.id) return new Response("That document is not on your trade.", { status: 404 });
  const bytes = await readLibraryFile({ id: version.storageId, storedName: version.fileName });
  if (!bytes) return new Response("That file is missing.", { status: 404 });
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": version.mime || "application/pdf",
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${version.fileName}"`,
      "cache-control": "private, max-age=60",
    },
  });
}
