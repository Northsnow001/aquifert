import { NextResponse, type NextRequest } from "next/server";
import { acceptHandover, emailApiGuard } from "@/lib/email-enquiries/api";

export const runtime = "nodejs";

/** Hands a complete thread to the existing buyer-enquiry path. An unknown sender is not filed as a trade. */
export async function POST(req: NextRequest) {
  const denied = emailApiGuard(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, error: "A JSON body is required." }, { status: 400 });
  return acceptHandover(body);
}
