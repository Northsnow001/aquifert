import { Suspense } from "react";
import { OffersView, type OfferRow } from "@/components/aq-zero/portal/offers-view";
import { formatWhen } from "@/lib/aq-zero/dates";
import { isAdminUser } from "@/lib/admin-access";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { fromMinor } from "@/lib/aq-zero/money";
import { memberRequestLines } from "@/lib/aq-zero/members";
import { offerValidity, productImage } from "@/lib/aq-zero/welcome";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import type { FirmOfferState } from "@/components/aq-zero-design/types";

export const dynamic = "force-dynamic";

function stateOf(status: string): FirmOfferState {
  if (status === "offers") return "offer";
  if (["awarded", "execution", "shipped", "completed"].includes(status)) return "accepted";
  if (["withdrawn", "not_filled", "cancelled"].includes(status)) return "expired";
  return "progress";
}

function stageOf(status: string) {
  if (status === "submitted") return 0;
  if (status === "sent") return 1;
  if (status === "offers") return 3;
  if (["awarded", "execution", "shipped", "completed"].includes(status)) return 4;
  return 2;
}

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { user } = await aqZeroGate("/hub/aq-zero/requests");
  const { sent } = await searchParams;
  const rows = await memberRequestLines(user.id);
  const offers: OfferRow[] = rows.map(({ request, lines }) => {
    const first = lines[0];
    const snapshot = first?.snapshot && typeof first.snapshot === "object" ? (first.snapshot as Record<string, unknown>) : {};
    const currency = String(snapshot.currency || "USD");
    const minor = Number(snapshot.price_minor);
    const status = String(request.status);
    const state = stateOf(status);
    const validUntil = snapshot.valid_until ? String(snapshot.valid_until) : null;
    const window = offerValidity(validUntil, request.submitted_at ? String(request.submitted_at) : null);
    const product = String(first?.product_label || "Firm offer");
    const price = Number.isFinite(minor) ? `${currency} ${fromMinor(minor, currency).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / MT` : "";
    const code = displayRfqCode(String(request.code || request.id));
    return {
      id: code,
      withdrawId: status === "submitted" ? String(request.id) : undefined,
      product,
      quantity: first?.quantity_t != null ? `${first.quantity_t} MT` : "Quantity to confirm",
      destination: String(first?.destination || "Destination to confirm"),
      image: productImage(product),
      requestedOn: formatWhen(request.submitted_at ? String(request.submitted_at) : null),
      state,
      stage: stageOf(status),
      note: state === "offer" ? (window.left || "Offer issued") : state === "accepted" ? "Accepted" : state === "expired" ? "Closed" : "With the desk",
      stepDates: ["", "", "", "", ""],
      terms: [
        { label: "Product", value: product },
        { label: "Quantity", value: first?.quantity_t != null ? `${first.quantity_t} MT` : "To confirm" },
        { label: "Destination", value: String(first?.destination || "To confirm") },
        { label: "Reference price", value: price || "Set when the desk issues the offer" },
      ],
      offerPrice: state === "offer" && price ? price : undefined,
      validUntil: validUntil ? formatWhen(validUntil) : undefined,
      validPct: window.known ? window.pct : undefined,
      validLeft: window.left || undefined,
      tradeId: isAdminUser(user) && state === "accepted" ? code : undefined,
    };
  });
  return (
    <Suspense>
      <OffersView offers={offers} notice={sent ? `Request ${displayRfqCode(sent)} has been sent to the desk. ${formatWhen(new Date().toISOString())}.` : undefined} />
    </Suspense>
  );
}
