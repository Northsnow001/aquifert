import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-access";
import { readLibraryFile } from "@/lib/data/files";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; docId: string }> }) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, docId } = await params;
  const deal = await getDeskDeal(id);
  const file = deal?.aquifertCopies?.find((item) => item.docId === decodeURIComponent(docId));
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const bytes = await readLibraryFile({ id: file.fileId, storedName: file.filename });
  if (!bytes) return NextResponse.json({ error: "File missing from storage." }, { status: 404 });
  const download = new URL(req.url).searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${file.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
