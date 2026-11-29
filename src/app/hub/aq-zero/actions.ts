"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { createFirmRequest, memberProfile, saveMemberAnswers, withdrawRequest } from "@/lib/aq-zero/members";
import { listCatalogueProducts, listCostLines, listLivePrices } from "@/lib/aq-zero/store";
import type { WelcomeAnswers } from "@/lib/aq-zero/welcome";

export async function saveOnboardingAction(formData: FormData) {
  const { user } = await aqZeroGate("/hub/aq-zero/onboarding");
  const step = Number(formData.get("step") ?? 1);
  const profile = await memberProfile(user.id);
  const previous = profile?.answers && typeof profile.answers === "object" ? (profile.answers as Record<string, unknown>) : {};
  const answers: Record<string, unknown> = { ...previous };
  for (const [key, value] of formData.entries()) {
    if (key === "step" || key.startsWith("$")) continue;
    if (key.startsWith("qty_")) {
      const quantities = answers.default_quantity && typeof answers.default_quantity === "object" ? { ...(answers.default_quantity as Record<string, unknown>) } : {};
      quantities[key.slice(4)] = value;
      answers.default_quantity = quantities;
      continue;
    }
    if (typeof value !== "string") continue;
    const current = answers[key];
    if (Array.isArray(current)) answers[key] = [...current.map(String), value];
    else if (typeof current === "string") answers[key] = [current, value];
    else answers[key] = value;
  }
  const products = formData.getAll("followed_products").map(String);
  if (products.length) answers.followed_products = products;
  const multi = ["destinations", "preferred_bases", "packing", "buying_months", "alert_channels", "interests"];
  for (const key of multi) {
    const values = formData.getAll(key).map(String).filter(Boolean);
    if (values.length) answers[key] = values;
  }
  const done = step >= 4;
  await saveMemberAnswers(user.id, answers, done);
  revalidatePath("/hub/aq-zero");
  redirect(done ? "/hub/aq-zero" : `/hub/aq-zero/onboarding?step=${step + 1}`);
}

export async function requestOfferAction(formData: FormData) {
  const { user, access } = await aqZeroGate("/hub/aq-zero");
  if (access !== "active") throw new Error("Update payment before requesting a firm offer.");
  const priceId = String(formData.get("priceId") ?? "");
  const prices = await listLivePrices();
  const price = prices.find((row) => String(row.id) === priceId);
  if (!price) throw new Error("That price is no longer available.");
  const costs = await listCostLines(priceId);
  const created = await createFirmRequest(user.id, {
    lines: [{
      price,
      quantity: Number(formData.get("quantity")),
      destination: String(formData.get("destination") ?? price.location ?? ""),
      packing: String(formData.get("packing") ?? ""),
      window: String(formData.get("window") ?? ""),
      notes: String(formData.get("notes") ?? ""),
      costs,
    }],
    paymentTerms: String(formData.get("paymentTerms") ?? ""),
    documents: formData.getAll("documents").map(String),
    requirements: String(formData.get("requirements") ?? ""),
    termsAccepted: formData.get("terms") === "on",
  });
  revalidatePath("/hub/aq-zero/requests");
  redirect(`/hub/aq-zero/requests?sent=${encodeURIComponent(created.code)}`);
}

export async function saveWelcomeAction(answers: WelcomeAnswers): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const { user } = await aqZeroGate("/hub/aq-zero");
    const products = await listCatalogueProducts();
    const ids = products.filter((product) => answers.prod.includes(String(product.name))).map((product) => String(product.id));
    await saveMemberAnswers(user.id, {
      ...answers,
      company_type: answers.biz.join(", "),
      country: answers.ctry.join(", "),
      destinations: answers.port,
      interests: answers.top,
      alert_channels: answers.chan,
      buying_frequency: answers.freq[0] ?? "",
      followed_products: ids,
      followed_product_names: answers.prod,
    }, true);
    revalidatePath("/hub/aq-zero");
    revalidatePath("/hub/aq-zero/preferences");
    revalidatePath("/hub/aq-zero/catalogue");
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The preferences could not be saved." };
  }
}

export async function withdrawAction(formData: FormData) {
  const { user } = await aqZeroGate("/hub/aq-zero/requests");
  await withdrawRequest(user.id, String(formData.get("requestId") ?? ""));
  revalidatePath("/hub/aq-zero/requests");
}
