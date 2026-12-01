import { WeekCycle } from "@/components/aq-zero/admin/week-cycle";
import { SupplierPricesBoard, type SupplierReplyView } from "@/components/aq-zero/admin/supplier-prices-board";
import { AdminPageIntro } from "@/components/aq-zero-design/features/admin/AdminPageIntro";
import type { Incoterm, ReplyFlag, ReplyStatus } from "@/components/aq-zero-design/types";
import { REPLY_CHECK_LABEL, replyChecks, type ReplyCheck } from "@/lib/aq-zero/admin-path";
import { formatWhen } from "@/lib/aq-zero/dates";
import { currentWeek, listWeeklyQuotes, loadSettings, weekLabel } from "@/lib/aq-zero/store";

export const dynamic = "force-dynamic";

function termOf(value: string): Incoterm | "" {
  const text = value.toUpperCase();
  if (text.startsWith("CFR") || text.startsWith("CIF") || text.startsWith("FCA") || text.startsWith("DAP") || text.startsWith("FOB")) return text.slice(0, 3) as Incoterm;
  return "";
}

function statusOf(status: string): ReplyStatus {
  if (status === "firm") return "accepted";
  if (status === "rejected" || status === "superseded" || status === "no_offer") return "rejected";
  return "check";
}

const WHY: Record<ReplyCheck, { why: string; tone: ReplyFlag["tone"] }> = {
  unmatched: { why: "This reply is not tied to a supplier record.", tone: "orange" },
  no_price: { why: "No price was read from the message.", tone: "red" },
  far_below: { why: "The price is far below the other replies for this product.", tone: "red" },
  far_above: { why: "The price is far above the other replies for this product.", tone: "red" },
  location_missing: { why: "No port or location was stored.", tone: "amber" },
  location_differs: { why: "The location does not match the other replies for this product.", tone: "amber" },
};

export default async function SupplierPricesPage() {
  const [week, settings] = await Promise.all([currentWeek(), loadSettings()]);
  const quotes = await listWeeklyQuotes(week ? String(week.id) : undefined);
  const suppliers = Array.from(new Set(quotes.map((quote) => quote.supplierName).filter((name) => name && name !== "Unmatched")));
  const rows: SupplierReplyView[] = quotes.map((quote) => {
    const when = formatWhen(quote.receivedAt);
    const [day, time] = when.includes(",") ? [when.split(",")[0], when.split(",").slice(1).join(",").trim()] : [when, ""];
    return {
      status: statusOf(quote.status),
      flags: replyChecks(quote, quotes, settings.settings.priceAlertPercent).map((check) => ({
        label: REPLY_CHECK_LABEL[check],
        why: WHY[check].why,
        tone: WHY[check].tone,
      })),
      reply: {
        id: quote.id,
        day: day || "—",
        time,
        supplier: quote.unmatched ? null : quote.supplierName,
        message: quote.rawMessage || "No message was stored.",
        product: quote.productLabel || "Product not read",
        price: quote.unitPrice ?? 0,
        basis: termOf(quote.basis),
        location: quote.location,
        messageLocation: quote.location,
      },
    };
  });
  return (
    <>
      <AdminPageIntro
        title="Supplier prices"
        description={week ? `${weekLabel(week)}. Match each reply to a supplier, check what was read from it, then accept or reject. Accepted prices move to Review and publish.` : "Weekly replies and hand-entered prices both live in supplier quotes."}
      />
      <WeekCycle focus="check" />
      <SupplierPricesBoard rows={rows} suppliers={suppliers} />
    </>
  );
}
