"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { deleteInAppAlert, listInAppAlerts, saveInAppAlert, type AlertAudience } from "@/lib/in-app-alerts/store";
import { getSession } from "@/lib/session";

async function requireAdmin() {
  const user = await getSession();
  if (!user || !isAdminUser(user)) redirect("/login");
  return user;
}

const AUDIENCES: AlertAudience[] = ["all", "aq_one", "aq_flow", "aq_zero"];

export async function saveAlertAction(input: {
  id?: string;
  title: string;
  body: string;
  audience: string;
  buttonLabel: string;
  href: string;
  published: boolean;
}) {
  await requireAdmin();
  const title = input.title.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 800);
  const audience = AUDIENCES.includes(input.audience as AlertAudience) ? (input.audience as AlertAudience) : "all";
  if (!title || !body) return { ok: false as const, error: "Write a title and the message." };
  const existing = input.id ? (await listInAppAlerts()).find((item) => item.id === input.id) : null;
  const now = new Date().toISOString();
  await saveInAppAlert({
    id: existing?.id || randomUUID(),
    title,
    body,
    audience,
    buttonLabel: input.buttonLabel.trim().slice(0, 40),
    href: input.href.trim().slice(0, 200),
    published: input.published,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  });
  revalidatePath("/admin/alerts");
  revalidatePath("/hub", "layout");
  return { ok: true as const };
}

export async function deleteAlertAction(id: string) {
  await requireAdmin();
  await deleteInAppAlert(id);
  revalidatePath("/admin/alerts");
  revalidatePath("/hub", "layout");
  return { ok: true as const };
}
