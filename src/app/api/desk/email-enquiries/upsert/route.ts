import { NextResponse, type NextRequest } from "next/server";
import { acceptInbound, emailApiGuard } from "@/lib/email-enquiries/api";

export const runtime = "nodejs";

/** Same write as /messages. n8n may call either path. A repeat returns the existing thread. */
export async function POST(req: NextRequest) {
  const denied = emailApiGuard(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, error: "A JSON body is required." }, { status: 400 });
  return acceptInbound(body);
}
