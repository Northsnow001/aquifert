import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-access";
import { readLibraryFile } from "@/lib/data/files";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

function mediaType(filename: string) {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  return "application/octet-stream";
}

export async function GET(req: Request) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const query = new URL(req.url).searchParams;
  const id = query.get("id")?.trim() ?? "";
  const name = query.get("name")?.trim() ?? "";
  if (!id || !name) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const bytes = await readLibraryFile({ id, storedName: name });
  if (!bytes) return NextResponse.json({ error: "File missing from storage." }, { status: 404 });
  const download = query.get("download") === "1";
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": mediaType(name),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
