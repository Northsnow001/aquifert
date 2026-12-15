import { NextResponse, type NextRequest } from "next/server";
import { emailApiGuard, lookupThreads } from "@/lib/email-enquiries/api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const denied = emailApiGuard(req);
  if (denied) return denied;
  const email = req.nextUrl.searchParams.get("email") ?? "";
  const reference = req.nextUrl.searchParams.get("reference") ?? "";
  if (!email && !reference) return NextResponse.json({ ok: false, error: "Provide an email or a reference." }, { status: 400 });
  return NextResponse.json({ ok: true, threads: await lookupThreads(email, reference) });
}
