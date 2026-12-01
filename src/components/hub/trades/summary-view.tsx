"use client";

import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { TradeSummaryDocument } from "@/components/trade-design/features/buyer/summary/TradeSummaryDocument";
import { Breadcrumb } from "@/components/trade-design/features/shared/Breadcrumb";
import { Badge } from "@/components/trade-design/ui/badge";
import { Button } from "@/components/trade-design/ui/button";
import { Card } from "@/components/trade-design/ui/card";
import type { TrackerPosition, TradeSummaryData } from "@/components/trade-design/types";

export function SummaryView({ data, current, backHref, pdfHref }: { data: TradeSummaryData; current: TrackerPosition; backHref: string; pdfHref: string }) {
  return (
    <div className="aq-trade flex flex-col gap-5">
      <Breadcrumb items={[{ label: "Documents", to: "/hub/trade/documents" }, { label: data.reference, to: backHref, mono: true }, { label: "Trade summary" }]} />
      <Card className="flex flex-wrap items-center justify-between gap-3.5 px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold">Trade summary · {data.tradeReference}</h1>
            <Badge tone="green">Auto-generated</Badge>
            <Badge tone="amber">{data.version === "final" ? "Final" : "Interim · final at step 10"}</Badge>
          </div>
          <p className="mt-1 text-[13px] text-ink-muted">Built from your trade record and updated every time the trade moves. The final version is added to your documents when the trade is closed.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => window.print()}><Printer />Print</Button>
          <Button asChild variant="portal"><a href={pdfHref}><Download />Download PDF</a></Button>
        </div>
      </Card>
      <p className="flex justify-center"><Badge tone="slate">A4 · 210 × 297 mm · 1 page</Badge></p>
      <div className="flex justify-start overflow-x-auto pb-2 lg:justify-center">
        <TradeSummaryDocument data={data} current={current} />
      </div>
    </div>
  );
}

export function SummaryMissing({ backHref }: { backHref: string }) {
  return (
    <div className="aq-trade">
      <Card className="p-6">
        <p className="font-bold">There is no trade summary for this trade yet.</p>
        <Button asChild variant="secondary" className="mt-4"><Link href={backHref}>Back to the trade</Link></Button>
      </Card>
    </div>
  );
}
