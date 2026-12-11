import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { sendBrandedSignInCode } from "@/lib/email/sign-in-code";

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/**
 * Sends the branded code after a password has already been accepted and email codes are on.
 * The caller must present that fresh session. Supabase is not asked to send its own sign-in email.
 */
export async function POST(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token) return NextResponse.json({ message: "Sign in again before requesting a code." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter your email again." }, { status: 400 });
  }
  const email = text(body && typeof body === "object" ? (body as { email?: unknown }).email : "", 320).toLowerCase();
  if (!email) return NextResponse.json({ message: "Enter your email again." }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ message: "Sign-in is not configured yet." }, { status: 500 });

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.getUser(token);
  const user = data.user;
  if (error || !user?.email) return NextResponse.json({ message: "Sign in again before requesting a code." }, { status: 401 });
  if (user.email.toLowerCase() !== email) return NextResponse.json({ message: "Sign in again before requesting a code." }, { status: 401 });
  if (user.user_metadata?.two_factor_email !== true) {
    return NextResponse.json({ message: "Sign-in is username and password only." }, { status: 403 });
  }

  const name = typeof user.user_metadata?.name === "string" ? user.user_metadata.name : "";
  const sent = await sendBrandedSignInCode(email, name);
  if (!sent.ok) return NextResponse.json({ message: sent.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
