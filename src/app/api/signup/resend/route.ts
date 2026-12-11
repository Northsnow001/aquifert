import { NextResponse } from "next/server";
import { checkSignupAddress } from "@/app/(auth)/signup-check";
import { EMAIL_PATTERN } from "@/lib/desk-settings/email-rules";
import { findAuthUserByEmail, sendBrandedSignInCode } from "@/lib/email/sign-in-code";
import { friendlyAuthError } from "@/marketing/lib/auth-errors";
import { createAdminClient } from "@/lib/supabase/admin";

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Resends the verification code. A confirmed address gets Aquifert's branded code, never Supabase's sign-in link. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter your email again." }, { status: 400 });
  }
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const email = text(raw.email, 320).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) return NextResponse.json({ message: "Enter a valid email address." }, { status: 400 });

  const allowed = await checkSignupAddress(email);
  if (!allowed.ok) return NextResponse.json({ message: allowed.message }, { status: 400 });

  const db = createAdminClient();
  if (!db) return NextResponse.json({ message: "The email could not be sent. The server is missing SUPABASE_SERVICE_ROLE_KEY." }, { status: 400 });

  const found = await findAuthUserByEmail(db, email);
  if (found.error || !found.user) {
    return NextResponse.json({ message: found.error ? friendlyAuthError(found.error, "signup") : "Start sign-up again, then request a new code." }, { status: 400 });
  }

  if (found.user.email_confirmed_at) {
    const name = text(raw.name, 120) || (typeof found.user.user_metadata?.name === "string" ? found.user.user_metadata.name : "");
    const sent = await sendBrandedSignInCode(email, name);
    if (!sent.ok) return NextResponse.json({ message: sent.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const metadata = {
    name: text(raw.name, 120),
    company: text(raw.company, 160),
    country: text(raw.country, 80),
    phone: text(raw.phone, 32),
  };
  const emailSend = await db.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, data: Object.fromEntries(Object.entries(metadata).filter(([, value]) => value)) },
  });
  if (emailSend.error) {
    return NextResponse.json({ message: friendlyAuthError(emailSend.error.message, "signup") }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
