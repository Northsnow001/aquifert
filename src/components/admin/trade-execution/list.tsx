"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ExecutionTable } from "@/components/trade-design/features/trade-execution/ExecutionTable";
import { Button } from "@/components/trade-design/ui/button";
import { Card, CardHeader } from "@/components/trade-design/ui/card";
import { PageHeader } from "@/components/trade-design/ui/page-header";
import { SearchInput } from "@/components/trade-design/ui/search-input";
import { Segmented } from "@/components/trade-design/ui/segmented";
import { StatCard } from "@/components/trade-design/ui/stat-card";
import type { CertificateState, ExecutionRow, TrackerStepNumber } from "@/components/trade-design/types";
import { buyerLabel, quantityLabel } from "@/components/admin/desk-shortlists/present";
import type { DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { documentCatalogue } from "@/lib/trade-execution/documents";
import { trackerName } from "@/lib/trade-execution/tracker";

type Filter = "all" | "docs" | "certs" | "water";

function stepOf(step: number): TrackerStepNumber {
  return Math.min(10, Math.max(1, step)) as TrackerStepNumber;
}

function certState(deal: DeskDeal, type: "COA" | "COO" | "TDS"): CertificateState {
  const doc = documentCatalogue(deal, new Set([type])).find((item) => item.certificate === type);
  if (doc?.buyerCopy === "ready") return "approved";
  return "not_uploaded";
}

export function ExecutionList({ rows }: { rows: { deal: DeskDeal; step: number }[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const mapped = useMemo(() => rows.map(({ deal, step }): ExecutionRow => {
    const docs = documentCatalogue(deal, new Set());
    const buyer = docs.filter((doc) => doc.buyerSafe);
    const supplier = docs.filter((doc) => doc.supplierSafe);
    const buyerSent = buyer.filter((doc) => doc.buyerCopy === "ready").length;
    const supplierSent = supplier.filter((doc) => doc.supplierCopy === "ready").length;
    const certificates = (["COA", "COO", "TDS"] as const).map((type) => ({ type, state: certState(deal, type) }));
    const next = certificates.some((item) => item.state !== "approved") ? "Upload certificate" : buyerSent ? "Send to buyer" : "Open trade";
    return {
      id: deal.id,
      reference: displayRfqCode(deal.requestId),
      product: `${deal.product} · ${shownSpecification(deal.product, deal.specification) || "Specification to confirm"} · ${quantityLabel(deal)}`,
      route: `${deal.incoterm || "Incoterm"} → ${deal.destination || "to confirm"}`,
      buyerName: buyerLabel(deal),
      buyerDocs: { sent: buyerSent, total: buyer.length },
      supplierDocs: { sent: supplierSent, total: supplier.length },
      certificates,
      trackerStep: stepOf(step),
      nextAction: next,
    };
  }), [rows]);
  const q = search.trim().toLowerCase();
  const shown = mapped.filter((row) => {
    const matches = !q || [row.reference, row.product, row.buyerName].join(" ").toLowerCase().includes(q);
    if (!matches) return false;
    if (filter === "docs") return row.buyerDocs.sent < row.buyerDocs.total || row.supplierDocs.sent < row.supplierDocs.total;
    if (filter === "certs") return row.certificates.some((item) => item.state !== "approved");
    if (filter === "water") return row.trackerStep >= 7 && row.trackerStep <= 8;
    return true;
  });
  const water = mapped.filter((row) => row.trackerStep >= 7 && row.trackerStep <= 8).length;
  const certs = mapped.filter((row) => row.certificates.some((item) => item.state !== "approved")).length;
  const toSend = mapped.filter((row) => row.buyerDocs.sent < row.buyerDocs.total || row.supplierDocs.sent < row.supplierDocs.total).length;
  return (
    <div className="aq-trade flex flex-col gap-5">
      <PageHeader
        eyebrow="Trade book · Stage 2 of 2"
        title="Trade execution"
        description="Trades land here when the buyer accepts the firm offer. Keep every document for the buyer and the supplier in one place, turn supplier certificates into Aquifert copies and move each trade through the 10-step tracker."
        actions={<Button asChild variant="link"><Link href="/admin/desk">← Back to Trade Negotiation</Link></Button>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="In execution" value={String(mapped.length)} sub="Accepted quotes" />
        <StatCard label="Documents to send" value={String(toSend)} sub="A copy is still to go" valueClassName="text-blue" />
        <StatCard label="Copies to approve" value={String(certs)} sub="COA, COO or TDS" valueClassName="text-orange-text" />
        <StatCard label="On the water" value={String(water)} sub={mapped[0] ? `${mapped[0].reference} at step ${mapped[0].trackerStep} · ${trackerName(mapped[0].trackerStep)}` : "None yet"} valueClassName="text-green" />
      </div>
      <Card className="overflow-hidden">
        <CardHeader>
          <Segmented label="Filter trades" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "docs", label: "Documents to send" }, { value: "certs", label: "Certificates to do" }, { value: "water", label: "On the water" }]} />
          <SearchInput label="Search trades" value={search} onChange={setSearch} placeholder="Search RFQ, buyer or product" />
        </CardHeader>
        <ExecutionTable rows={shown} />
      </Card>
    </div>
  );
}
