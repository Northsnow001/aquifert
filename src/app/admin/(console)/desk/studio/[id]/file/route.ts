import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-access";
import { readStudioPdf, readStudioSource } from "@/lib/document-studio/session";
import { getStudioSession } from "@/lib/document-studio/store";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const session = await getStudioSession(id);
  if (!session) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const query = new URL(req.url).searchParams;
  const download = query.get("download") === "1";
  if (query.get("side") === "original") {
    const bytes = await readStudioSource(session);
    if (!bytes) return NextResponse.json({ error: "File missing from storage." }, { status: 404 });
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": session.contentType || "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${session.filename.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  const latest = session.versions.reduce((top, item) => Math.max(top, item.n), 0) || 1;
  const version = download ? latest : Number(query.get("v") || latest);
  const bytes = await readStudioPdf(session, version);
  if (!bytes) return NextResponse.json({ error: "File missing from storage." }, { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="aquifert-${session.kind}-v${version}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
