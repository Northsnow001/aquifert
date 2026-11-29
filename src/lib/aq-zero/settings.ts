import { AQZ_QUESTIONS, aqzQuestions, type AqzQuestion } from "@/lib/aq-zero/questions";

export type AqzSettings = {
  enabled: boolean;
  currency: string;
  priceAlertPercent: number;
  timeZone: string;
  requestTime: string;
  deadlineTime: string;
  publishTime: string;
  validTime: string;
  autoCreateWeek: boolean;
  twoPersonPublish: boolean;
  firmOfferReplyHours: number;
  updateDays: string[];
  updateTime: string;
  updateReminderHours: number;
  firmOfferTerms: string;
  defaultMinOrderT: number | null;
  planPriceLabel: string;
  annualPriceLabel: string;
  questions: AqzQuestion[];
  wechatRequest: string;
  wechatReminder: string;
  /** Option lists for the welcome pop-up. An empty list keeps the built-in choices. */
  welcomeOptions: Record<string, string[]>;
};

export const AQZ_DEFAULTS: AqzSettings = {
  enabled: true,
  currency: "USD",
  priceAlertPercent: 15,
  timeZone: "Europe/London",
  requestTime: "09:00",
  deadlineTime: "17:00",
  publishTime: "08:00",
  validTime: "17:00",
  autoCreateWeek: true,
  twoPersonPublish: false,
  firmOfferReplyHours: 48,
  updateDays: ["Tuesday", "Thursday"],
  updateTime: "09:00",
  updateReminderHours: 24,
  firmOfferTerms: "",
  defaultMinOrderT: null,
  planPriceLabel: "",
  annualPriceLabel: "",
  questions: AQZ_QUESTIONS,
  wechatRequest: "Please send this week's prices for the products below. For each product include price, currency, basis (FOB, CFR, CIF, FCA or DAP), port or location, minimum and maximum quantity in tonnes, packing, loading window and how long the offer is valid. Reference: {reference}.",
  wechatReminder: "A reminder to send this week's prices before {deadline}. Reference: {reference}.",
  welcomeOptions: {},
};

function text(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function bool(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function num(value: unknown, fallback: number) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function mergeSettings(raw: unknown): AqzSettings {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    enabled: bool(row.enabled, AQZ_DEFAULTS.enabled),
    currency: text(row.currency, AQZ_DEFAULTS.currency).toUpperCase(),
    priceAlertPercent: num(row.priceAlertPercent, AQZ_DEFAULTS.priceAlertPercent),
    timeZone: text(row.timeZone, AQZ_DEFAULTS.timeZone),
    requestTime: text(row.requestTime, AQZ_DEFAULTS.requestTime),
    deadlineTime: text(row.deadlineTime, AQZ_DEFAULTS.deadlineTime),
    publishTime: text(row.publishTime, AQZ_DEFAULTS.publishTime),
    validTime: text(row.validTime, AQZ_DEFAULTS.validTime),
    autoCreateWeek: bool(row.autoCreateWeek, AQZ_DEFAULTS.autoCreateWeek),
    twoPersonPublish: bool(row.twoPersonPublish, AQZ_DEFAULTS.twoPersonPublish),
    firmOfferReplyHours: num(row.firmOfferReplyHours, AQZ_DEFAULTS.firmOfferReplyHours),
    updateDays: Array.isArray(row.updateDays) && row.updateDays.length ? row.updateDays.map(String) : AQZ_DEFAULTS.updateDays,
    updateTime: text(row.updateTime, AQZ_DEFAULTS.updateTime),
    updateReminderHours: num(row.updateReminderHours, AQZ_DEFAULTS.updateReminderHours),
    firmOfferTerms: typeof row.firmOfferTerms === "string" ? row.firmOfferTerms : "",
    defaultMinOrderT: row.defaultMinOrderT == null || row.defaultMinOrderT === "" ? null : num(row.defaultMinOrderT, 0),
    planPriceLabel: typeof row.planPriceLabel === "string" ? row.planPriceLabel : "",
    annualPriceLabel: typeof row.annualPriceLabel === "string" ? row.annualPriceLabel : "",
    questions: aqzQuestions(row.questions),
    wechatRequest: text(row.wechatRequest, AQZ_DEFAULTS.wechatRequest),
    wechatReminder: text(row.wechatReminder, AQZ_DEFAULTS.wechatReminder),
    welcomeOptions: welcomeOptions(row.welcomeOptions),
  };
}

function welcomeOptions(raw: unknown) {
  if (!raw || typeof raw !== "object") return {};
  const options: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const items = value.map(String).map((item) => item.trim()).filter(Boolean);
    if (items.length) options[key] = items;
  }
  return options;
}

export function envAllowsAqZero(env: Record<string, string | undefined> = process.env) {
  const raw = env.AQ_ZERO_ENABLED?.trim().toLowerCase();
  return raw !== "0" && raw !== "false" && raw !== "off";
}
