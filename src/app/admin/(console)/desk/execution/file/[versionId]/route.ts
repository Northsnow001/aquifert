import { isAdminUser } from "@/lib/admin-access";
import { readLibraryFile } from "@/lib/data/files";
import { getSession } from "@/lib/session";
import { readTradeBook } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ versionId: string }> }) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return new Response("Sign in to open this file.", { status: 401 });
  const { versionId } = await params;
  const book = await readTradeBook();
  const version = book.versions.find((row) => row.id === versionId);
  if (!version) return new Response("That file was not found.", { status: 404 });
  const bytes = await readLibraryFile({ id: version.storageId, storedName: version.fileName });
  if (!bytes) return new Response("That file is missing.", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": version.mime || "application/pdf",
      "content-disposition": `${new URL(request.url).searchParams.get("download") ? "attachment" : "inline"}; filename="${version.fileName}"`,
      "cache-control": "private, max-age=60",
    },
  });
}
