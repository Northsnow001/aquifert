import type { Plan } from "@/lib/session-shared";

/** Stored on the auth user when an admin sets the plan from All members. */
export const ASSIGNED_PLAN = "assigned_plan";

export function assignedPlanFromMetadata(meta: unknown): Plan | null {
  if (!meta || typeof meta !== "object") return null;
  const value = (meta as Record<string, unknown>)[ASSIGNED_PLAN];
  return value === "core" || value === "growth" || value === "enterprise" ? value : null;
}

/** An admin choice stays in place when Stripe rewrites the profile. */
export function planKeptByAdmin(stripePlan: Plan, assigned: Plan | null): Plan {
  return assigned ?? stripePlan;
}
