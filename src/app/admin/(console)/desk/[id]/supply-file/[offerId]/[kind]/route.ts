import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-access";
import { readLibraryFile } from "@/lib/data/files";
import { answerFor, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import { intakeFileId } from "@/lib/desk-hitl/supplier-intake-store";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

const KINDS = ["coa", "tds", "photos", "firm-offer"] as const;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; offerId: string; kind: string }> }) {
  const user = await getSession();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, offerId, kind } = await params;
  if (!KINDS.includes(kind as (typeof KINDS)[number])) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const slot = (kind === "firm-offer" ? "firm_offer" : kind) as QualitySlot | "firm_offer";
  const deal = await getDeskDeal(id);
  const offer = deal?.offers.find((item) => item.id === offerId);
  const answer = offer ? answerFor(offer, slot) : null;
  if (!answer) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const bytes = await readLibraryFile({ id: intakeFileId(offerId, slot), storedName: answer.filename });
  if (!bytes) return NextResponse.json({ error: "File missing from storage." }, { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": answer.contentType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${answer.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=60",
    },
  });
}
