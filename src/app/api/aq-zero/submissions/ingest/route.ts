import { createHmac, timingSafeEqual } from "crypto";
import { ingestWeeklySubmission } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

function authorised(raw: string, header: string | null) {
  const secret = process.env.N8N_SHARED_SECRET?.trim();
  if (!secret || !header) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const given = header.trim().toLowerCase();
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!authorised(raw, request.headers.get("x-aq-signature"))) {
    return Response.json({ ok: false, message: "Invalid signature." }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, message: "The price message could not be read." }, { status: 400 });
  }
  const product = typeof body.product === "string" ? body.product.trim() : "";
  if (!product) return Response.json({ ok: false, message: "A product is required." }, { status: 400 });
  const price = typeof body.price === "number" ? body.price : Number(body.price);
  const id = await ingestWeeklySubmission({
    wechatId: typeof body.wechatId === "string" ? body.wechatId : "",
    supplierId: typeof body.supplierId === "string" ? body.supplierId : "",
    product,
    price: Number.isFinite(price) ? price : null,
    currency: typeof body.currency === "string" ? body.currency : "USD",
    basis: typeof body.basis === "string" ? body.basis : "",
    location: typeof body.location === "string" ? body.location : "",
    minQty: Number(body.minQty) || null,
    maxQty: Number(body.maxQty) || null,
    packing: typeof body.packing === "string" ? body.packing : "",
    validUntil: typeof body.validUntil === "string" ? body.validUntil : "",
    message: typeof body.message === "string" ? body.message : "",
    confidence: Number.isFinite(Number(body.confidence)) ? Number(body.confidence) : null,
  });
  return Response.json({ ok: true, id });
}
