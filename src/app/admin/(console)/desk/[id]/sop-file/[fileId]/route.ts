import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-access";
import { readLibraryFile } from "@/lib/data/files";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getSession } from "@/lib/session";
import { sopOf } from "@/lib/trade-execution/sop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, fileId } = await params;
  const deal = await getDeskDeal(id);
  if (!deal) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const wanted = decodeURIComponent(fileId);
  const version = Object.values(sopOf(deal).versions).flat().find((item) => item.fileId === wanted);
  if (!version) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const bytes = await readLibraryFile({ id: version.fileId, storedName: version.filename });
  if (!bytes) return NextResponse.json({ error: "File missing from storage." }, { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": version.filename.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream",
      "Content-Disposition": `inline; filename="${version.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
