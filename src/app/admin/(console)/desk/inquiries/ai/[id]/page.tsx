import Link from "next/link";
import { notFound } from "next/navigation";
import { OpenNegotiationButton } from "@/components/admin/desk-inquiries/open-negotiation";
import { InquiryChat } from "@/components/admin/desk-inquiries/inquiry-chat";
import { EnquirySuppliers } from "@/components/admin/trade/enquiry-suppliers";
import { btnPrimary, Card, CardHeader, PageHeader, Pill } from "@/components/admin/ui";
import { listDeskDeals } from "@/lib/desk-hitl/store";
import { getTradeRfqDesk } from "@/lib/trade/store";
import { formatStamp } from "@/lib/content-types";
import { rfqStatusLabel } from "@/lib/desk-inquiries/model";
import { displayRfqCode } from "@/lib/trade/rfq-code";

export const dynamic = "force-dynamic";

export default async function AiInquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [desk, deals] = await Promise.all([getTradeRfqDesk(id).catch(() => null), listDeskDeals().catch(() => [])]);
  if (!desk) notFound();
  const deal = deals.find((row) => row.requestId.toLowerCase() === desk.code.toLowerCase()) ?? null;
  const fields: [string, string][] = [
    ["Buyer", desk.buyerContact],
    ["Company", desk.buyerCompany],
    ["Email", desk.buyerEmail],
    ["WhatsApp", desk.buyerPhone],
    ["Product", desk.productLabel],
    ["Specification", desk.specification],
    ["Quantity", desk.quantityMt ? `${desk.quantityMt} MT` : ""],
    ["Packaging", desk.packing],
    ["Incoterm", desk.incoterm],
    ["Destination port", desk.destinationPort],
    ["Destination country", desk.destinationCountry],
    ["Delivery window", desk.shipmentWindow],
    ["Buyer message", desk.rawMessage],
  ];
  const quoted = [...desk.asks].sort((a, b) => (a.unitPrice ?? Number.POSITIVE_INFINITY) - (b.unitPrice ?? Number.POSITIVE_INFINITY));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        crumbs={[{ href: "/admin/desk/inquiries", label: "Enquiries" }]}
        title={displayRfqCode(desk.code) || "AI enquiry"}
        description="Reply to the buyer on WhatsApp from this page. After the first supplier price, open Trade Negotiation. Later quotes are added to the same trade."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="teal">AI Agent · WhatsApp</Pill>
            <Pill>{rfqStatusLabel(desk.status)}</Pill>
            {deal ? (
              <Link href={`/admin/desk/${deal.id}`} className={btnPrimary}>
                Continue on shortlist
              </Link>
            ) : quoted.some((ask) => (ask.unitPrice ?? 0) > 0) ? (
              <OpenNegotiationButton rfqId={id} />
            ) : null}
          </div>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Captured request" meta="Fields taken from the buyer conversation and saved on the trade." />
          <dl className="divide-y divide-border">
            {fields.map(([label, value]) => (
              <div key={label} className="grid gap-1 px-5 py-3 sm:grid-cols-[160px_1fr]">
                <dt className="text-[12.5px] font-medium text-dim">{label}</dt>
                <dd className={`whitespace-pre-wrap text-[13.5px] ${value ? "text-ink" : "text-amber-700"}`}>{value || "Missing"}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader title="Supplier responses" meta={`${quoted.length} contacted`} />
            <EnquirySuppliers asks={quoted} />
          </Card>
          <Card>
            <CardHeader title="Workflow activity" meta="Messages the WeChat and WhatsApp workflows wrote for this request." />
            {desk.activity.length === 0 ? (
              <p className="px-5 py-6 text-[13.5px] text-mid">No workflow messages on this request yet. Fan-out and supplier replies show up here.</p>
            ) : (
              <ul className="max-h-[280px] space-y-2 overflow-y-auto px-5 py-4">
                {desk.activity.map((item) => (
                  <li key={item.id} className="rounded-2xl bg-s2 px-3 py-2 text-[13px] text-ink">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-dim">
                      {item.direction === "out" ? "Sent" : "Received"} · {item.channel}
                      {item.createdAt ? ` · ${formatStamp(item.createdAt)}` : ""}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap">{item.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
      <div id="buyer-chat" className="mt-4">
        <InquiryChat
          buyerId={desk.buyerId}
          phone={desk.buyerPhone}
          email={desk.buyerEmail}
          name={desk.buyerContact}
          company={desk.buyerCompany}
        />
      </div>
    </div>
  );
}
