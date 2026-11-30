import { OffersBoard, type OfferCard } from "@/components/aq-zero/portal/offers-board";
import { withdrawAction } from "@/app/hub/aq-zero/actions";
import { formatWhen } from "@/lib/aq-zero/dates";
import { isAdminUser } from "@/lib/admin-access";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { fromMinor } from "@/lib/aq-zero/money";
import { memberRequestLines } from "@/lib/aq-zero/members";

export const dynamic = "force-dynamic";

function groupOf(status: string): OfferCard["group"] {
  if (["offers"].includes(status)) return "Offer issued";
  if (["awarded", "execution", "shipped", "completed"].includes(status)) return "Accepted";
  if (["withdrawn", "not_filled", "cancelled"].includes(status)) return "Expired";
  return "In progress";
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
  const offers: OfferCard[] = rows.map(({ request, lines }) => {
    const first = lines[0];
    const snapshot = first?.snapshot && typeof first.snapshot === "object" ? (first.snapshot as Record<string, unknown>) : {};
    const currency = String(snapshot.currency || "USD");
    const minor = Number(snapshot.price_minor);
    const status = String(request.status);
    return {
      id: String(request.id),
      code: String(request.code),
      product: String(first?.product_label || ""),
      quantity: first?.quantity_t != null ? `${first.quantity_t} MT` : "Quantity to confirm",
      destination: String(first?.destination || ""),
      status,
      group: groupOf(status),
      stage: stageOf(status),
      submittedAt: request.submitted_at ? String(request.submitted_at) : "",
      validUntil: snapshot.valid_until ? String(snapshot.valid_until) : null,
      price: Number.isFinite(minor) ? `${currency} ${fromMinor(minor, currency).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / MT` : "",
      tradeHref: isAdminUser(user) && ["awarded", "execution", "shipped", "completed"].includes(status) ? "/hub/trade" : null,
    };
  });
  const withdrawable = rows.find(({ request }) => String(request.status) === "submitted");
  return (
    <section>
      <div className="aqz-eyb">FIRM OFFERS</div>
      <h2 style={{ fontSize: 32, fontWeight: 800 }}>Requests and offers</h2>
      {sent ? <p className="aqz-card" style={{ padding: 14, margin: "12px 0", background: "var(--aqz-ok-soft)" }}>Request {sent} has been sent to the desk. {formatWhen(new Date().toISOString())}.</p> : null}
      <OffersBoard offers={offers} />
      {withdrawable ? (
        <form action={withdrawAction} style={{ marginTop: 12 }}>
          <input type="hidden" name="requestId" value={String(withdrawable.request.id)} />
          <button className="aqz-btn aqz-btn-ghost" type="submit">Withdraw {String(withdrawable.request.code)}</button>
        </form>
      ) : null}
    </section>
  );
}
