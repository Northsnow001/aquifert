import { getSupabaseBrowser } from "@/marketing/lib/supabase";

/** Password first. When the account has switched email codes on, the password session is dropped and a code is sent to the email on file. */
export async function signInWithPasswordThenOtp(email: string, password: string) {
  const supabase = getSupabaseBrowser();
  const address = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({ email: address, password });
  if (error) throw error;
  if (!data.session || !data.user) throw new Error("No session returned. Confirm your email if required, then try again.");
  if (data.user.user_metadata?.two_factor_email !== true) return { needsCode: false as const, user: data.user };
  const inbox = data.user.email || address;
  const accessToken = data.session.access_token;
  let sendError: Error | null = null;
  try {
    const response = await fetch("/api/auth/email-code", {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({ email: inbox }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) sendError = new Error(body?.message || "The email could not be sent.");
  } catch (err) {
    sendError = err instanceof Error ? err : new Error("The email could not be sent.");
  }
  const signedOut = await supabase.auth.signOut();
  if (sendError) throw sendError;
  if (signedOut.error) throw signedOut.error;
  return { needsCode: true as const, email: inbox };
}

export async function confirmEmailCode(email: string, token: string) {
  const supabase = getSupabaseBrowser();
  const { data, error } = await supabase.auth.verifyOtp({ email, token: token.trim(), type: "email" });
  if (error) throw error;
  if (!data.session || !data.user) throw new Error("That code did not sign you in.");
  return { user: data.user, session: data.session };
}
