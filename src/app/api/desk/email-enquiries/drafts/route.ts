import { NextResponse, type NextRequest } from "next/server";
import { acceptDraft, emailApiGuard } from "@/lib/email-enquiries/api";

export const runtime = "nodejs";

/** n8n submits an AI reply. Approval mode, a price, human mode, and the kill switch all hold it. */
export async function POST(req: NextRequest) {
  const denied = emailApiGuard(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, error: "A JSON body is required." }, { status: 400 });
  return acceptDraft(body);
}
