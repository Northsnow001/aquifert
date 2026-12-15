"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteMemberAccount } from "@/lib/account/delete-member";
import { isAdminUser, isAllowlistedAdminEmail } from "@/lib/admin-access";
import { EMAIL_PATTERN } from "@/lib/desk-settings/email-rules";
import { inviteMember, setMemberAdmin, setMemberPlan } from "@/lib/members";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Plan } from "@/lib/session-shared";
import { getSession } from "@/lib/session";

async function requireAdmin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user;
}

export async function deleteMemberAction(input: { userId: string }): Promise<{ ok: true } | { ok: false; message: string }> {
  const actor = await requireAdmin();
  const userId = String(input.userId ?? "").trim();
  if (!userId) return { ok: false, message: "Choose a member." };
  if (userId === actor.id) return { ok: false, message: "You cannot delete the account you are signed in with." };

  const db = createAdminClient();
  if (!db) return { ok: false, message: "Account deletion needs the Supabase service key on the server." };
  const { data, error } = await db.auth.admin.getUserById(userId);
  const target = data.user;
  if (error || !target?.email) return { ok: false, message: error?.message || "That account was not found." };
  const email = target.email.toLowerCase();
  if (isAllowlistedAdminEmail(email)) return { ok: false, message: "A built-in admin account cannot be deleted here." };
  if (target.app_metadata?.role === "admin") return { ok: false, message: "Remove admin access before deleting this account." };

  try {
    await deleteMemberAccount(userId, email);
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "The account could not be deleted. Try again in a moment." };
  }
  revalidatePath("/admin/members");
  revalidatePath("/admin/banned");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function setMemberAdminAction(input: { userId: string; admin: boolean }): Promise<{ ok: true } | { ok: false; message: string }> {
  const actor = await requireAdmin();
  const userId = String(input.userId ?? "").trim();
  if (!userId) return { ok: false, message: "Choose a member." };
  const result = await setMemberAdmin({ userId, admin: Boolean(input.admin), actorId: actor.id });
  if (!result.ok) return result;
  revalidatePath("/admin/members");
  revalidatePath("/admin", "layout");
  revalidatePath("/hub", "layout");
  return { ok: true };
}

const PLANS: Plan[] = ["core", "growth", "enterprise"];

export async function setMemberPlanAction(input: { userId: string; plan: string }): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  const userId = String(input.userId ?? "").trim();
  const plan = PLANS.includes(input.plan as Plan) ? (input.plan as Plan) : null;
  if (!plan) return { ok: false, message: "Choose AQ ONE, AQ Flow or AQ ZERO." };
  const result = await setMemberPlan({ userId, plan });
  if (!result.ok) return result;
  if (plan !== "core") {
    try {
      const { savePrefs } = await import("@/lib/aq-modules/members");
      await savePrefs({ id: userId, email: result.email }, { onboardingDone: true });
    } catch {
      // The plan is already on the account. The questionnaire can be skipped on the next save.
    }
  }
  revalidatePath("/admin/members");
  revalidatePath("/hub", "layout");
  return { ok: true };
}

export async function inviteMemberAction(input: {
  email: string;
  name: string;
  company: string;
  country: string;
  phone?: string;
  plan?: string;
  admin: boolean;
}): Promise<{ ok: true; email: string } | { ok: false; message: string }> {
  await requireAdmin();
  const email = String(input.email ?? "").trim().toLowerCase();
  const name = String(input.name ?? "").trim();
  const company = String(input.company ?? "").trim();
  const country = String(input.country ?? "").trim();
  const phone = String(input.phone ?? "").trim();
  const plan = PLANS.includes(input.plan as Plan) ? (input.plan as Plan) : "core";

  if (!EMAIL_PATTERN.test(email)) return { ok: false, message: "Enter a valid email address." };
  if (name.length < 2) return { ok: false, message: "Enter the person's full name." };
  if (!company) return { ok: false, message: "Enter their company." };
  if (!country) return { ok: false, message: "Enter their country." };

  const result = await inviteMember({
    email,
    name,
    company,
    country,
    phone: phone || undefined,
    plan,
    admin: Boolean(input.admin),
  });
  if (!result.ok) return result;
  revalidatePath("/admin/members");
  revalidatePath("/admin", "layout");
  return result;
}
