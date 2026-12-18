import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-access";
import { readLibraryFile } from "@/lib/data/files";
import { getSession } from "@/lib/session";
import { certificatesFor } from "@/lib/trade-execution/service";
import { tradeFlags } from "@/lib/trade-execution/flags";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; type: string }> }) {
  if (!tradeFlags().execution) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const user = await getSession();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { id, type } = await params;
  const cert = type.toUpperCase();
  if (cert !== "COA" && cert !== "COO" && cert !== "TDS" && cert !== "FINAL_COA" && cert !== "FINAL_TDS") return NextResponse.json({ error: "Not found." }, { status: 404 });
  const row = (await certificatesFor(id)).find((item) => item.cert_type === cert);
  const copy = new URL(request.url).searchParams.get("copy") === "1";
  const name = copy ? row?.copy_path : row?.original_path;
  if (!name) return NextResponse.json({ error: "That file is not on the desk yet." }, { status: 404 });
  const bytes = await readLibraryFile({ id: `${copy ? "cert-copy" : "cert-original"}-${id}-${cert}`, storedName: name });
  if (!bytes) return NextResponse.json({ error: "That file is not on the desk yet." }, { status: 404 });
  const pdf = name.toLowerCase().endsWith(".pdf") || copy;
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": pdf ? "application/pdf" : "application/octet-stream",
      "Content-Disposition": `${copy ? "inline" : "attachment"}; filename="${name.replaceAll('"', "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
