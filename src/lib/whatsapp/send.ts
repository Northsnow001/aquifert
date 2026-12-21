import "server-only";

import { deskWhatsAppE164 } from "@/lib/whatsapp/parse";
import { rfqTemplateSid, templateRequired, whatsappTemplateBlock } from "@/lib/whatsapp/supplier-channel";

function statusCallback() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.aquifert.com").replace(/\/$/, "");
  return `${base}/api/trade/whatsapp/status`;
}

function destination(to: string) {
  const dest = to.replace(/^whatsapp:/i, "").trim();
  return dest.startsWith("whatsapp:") ? dest : `whatsapp:${dest.startsWith("+") ? dest : `+${dest.replace(/\D/g, "")}`}`;
}

async function postMessage(params: URLSearchParams) {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!sid || !token) return { ok: false as const, error: "TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are not set." };
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");
  try {
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
      signal: AbortSignal.timeout(8_000),
    });
    const json = (await response.json().catch(() => null)) as { sid?: string; status?: string; message?: string; code?: number } | null;
    if (response.status === 429) return { ok: false as const, error: "WhatsApp rate limit reached. Wait, then try again.", status: 429, uncertain: false };
    if (!response.ok) return { ok: false as const, error: json?.message || `Twilio HTTP ${response.status}`, status: response.status, uncertain: false };
    return { ok: true as const, sid: json?.sid || "", providerStatus: json?.status || "queued" };
  } catch {
    return { ok: false as const, error: "WhatsApp did not answer in time. Check delivery before sending on another channel.", uncertain: true };
  }
}

export async function sendWhatsAppText(to: string, body: string) {
  const from = deskWhatsAppE164();
  if (!to.replace(/^whatsapp:/i, "").trim()) return { ok: false as const, error: "Missing WhatsApp number." };
  const params = new URLSearchParams({
    From: `whatsapp:${from}`,
    To: destination(to),
    Body: body,
    StatusCallback: statusCallback(),
  });
  return postMessage(params);
}

/** First contact uses an approved template when the desk has required one. */
export async function sendWhatsAppRfq(to: string, body: string) {
  const blocked = whatsappTemplateBlock();
  if (blocked) return { ok: false as const, error: blocked };
  if (!templateRequired()) return sendWhatsAppText(to, body);
  const from = deskWhatsAppE164();
  const params = new URLSearchParams({
    From: `whatsapp:${from}`,
    To: destination(to),
    ContentSid: rfqTemplateSid(),
    ContentVariables: JSON.stringify({ 1: body.slice(0, 900) }),
    StatusCallback: statusCallback(),
  });
  return postMessage(params);
}
