"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FirmOfferDetail } from "@/components/aq-zero-design/features/zero/firm-offers/FirmOfferDetail";
import { FirmOfferList, type OfferTab } from "@/components/aq-zero-design/features/zero/firm-offers/FirmOfferList";
import { FirmOfferStats } from "@/components/aq-zero-design/features/zero/firm-offers/FirmOfferStats";
import { Button } from "@/components/aq-zero-design/ui/button";
import { PageHeader } from "@/components/aq-zero-design/ui/page-header";
import type { FirmOfferRequest } from "@/components/aq-zero-design/types";
import { withdrawAction } from "@/app/hub/aq-zero/actions";

export type OfferRow = FirmOfferRequest & { withdrawId?: string };

export function OffersView({ offers, notice }: { offers: OfferRow[]; notice?: string }) {
  const params = useSearchParams();
  const [tab, setTab] = useState<OfferTab>("All");
  const initial = params.get("id") || offers.find((offer) => offer.state === "offer")?.id || offers[0]?.id || "";
  const [id, setId] = useState(initial);
  const selected = offers.find((offer) => offer.id === id) ?? offers[0];
  return (
    <>
      <PageHeader
        eyebrow="Request · Offer · Accept · Trade"
        title="Firm offers"
        description="Every firm offer you’ve asked for, where it is, and how long an offer stays open."
        actions={<Button asChild><Link href="/hub/aq-zero/catalogue"><Plus aria-hidden="true" />New firm offer request</Link></Button>}
      />
      <FirmOfferStats requests={offers} />
      {notice ? <p className="rounded-card border border-green-line bg-green-tint p-4 text-sm text-green-deep">{notice}</p> : null}
      {offers.length === 0 ? <p className="rounded-card border border-line bg-white p-5 text-sm text-ink-muted">No firm offer request is on your account yet.</p> : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <FirmOfferList requests={offers} tab={tab} onTab={setTab} selectedId={selected?.id ?? ""} onSelect={setId} />
          {selected ? (
            <FirmOfferDetail
              request={selected}
              actions={selected.withdrawId ? (
                <form action={withdrawAction}>
                  <input type="hidden" name="requestId" value={selected.withdrawId} />
                  <Button type="submit" variant="secondary" className="w-full">Withdraw this request</Button>
                </form>
              ) : null}
            />
          ) : null}
        </div>
      )}
    </>
  );
}
