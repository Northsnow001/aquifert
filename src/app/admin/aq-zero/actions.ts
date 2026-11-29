"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/admin-access";
import { canPreviewAqZero } from "@/lib/aq-zero/audience";
import { toMinor } from "@/lib/aq-zero/money";
import { COST_KINDS } from "@/lib/aq-zero/rules";
import { saveSettings, addManualQuote, loadSettings, openPriceWeek, publishDraft, publishWeek, reviewQuote, sendWeeklyRequest, setProductAqZero } from "@/lib/aq-zero/store";
import { getSession } from "@/lib/session";

async function actor() {
  const user = await getSession();
  if (!user || !isAdminUser(user) || !canPreviewAqZero(user.email)) redirect("/admin");
  return user.id;
}

function refresh(path: string) {
  revalidatePath(path);
  revalidatePath("/admin/aq-zero");
}

export async function openWeekAction() {
  const id = await actor();
  await openPriceWeek(id);
  refresh("/admin/aq-zero/weeks");
}

export async function sendRequestAction(formData: FormData) {
  const id = await actor();
  const weekId = String(formData.get("weekId") ?? "");
  await sendWeeklyRequest(id, weekId);
  refresh("/admin/aq-zero/weeks");
}

export async function reviewQuoteAction(formData: FormData) {
  const id = await actor();
  const quoteId = String(formData.get("quoteId") ?? "");
  const decision = formData.get("decision") === "reject" ? "reject" : "accept";
  await reviewQuote(id, quoteId, decision, String(formData.get("reason") ?? ""));
  refresh("/admin/aq-zero/supplier-prices");
}

export async function bulkRejectAction(formData: FormData) {
  formData.set("decision", "reject");
  await bulkReviewAction(formData);
}

export async function bulkReviewAction(formData: FormData) {
  const id = await actor();
  const decision = formData.get("decision") === "reject" ? "reject" : "accept";
  const reason = String(formData.get("reason") ?? "");
  const ids = formData.getAll("quoteId").map(String).filter(Boolean);
  if (!ids.length) throw new Error("Choose at least one reply.");
  for (const quoteId of ids) await reviewQuote(id, quoteId, decision, reason);
  refresh("/admin/aq-zero/supplier-prices");
}

