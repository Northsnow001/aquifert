import { NextResponse, type NextRequest } from "next/server";
import { acceptInbound, emailApiGuard } from "@/lib/email-enquiries/api";

export const runtime = "nodejs";

/** n8n stores a mirrored buyer email. A repeat of the same key returns the existing thread. */
export async function POST(req: NextRequest) {
  const denied = emailApiGuard(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, error: "A JSON body is required." }, { status: 400 });
  return acceptInbound(body);
}
