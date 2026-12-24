import { NextResponse, type NextRequest } from "next/server";
import { deskHitlAuthorized } from "@/lib/desk-hitl/n8n-auth";
import { notifyRfqSubmitted } from "@/lib/trade/admin-alerts";
import { getTradeRfqByCode, getTradeRfqDesk, patchTradeRfq } from "@/lib/trade/store";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

export const runtime = "nodejs";

/**
 * n8n workflow 6, after the RFQ row is saved.
 * POST { requestId }. One email per trade. A repeat call does not send again.
 */
export async function POST(req: NextRequest) {
  if (!deskHitlAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const code = String(body?.requestId || body?.code || "").trim();
  if (!code) return NextResponse.json({ ok: false, error: "Missing request id." }, { status: 400 });
  const row = await getTradeRfqByCode(code).catch(() => null);
  if (!row?.id) return NextResponse.json({ ok: false, error: "RFQ not found." }, { status: 404 });
  const extras =
    row.extras && typeof row.extras === "object" && !Array.isArray(row.extras) ? (row.extras as Record<string, unknown>) : {};
  if (extras.admin_rfq_mailed_at) return NextResponse.json({ ok: true, emailed: false, reason: "already" });
  const desk = await getTradeRfqDesk(String(row.id)).catch(() => null);
  const extract =
    extras.rfq_extract && typeof extras.rfq_extract === "object" && !Array.isArray(extras.rfq_extract)
      ? (extras.rfq_extract as Record<string, unknown>)
      : extras;
  const sent = await notifyRfqSubmitted({
    requestId: String(row.code || code),
    rfqId: String(row.id),
    product: desk?.productLabel || String(row.product_label || ""),
    specification: shownSpecification(
      desk?.productLabel || String(row.product_label || ""),
      desk?.specification ||
        String(row.specification || "") ||
        String(extract.form_grade || extract.specs_notes || extract.specification || ""),
    ),
    buyer: [desk?.buyerContact, desk?.buyerCompany].filter(Boolean).join(", ") || "Buyer",
    quantityMt: desk?.quantityMt ? `${desk.quantityMt} MT` : "",
    destination: [desk?.destinationPort, desk?.destinationCountry].filter(Boolean).join(", "),
  });
  if (sent) {
    await patchTradeRfq(String(row.id), {
      extras: { ...extras, admin_rfq_mailed_at: new Date().toISOString() },
    }).catch((error) => console.error("[desk] rfq alert stamp", error));
  }
  return NextResponse.json({ ok: true, emailed: sent });
}
