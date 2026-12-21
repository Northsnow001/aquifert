import { NextResponse, type NextRequest } from "next/server";
import { recordWhatsAppStatus } from "@/lib/whatsapp/inbound-store";
import { formParams, twilioSignatureOk } from "@/lib/whatsapp/twilio-sign";

export const runtime = "nodejs";

function webhookUrls(req: NextRequest) {
  const path = "/api/trade/whatsapp/status";
  return [
    process.env.WHATSAPP_STATUS_URL?.trim() || "",
    req.url.split("?")[0],
    `${req.nextUrl.origin}${path}`,
    `https://www.aquifert.com${path}`,
  ].filter(Boolean);
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const params = formParams(form);
  const token = process.env.TWILIO_AUTH_TOKEN?.trim() || "";
  const signature = req.headers.get("x-twilio-signature") || "";
  if (!token || !webhookUrls(req).some((url) => twilioSignatureOk(token, url, params, signature))) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
  }
  const sid = String(form.get("MessageSid") || form.get("SmsSid") || "");
  const status = String(form.get("MessageStatus") || form.get("SmsStatus") || "");
  const error = String(form.get("ErrorMessage") || form.get("ErrorCode") || "");
  await recordWhatsAppStatus(sid, status, error);
  return NextResponse.json({ ok: true });
}
