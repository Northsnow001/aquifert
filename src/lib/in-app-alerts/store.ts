import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import type { Plan } from "@/lib/session-shared";

export type AlertAudience = "all" | "aq_one" | "aq_flow" | "aq_zero";

export type InAppAlert = {
  id: string;
  title: string;
  body: string;
  audience: AlertAudience;
  buttonLabel: string;
  href: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

function alertsOf(raw: unknown): InAppAlert[] {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { alerts?: unknown }).alerts)) return [];
  return (raw as { alerts: InAppAlert[] }).alerts;
}

export async function listInAppAlerts() {
  return alertsOf(await readDocument("in-app-alerts"));
}

export function alertMatches(alert: InAppAlert, plan: Plan, access: { analytics: boolean; zero: boolean }) {
  if (!alert.published) return false;
  if (alert.audience === "all") return true;
  if (alert.audience === "aq_one") return plan === "core" && !access.analytics && !access.zero;
  if (alert.audience === "aq_flow") return plan === "growth" || access.analytics;
  return plan === "enterprise" || access.zero;
}

export async function alertsForMember(plan: Plan, access: { analytics: boolean; zero: boolean }) {
  return (await listInAppAlerts()).filter((alert) => alertMatches(alert, plan, access));
}

export async function saveInAppAlert(alert: InAppAlert) {
  await updateDocument("in-app-alerts", (raw) => {
    const alerts = [alert, ...alertsOf(raw).filter((item) => item.id !== alert.id)].slice(0, 40);
    return { alerts };
  });
  return alert;
}

export async function deleteInAppAlert(id: string) {
  await updateDocument("in-app-alerts", (raw) => ({ alerts: alertsOf(raw).filter((item) => item.id !== id) }));
}
