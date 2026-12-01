import { WeekCycle } from "@/components/aq-zero/admin/week-cycle";
import { FirmOffersBoard } from "@/components/aq-zero/admin/firm-offers-board";
import { AdminPageIntro } from "@/components/aq-zero-design/features/admin/AdminPageIntro";
import type { AdminFirmOffer, OfferColumn, Tone } from "@/components/aq-zero-design/types";
import { replyWindow } from "@/lib/aq-zero/admin-path";
import { formatWhen } from "@/lib/aq-zero/dates";
import { requestStatusLabel } from "@/lib/aq-zero/labels";
import { adminRequests } from "@/lib/aq-zero/members";
import { loadSettings } from "@/lib/aq-zero/store";
import { dataClient } from "@/lib/data/db";
import { displayRfqCode } from "@/lib/trade/rfq-code";

export const dynamic = "force-dynamic";

type Row = Record<string, unknown>;

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function columnOf(status: string): OfferColumn {
  if (status === "submitted") return 0;
  if (status === "sent") return 1;
  if (status === "offers") return 3;
  return 4;
}

function toneOf(status: string): Tone {
  if (["awarded", "execution", "shipped", "completed"].includes(status)) return "green";
  if (["withdrawn", "not_filled", "cancelled"].includes(status)) return "red";
  if (status === "offers") return "blue";
  return "orange";
}

export default async function AqZeroRequestsPage() {
  const [requests, settings] = await Promise.all([adminRequests(), loadSettings()]);
  const ids = requests.map((request) => text(request.id)).filter(Boolean);
  const memberIds = Array.from(new Set(requests.map((request) => text(request.member_id)).filter(Boolean)));
  const db = dataClient();
  const lines: Row[] = [];
  const names = new Map<string, string>();
  if (db && ids.length) {
    const { data } = await db.from("aqz_request_lines").select("*").in("request_id", ids);
    lines.push(...((data ?? []) as Row[]));
  }
  if (db && memberIds.length) {
    const { data } = await db.from("profiles").select("id, full_name").in("id", memberIds);
    for (const profile of (data ?? []) as Row[]) names.set(text(profile.id), text(profile.full_name) || "Member");
  }
  const hours = settings.settings.firmOfferReplyHours;
  const offers: AdminFirmOffer[] = requests.map((request) => {
    const id = text(request.id);
    const status = text(request.status);
    const mine = lines.filter((line) => text(line.request_id) === id);
    const first = mine[0];
    const submitted = text(request.submitted_at);
    const open = status === "submitted" || status === "sent";
    const end = submitted ? new Date(submitted).getTime() + hours * 60 * 60 * 1000 : 0;
    const elapsed = end ? Math.min(1, Math.max(0, (Date.now() - new Date(submitted).getTime()) / (hours * 60 * 60 * 1000))) : 0;
    return {
      id: displayRfqCode(text(request.code) || id),
      column: columnOf(status),
      product: first ? text(first.product_label) || "Product" : "No product line",
      quantity: first && first.quantity_t != null ? `${first.quantity_t} MT` : "Quantity not stored",
      destination: first ? text(first.destination) || "Destination not stored" : "Destination not stored",
      member: names.get(text(request.member_id)) || "Member",
      chip: requestStatusLabel(status),
      tone: toneOf(status),
      status: requestStatusLabel(status),
      price: "",
      sla: open ? { label: "Reply window", left: replyWindow(submitted || null, hours), pct: Math.round(elapsed * 100), tone: elapsed > 0.75 ? "orange" : "blue" } : undefined,
      terms: [
        { label: "Payment", value: text(request.payment_terms) || "Not stored" },
        { label: "Documents", value: text(request.documents_required) || "Not stored" },
        { label: "Lines", value: String(mine.length) },
        { label: "Requirements", value: text(request.special_requirements) || "None stored" },
      ],
      log: [
        { what: "Request submitted", when: submitted ? formatWhen(submitted) : "Time not stored", done: true },
        { what: requestStatusLabel(status), when: submitted ? formatWhen(submitted) : "Time not stored", done: status !== "submitted" },
      ],
    };
  });
  return (
    <>
      <AdminPageIntro title="Firm offer requests" description="Requests from subscribers. The reply window comes from Settings." />
      <WeekCycle focus="live" />
      <FirmOffersBoard offers={offers} termsEmpty={!settings.settings.firmOfferTerms.trim()} />
    </>
  );
}