export async function manualQuoteAction(formData: FormData) {
  const id = await actor();
  const price = Number(formData.get("unitPrice"));
  await addManualQuote(id, {
    productLabel: String(formData.get("product") ?? ""),
    unitPrice: price,
    currency: String(formData.get("currency") ?? "USD"),
    basis: String(formData.get("basis") ?? ""),
    location: String(formData.get("location") ?? ""),
    minQty: Number(formData.get("minQty")) || null,
    maxQty: Number(formData.get("maxQty")) || null,
    packing: String(formData.get("packing") ?? ""),
    validUntil: String(formData.get("validUntil") ?? ""),
    supplierId: String(formData.get("supplierId") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  refresh("/admin/aq-zero/supplier-prices");
}

export async function publishAction(formData: FormData) {
  const id = await actor();
  const weekId = String(formData.get("weekId") ?? "");
  const draft = await publishDraft(weekId);
  const lines = draft.map((line, index) => {
    const currency = String(formData.get(`currency_${index}`) ?? line.currency);
    const costs = COST_KINDS.map((kind) => ({
      kind: kind.kind,
      label: kind.kind === "OTHER" ? String(formData.get(`otherLabel_${index}`) ?? "Other") : kind.label,
      amountMinor: toMinor(Number(formData.get(`${kind.kind}_${index}`) ?? 0) || 0, currency),
    }));
    const productMinor = costs.find((cost) => cost.kind === "PRODUCT")?.amountMinor ?? 0;
    return {
      included: formData.get(`include_${index}`) === "on",
      productId: line.productId,
      productLabel: line.productLabel,
      basis: line.basis,
      location: line.location,
      currency,
      quoteId: String(formData.get(`quote_${index}`) ?? line.quoteId),
      source: "SUPPLIER" as const,
      costs,
      minOrder: Number(formData.get(`min_${index}`)) || line.minOrder,
      validUntil: String(formData.get(`valid_${index}`) ?? line.validUntil),
      flagged: line.flagged,
      overridden: productMinor !== line.productMinor,
    };
  });
  await publishWeek(id, {
    weekId,
    marketNote: String(formData.get("marketNote") ?? ""),
    flagsConfirmed: formData.get("flagsConfirmed") === "on",
    lines,
  });
  refresh("/admin/aq-zero/publish");
  redirect("/admin/aq-zero/prices");
}

export async function productsAction(formData: FormData) {
  const id = await actor();
  const ids = formData.getAll("productId").map(String).filter(Boolean);
  const categories = formData.getAll("category").map(String);
  const mins = formData.getAll("minOrder").map(String);
  for (let index = 0; index < ids.length; index += 1) {
    await setProductAqZero(id, ids[index], formData.get(`visible_${ids[index]}`) === "on", categories[index] ?? "", Number(mins[index]) || null);
  }
  refresh("/admin/aq-zero/products");
  revalidatePath("/hub/aq-zero/catalogue");
}

export async function productAction(formData: FormData) {
  const id = await actor();
  await setProductAqZero(
    id,
    String(formData.get("productId") ?? ""),
    formData.get("visible") === "on",
    String(formData.get("category") ?? ""),
    Number(formData.get("minOrder")) || null,
  );
  refresh("/admin/aq-zero/products");
}

export async function settingsAction(formData: FormData) {
  const id = await actor();
  const current = await loadSettings();
  const questions = current.settings.questions.map((question) => ({
    ...question,
    prompt: String(formData.get(`prompt_${question.id}`) ?? question.prompt),
    active: formData.get(`active_${question.id}`) === "on",
    required: formData.get(`required_${question.id}`) === "on",
    options: String(formData.get(`options_${question.id}`) ?? question.options.join(", "))
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  }));
  await saveSettings(id, {
    enabled: formData.get("enabled") === "on",
    currency: String(formData.get("currency") ?? "USD"),
    priceAlertPercent: Number(formData.get("priceAlertPercent")) || 15,
    requestTime: String(formData.get("requestTime") ?? "09:00"),
    deadlineTime: String(formData.get("deadlineTime") ?? "17:00"),
    publishTime: String(formData.get("publishTime") ?? "08:00"),
    validTime: String(formData.get("validTime") ?? "17:00"),
    autoCreateWeek: formData.get("autoCreateWeek") === "on",
    twoPersonPublish: formData.get("twoPersonPublish") === "on",
    firmOfferReplyHours: Number(formData.get("firmOfferReplyHours")) || 48,
    updateReminderHours: Number(formData.get("updateReminderHours")) || 24,
    firmOfferTerms: String(formData.get("firmOfferTerms") ?? ""),
    planPriceLabel: String(formData.get("planPriceLabel") ?? ""),
    annualPriceLabel: String(formData.get("annualPriceLabel") ?? ""),
    wechatRequest: String(formData.get("wechatRequest") ?? ""),
    defaultMinOrderT: formData.get("defaultMinOrder") ? Number(formData.get("defaultMinOrder")) : null,
    questions,
    welcomeOptions: welcomeOptionsFrom(formData),
  });
  refresh("/admin/aq-zero/settings");
  revalidatePath("/hub/aq-zero");
  revalidatePath("/hub/aq-zero/preferences");
}

function welcomeOptionsFrom(formData: FormData) {
  const options: Record<string, string[]> = {};
  for (const key of ["biz", "ctry", "orig", "reg", "port", "top", "freq", "chan"]) {
    const items = String(formData.get(`welcome_${key}`) ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    if (items.length) options[key] = items;
  }
  return options;
}
