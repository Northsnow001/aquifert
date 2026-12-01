"use client";

import { useState } from "react";
import { OfferBoard } from "@/components/aq-zero-design/features/admin/offers/OfferBoard";
import { OfferDetailPanel } from "@/components/aq-zero-design/features/admin/offers/OfferDetailPanel";
import { EmptyState } from "@/components/aq-zero-design/ui/states";
import type { AdminFirmOffer } from "@/components/aq-zero-design/types";

export function FirmOffersBoard({ offers, termsEmpty }: { offers: AdminFirmOffer[]; termsEmpty: boolean }) {
  const [selected, setSelected] = useState(offers[0]?.id ?? "");
  const current = offers.find((offer) => offer.id === selected) ?? offers[0];
  if (!offers.length) return <EmptyState title="No firm offer request yet" description="Requests appear here when a subscriber asks for a firm offer." />;
  return (
    <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
      <OfferBoard offers={offers} selectedId={current?.id ?? ""} onSelect={setSelected} />
      {current ? <OfferDetailPanel offer={current} termsEmpty={termsEmpty} /> : null}
    </div>
  );
}
