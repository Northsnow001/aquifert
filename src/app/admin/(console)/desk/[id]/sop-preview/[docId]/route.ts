import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-access";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getSession } from "@/lib/session";
import { attachmentFor } from "@/lib/trade-execution/sop-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; docId: string }> }) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, docId } = await params;
  const party = new URL(req.url).searchParams.get("party") === "supplier" ? "supplier" : "buyer";
  const deal = await getDeskDeal(id);
  if (!deal) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const file = await attachmentFor(deal, decodeURIComponent(docId), party);
  if ("error" in file) return NextResponse.json({ error: file.error }, { status: 404 });
  return new NextResponse(new Uint8Array(file.content), {
    status: 200,
    headers: {
      "Content-Type": file.contentType || "application/pdf",
      "Content-Disposition": `inline; filename="${file.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
