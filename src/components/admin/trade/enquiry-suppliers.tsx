"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { SupplierThread } from "@/components/admin/trade/supplier-thread";
import { btnGhost } from "@/components/admin/ui";
import { formatStamp } from "@/lib/content-types";
import { RFQ_ASK_LABEL, type TradeRfqAsk, type TradeSupplier } from "@/lib/trade/types";

function supplierFromAsk(ask: TradeRfqAsk): TradeSupplier {
  return {
    id: ask.supplierId,
    code: "",
    companyName: ask.companyName,
    contactName: ask.contactName,
    email: ask.email || "",
    whatsappE164: ask.whatsappE164 ?? null,
    wechatOpenid: ask.wechatOpenid,
    country: "",
    address: "",
    productsSupplied: "",
    origins: [],
    loadPorts: [],
    paymentTerms: "",
    status: "active",
    matchStatus: "active",
    onboardingStatus: ask.wechatOpenid ? "subscribed" : "to_invite",
    qrTicket: null,
    qrScene: null,
    invitedAt: null,
    lastRfqCode: null,
    awaitingReply: null,
    lastContactAt: null,
    notes: "",
    createdAt: "",
    updatedAt: "",
  };
}

function stamp(value: string | null | undefined) {
  return value ? formatStamp(value) : "";
}

export function EnquirySuppliers({ asks }: { asks: TradeRfqAsk[] }) {
  const [thread, setThread] = useState<TradeRfqAsk | null>(null);
  if (!asks.length) {
    return <p className="px-5 py-8 text-[13.5px] text-mid">No suppliers have been asked yet. After the RFQ is sent, each supplier, the time they were asked, and any reply show here.</p>;
  }
  return (
    <>
      <ul className="divide-y divide-border">
        {asks.map((ask) => (
          <li key={ask.id} className="px-5 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-ink">{ask.companyName}</p>
                <p className="mt-1 text-[12px] text-dim">{RFQ_ASK_LABEL[ask.status]}{ask.channel ? ` · ${ask.channel}` : ""}</p>
              </div>
              <button type="button" className={btnGhost} onClick={() => setThread(ask)}>
                <MessageCircle className="h-3.5 w-3.5" />
                Follow up
              </button>
            </div>
            <p className="mt-1 text-[13px] text-mid">
              {ask.unitPrice ? `${ask.unitPrice} USD/MT` : "No price yet"}
              {ask.quantityMt ? ` · ${ask.quantityMt} MT` : ""}
              {ask.incoterm ? ` · ${ask.incoterm}` : ""}
              {ask.loadPort ? ` · ${ask.loadPort}` : ""}
            </p>
            <p className="mt-1 text-[12.5px] text-dim">
              {ask.sentAt ? `Asked ${stamp(ask.sentAt)}` : "Ask time not stored"}
              {ask.quoteAt ? ` · Replied ${stamp(ask.quoteAt)}` : ask.status === "sent" || ask.status === "queued" ? " · No reply yet" : ""}
            </p>
            {ask.email ? <p className="mt-0.5 text-[12px] text-dim">{ask.email}</p> : <p className="mt-0.5 text-[12px] text-amber-700">No email on this supplier yet. Add it on the supplier record before the next RFQ.</p>}
          </li>
        ))}
      </ul>
      {thread ? <SupplierThread supplier={supplierFromAsk(thread)} onClose={() => setThread(null)} /> : null}
    </>
  );
}
