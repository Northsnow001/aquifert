import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-access";
import { readLibraryFile } from "@/lib/data/files";
import { answerFor, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import { ensureAquifertCertificate, intakeFileId, readSupplierOriginal } from "@/lib/desk-hitl/supplier-intake-store";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS = ["coa", "tds", "photos", "firm-offer", "final_coa", "final_tds"] as const;

function mediaType(filename: string, fallback: string) {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  return fallback || "application/octet-stream";
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; offerId: string; kind: string }> }) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, offerId, kind } = await params;
  if (!KINDS.includes(kind as (typeof KINDS)[number])) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const slot = (kind === "firm-offer" ? "firm_offer" : kind) as QualitySlot | "firm_offer" | "final_coa" | "final_tds";
  const deal = await getDeskDeal(id);
  const offer = deal?.offers.find((item) => item.id === offerId);
  const answer = offer ? answerFor(offer, slot) : null;
  if (!deal || !answer || !offer) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const query = new URL(_req.url).searchParams;
  const brand = query.get("brand") === "aquifert" && (slot === "coa" || slot === "tds" || slot === "final_coa" || slot === "final_tds");
  if (brand && (slot === "coa" || slot === "tds" || slot === "final_coa" || slot === "final_tds")) {
    const copy = await ensureAquifertCertificate(deal, offer, slot);
    if (!copy) return NextResponse.json({ error: "File missing from storage." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    const name = slot === "final_coa" ? "aquifert-FINAL_COA.pdf" : slot === "final_tds" ? "aquifert-FINAL_TDS.pdf" : `aquifert-${slot === "coa" ? "COA" : "TDS"}.pdf`;
    return new NextResponse(new Uint8Array(copy), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${query.get("download") === "1" ? "attachment" : "inline"}; filename="${name}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  const photoId = slot === "photos" ? query.get("file") : "";
  const photo = photoId ? offer.documents?.photos?.find((item) => item.fileId === photoId) : null;
  const original = !photoId && (slot === "coa" || slot === "tds" || slot === "final_coa" || slot === "final_tds") ? await readSupplierOriginal(deal, offer, slot) : null;
  const storageId = photoId || intakeFileId(offerId, slot);
  const filename = original?.filename || photo?.filename || answer.filename;
  const bytes = original?.bytes || (await readLibraryFile({ id: storageId, storedName: photo?.filename || answer.filename }));
  if (!bytes) return NextResponse.json({ error: "File missing from storage." }, { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": mediaType(filename, original?.contentType || answer.contentType),
      "Content-Disposition": `${query.get("download") === "1" ? "attachment" : "inline"}; filename="${filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
