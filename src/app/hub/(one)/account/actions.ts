"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { deletionConfirmed } from "@/lib/account/confirm";
import { deleteMemberAccount } from "@/lib/account/delete-member";
import { ACTIVITY_COOKIE } from "@/lib/idle-timeout";
import { DEMO_COOKIE, getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type DeleteState = { error?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function endSession() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  const jar = await cookies();
  jar.delete(DEMO_COOKIE);
  jar.delete(ACTIVITY_COOKIE);
}

/** Permanently removes the signed-in member's login. The email they type must match the session. */
export async function deleteAccount(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const user = await getSession();
  if (!user) redirect("/login?redirect_to=/hub/account/profile");
  const typed = String(form.get("email") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const phrase = String(form.get("phrase") ?? "");
  if (!deletionConfirmed(typed, user.email, confirm, phrase)) {
    return { error: "Type the email on this account, type DELETE, and tick the confirmation box." };
  }
  if (UUID.test(user.id)) {
    try {
      await deleteMemberAccount(user.id, user.email);
    } catch (error) {
      return { error: error instanceof Error ? error.message : "The account could not be deleted. Try again in a moment." };
    }
  }
  await endSession();
  redirect("/login?account=deleted");
}
