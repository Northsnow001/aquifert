import { NextResponse, type NextRequest } from "next/server";
import { deskHitlAuthorized } from "@/lib/desk-hitl/n8n-auth";
import { recordWhatsAppLine } from "@/lib/trade/store";

export const runtime = "nodejs";

/**
 * n8n workflow 6, after a buyer WhatsApp is sent.
 * POST { phone, body, direction?, sid? }. The buyer chat reads these lines.
 */
export async function POST(req: NextRequest) {
  if (!deskHitlAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const text = typeof body?.body === "string" ? body.body : typeof body?.text === "string" ? body.text : "";
  const phone = typeof body?.phone === "string" ? body.phone : typeof body?.to === "string" ? body.to : "";
  const direction = body?.direction === "in" ? "in" : "out";
  const result = await recordWhatsAppLine({
    phone,
    direction,
    body: text,
    sid: typeof body?.sid === "string" ? body.sid : "",
    at: typeof body?.at === "string" ? body.at : undefined,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, skipped: result.skipped });
}
