"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DownloadAll } from "@/components/hub/trades/doc-actions";
import { acceptQuoteAction, askDeskAction, buyerUploadAction, declineQuoteAction } from "@/app/hub/(one)/trade/buyer-actions";
import { BuyerDocumentsCard } from "@/components/trade-design/features/buyer/BuyerDocumentsCard";
import { BuyerDocumentsTable } from "@/components/trade-design/features/buyer/BuyerDocumentsTable";
import { BuyerKpis } from "@/components/trade-design/features/buyer/BuyerKpis";
import { DocumentFolders } from "@/components/trade-design/features/buyer/DocumentFolders";
import { FirmOfferDecision } from "@/components/trade-design/features/buyer/FirmOfferDecision";
import { LatestUpdates } from "@/components/trade-design/features/buyer/LatestUpdates";
import { KeyValuePanel, UpdatesPolicyPanel } from "@/components/trade-design/features/buyer/SidePanels";
import { StageSection } from "@/components/trade-design/features/buyer/StageSection";
import { TodoList } from "@/components/trade-design/features/buyer/TodoList";
import { TradePicker } from "@/components/trade-design/features/buyer/TradePicker";
import { BuyerTradeHero } from "@/components/trade-design/features/buyer/BuyerTradeHero";
import { UpdatesTimeline } from "@/components/trade-design/features/buyer/UpdatesTimeline";
import { WaitingOnYou } from "@/components/trade-design/features/buyer/WaitingOnYou";
import { TradeTracker } from "@/components/trade-design/features/tracker/TradeTracker";
import { Breadcrumb } from "@/components/trade-design/features/shared/Breadcrumb";
import { Button } from "@/components/trade-design/ui/button";
import { Card } from "@/components/trade-design/ui/card";
import { PageHeader } from "@/components/trade-design/ui/page-header";
import { Segmented } from "@/components/trade-design/ui/segmented";
import type { BuyerDocument, BuyerTodo, BuyerTrade, BuyerUpdate, TrackerPosition } from "@/components/trade-design/types";
import type { MemberTrade } from "@/lib/buyer-trades/member";
import { trackerName } from "@/lib/trade-execution/tracker";

function buyerTrade(trade: MemberTrade, step: number | null): BuyerTrade {
  const execution = step != null;
  const position = (execution ? Math.min(10, Math.max(1, step)) : 0) as TrackerPosition;
  const documents: BuyerDocument[] = [
    { id: `${trade.id}-summary`, name: "Trade summary", reference: trade.ref, sharedAt: "today", status: "auto", type: "Summary", href: `/hub/trade/${encodeURIComponent(trade.id)}/summary` },
    ...trade.documents.map((doc) => ({
      id: `${trade.id}-${doc.kind}`,
      name: doc.name,
      reference: trade.ref,
      sharedAt: doc.updated || doc.status,
      status: doc.status.toLowerCase().includes("sign") ? "needs_signature" as const : doc.status.toLowerCase().includes("accept") ? "accepted" as const : "new" as const,
      type: doc.kind === "firm_offer" ? "Offer" as const : doc.kind === "proforma" ? "Invoice" as const : "Contract" as const,
      href: doc.href,
    })),
  ];
  const updates: BuyerUpdate[] = trade.updates.map((update, index) => ({
    id: `${trade.id}-${index}`,
    at: update.when,
    kind: update.who || "Update",
    text: update.text,
    tone: "blue",
  }));
  const todos: BuyerTodo[] = [
    { id: "review", kind: "review_offer", title: "Review your firm offer", note: `${[trade.product, trade.specification, trade.detail].filter(Boolean).join(" · ")}`, actionLabel: "Review offer", done: trade.stage !== "quote" },
    { id: "contract", kind: "sign_contract", title: "Sign and return the sales contract", note: "Upload the signed copy", actionLabel: "Upload signed copy", done: false },
    { id: "sblc", kind: "upload_sblc", title: "Arrange the SBLC with your bank", note: "Needed before production and bagging", actionLabel: "Upload SBLC copy", done: false },
    { id: "consignee", kind: "confirm_consignee", title: "Confirm consignee and notify party", note: "Needed for the bill of lading", actionLabel: "Confirm details", done: false },
  ];
  return {
    id: trade.id,
    reference: trade.ref,
    product: trade.product,
    specification: trade.specification,
    quantityLabel: trade.detail || (trade.quantityMt == null ? "" : `${trade.quantityMt.toLocaleString("en-GB")} MT`),
    route: trade.route,
    stage: execution ? "trade_execution" : "close_trade",
    statusLabel: execution ? trackerName(position) : trade.stageLabel,
    trackerStep: position,
    title: trade.product,
    subtitle: [trade.specification ? `Specification: ${trade.specification}` : "", trade.route, trade.detail].filter(Boolean).join(" · "),
    facts: trade.terms.filter((term) => term.label === "Product" || term.label === "Specification" || term.label === "Quantity" || term.label === "Packing").slice(0, 4),
    shipmentNote: trade.shipment,
    paymentNote: trade.payment,
    documentsNote: "Shared with you by the desk. Certificates arrive as Aquifert copies.",
    nextStep: execution && position < 10 ? trackerName((position + 1) as TrackerPosition) : execution ? "This trade is closed." : "Accept the firm offer to start the tracker.",
    nextStepLabel: execution ? "Open trade" : trade.stage === "quote" ? "Review firm offer" : "View enquiry",
    trackNote: "Updated by the desk at every step. You get an email each time it moves.",
    todos: execution ? todos.filter((todo) => todo.kind !== "review_offer") : todos.filter((todo) => todo.kind === "review_offer"),
    documents,
    comingNext: [
      { name: "Commercial invoice", when: "after loading" },
      { name: "Packing list", when: "after loading" },
      { name: "Bill of lading", when: "after loading" },
    ],
    updates,
    payment: [{ label: "Terms", value: trade.payment }, { label: "Note", value: trade.paymentNote || "—" }],
    shipment: [{ label: "Window", value: trade.shipment }, { label: "Route", value: trade.shipmentNote || trade.route }],
    offer: trade.stage === "quote" ? { validUntil: "the date on the offer", terms: trade.terms.slice(0, 6), attachments: trade.documents.map((doc) => doc.name) } : undefined,
    email: "",
  };
}

export function BuyerTrades({ view, trades, steps, offerOpen }: { view: "trades" | "where" | "docs" | "trade"; trades: MemberTrade[]; steps: Record<string, number | null>; offerOpen?: boolean }) {
  const docs = trades.reduce((sum, trade) => sum + trade.documents.length, 0);
  const mapped = trades.map((trade) => buyerTrade(trade, steps[trade.id] ?? null));
  return (
    <div className="aq-trade flex flex-col gap-5">
      <nav aria-label="Trades" className="flex w-fit flex-wrap gap-1 rounded-2xl bg-surface-track p-[5px]">
        <Link href="/hub/trade" aria-current={view === "trades" || view === "trade" ? "page" : undefined} className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-base font-semibold ${view === "trades" || view === "trade" ? "bg-white text-ink shadow-tab" : "text-ink-2"}`}>Your Trades</Link>
        <Link href="/hub/trade/where" aria-current={view === "where" ? "page" : undefined} className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-base font-semibold ${view === "where" ? "bg-white text-ink shadow-tab" : "text-ink-2"}`}>Where your trade is</Link>
        <Link href="/hub/trade/documents" aria-current={view === "docs" ? "page" : undefined} className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-base font-semibold ${view === "docs" ? "bg-white text-ink shadow-tab" : "text-ink-2"}`}>Documents <span className="rounded-full bg-blue-soft px-2 text-xs font-bold text-blue">{docs}</span></Link>
      </nav>
      {view === "trades" ? <YourTrades trades={mapped} /> : null}
      {view === "where" ? <Where trades={mapped} /> : null}
      {view === "docs" ? <Docs trades={mapped} /> : null}
      {view === "trade" && mapped[0] ? <TradePage trade={mapped[0]} offerOpen={Boolean(offerOpen)} source={trades[0]} /> : null}
    </div>
  );
}

function YourTrades({ trades }: { trades: BuyerTrade[] }) {
  const [filter, setFilter] = useState<"active" | "completed" | "all">("active");
  const shown = trades.filter((trade) => filter === "all" || (filter === "completed" ? trade.trackerStep >= 10 : trade.trackerStep < 10));
  return (
    <>
      <PageHeader
        size="lg"
        title="Your trades"
        description="Every trade on your account, where it stands right now, what we need from you, and the documents the desk has shared."
        actions={
          <>
            <Button asChild variant="secondary"><Link href="/hub/trade/documents">All documents</Link></Button>
            <Button asChild variant="portal"><Link href="/hub/order-desk">Request Fertiliser</Link></Button>
          </>
        }
      />
      <WaitingOnYou trades={trades} />
      <BuyerKpis trades={trades} />
      <div className="grid gap-3 sm:grid-cols-2">
        {trades.map((trade) => (
          <Card key={trade.id} className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link href={`/hub/trade/${encodeURIComponent(trade.id)}`} className="text-base font-bold text-blue no-underline">{trade.reference}</Link>
              <span className="text-sm text-ink-muted">{trade.documents.length} documents</span>
            </div>
            <p className="mt-2 text-lg font-semibold">{trade.product}</p>
            <p className="text-sm text-ink-muted">Specification: {trade.specification || "to confirm"}</p>
            <p className="mt-1 text-sm text-ink-muted">{trade.route || trade.subtitle || "Route not set"}</p>
            <Link href={`/hub/trade/${encodeURIComponent(trade.id)}`} className="mt-3 inline-block text-sm font-semibold text-blue no-underline">Open folder</Link>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[22px] font-bold">Trades by stage</h2>
        <Segmented label="Filter trades" value={filter} onChange={setFilter} options={[{ value: "active", label: `Active (${trades.filter((trade) => trade.trackerStep < 10).length})` }, { value: "completed", label: "Completed" }, { value: "all", label: "All" }]} />
      </div>
      <StageSection stage={1} trades={shown.filter((trade) => trade.stage === "close_trade")} />
      <StageSection stage={2} trades={shown.filter((trade) => trade.stage === "trade_execution")} />
      <LatestUpdates trades={trades} />
    </>
  );
}

function Where({ trades }: { trades: BuyerTrade[] }) {
  const [id, setId] = useState(() => trades.find((trade) => trade.stage === "trade_execution")?.id ?? trades[0]?.id ?? "");
  const trade = trades.find((item) => item.id === id) ?? trades[0];
  if (!trade) return <p className="rounded-card border border-line bg-white p-6 text-ink-muted">No trades yet.</p>;
  return (
    <>
      <PageHeader size="lg" title="Where your trade is" description="Follow each trade from the firm offer to trade closed. The desk updates this as your trade moves, and you get an email at every new step." />
      <TradePicker trades={trades} selectedId={trade.id} onSelect={setId} />
      <TradeTracker current={trade.trackerStep} title="Trade tracker · 10 steps" description={trade.trackNote} />
      <Card className="flex flex-wrap items-center gap-4 border-l-4 border-l-blue px-5 py-4">
        <div className="min-w-[260px] flex-1">
          <p className="text-eyebrow uppercase text-ink-muted">Next on this trade</p>
          <p className="mt-1 text-base font-bold">{trade.nextStep}</p>
        </div>
        <Button asChild variant="portal"><Link href={`/hub/trade/${encodeURIComponent(trade.id)}`}>Open trade</Link></Button>
      </Card>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <UpdatesTimeline updates={trade.updates} />
        <aside className="flex flex-col gap-5">
          <KeyValuePanel title="Payment" rows={trade.payment} />
          <KeyValuePanel title="Shipment" rows={trade.shipment} />
          <UpdatesPolicyPanel email={trade.email || "your account email"} />
        </aside>
      </div>
    </>
  );
}

function Docs({ trades }: { trades: BuyerTrade[] }) {
  const [folder, setFolder] = useState("all");
  const [type, setType] = useState<"all" | "Summary" | "Offer" | "Invoice" | "Contract">("all");
  const rows = trades.filter((trade) => folder === "all" || trade.id === folder).flatMap((trade) => trade.documents.map((doc) => ({ ...doc, trade }))).filter((doc) => type === "all" || doc.type === type);
  const selected = trades.find((trade) => trade.id === folder);
  return (
    <>
      <PageHeader size="lg" title="Documents" description="One folder per trade. A document appears here as soon as the desk makes it available." actions={<DownloadAll hrefs={rows.flatMap((row) => (row.href ? [row.href] : []))} className="inline-flex min-h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink" />} />
      <DocumentFolders trades={trades} selected={folder} onSelect={setFolder} />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-5 py-4">
          <h2 className="text-[19px] font-bold">{selected ? `Documents · ${selected.reference}` : "All documents"}</h2>
          <Segmented label="Filter by type" value={type} onChange={setType} options={[{ value: "all", label: "All" }, { value: "Summary", label: "Trade summaries" }, { value: "Offer", label: "Offers" }, { value: "Invoice", label: "Invoices" }, { value: "Contract", label: "Contracts" }]} />
        </div>
        <BuyerDocumentsTable rows={rows} />
        <p className="px-5 py-3 text-xs text-ink-subtle">Certificates (COA, COO, TDS) are Aquifert copies.</p>
      </Card>
    </>
  );
}

function TradePage({ trade, offerOpen, source }: { trade: BuyerTrade; offerOpen: boolean; source: MemberTrade }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (work: () => Promise<{ ok: boolean; message?: string }>) => start(async () => {
    const result = await work();
    if (!result.ok) { toast.error(result.message || "That did not work."); return; }
    toast.success(result.message || "Saved.");
    router.refresh();
  });
  const upload = (kind: "contract" | "sblc" | "consignee", file?: File, details?: string) => {
    const form = new FormData();
    form.set("id", source.id);
    form.set("kind", kind);
    if (file) form.set("file", file);
    if (details) form.set("details", details);
    run(() => buyerUploadAction(form));
  };
  return (
    <>
      <Breadcrumb items={[{ label: "Your Trades", to: "/hub/trade" }, { label: trade.reference, mono: true }]} />
      <BuyerTradeHero trade={trade} onMessage={() => document.getElementById("desk")?.scrollIntoView({ behavior: "smooth" })} />
      <TradeTracker current={trade.trackerStep} title="Where your trade is" description={trade.trackNote} />
      {offerOpen && trade.offer ? (
        <FirmOfferDecision
          offer={trade.offer}
          accepted={false}
          onAccept={() => run(() => acceptQuoteAction(source.id))}
          onAsk={() => document.getElementById("desk")?.scrollIntoView({ behavior: "smooth" })}
          onDecline={() => {
            const reason = window.prompt("Tell the desk why you are declining") || "";
            if (!reason.trim()) return;
            run(() => declineQuoteAction(source.id, reason));
          }}
        />
      ) : null}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
        <div className="flex flex-col gap-5">
          <TodoList todos={trade.todos} onToggle={() => undefined} onAction={(todo) => {
            if (todo.kind === "confirm_consignee") {
              const details = window.prompt("Consignee and notify party") || "";
              if (details.trim()) upload("consignee", undefined, details);
              return;
            }
            const input = document.createElement("input");
            input.type = "file";
            input.onchange = () => { const file = input.files?.[0]; if (file) upload(todo.kind === "upload_sblc" ? "sblc" : "contract", file); };
            input.click();
          }} />
          <BuyerDocumentsCard trade={trade} />
          <UpdatesTimeline updates={trade.updates} />
        </div>
        <aside className="flex flex-col gap-5">
          <KeyValuePanel title="Payment" rows={trade.payment} />
          <KeyValuePanel title="Shipment" rows={trade.shipment} />
          <UpdatesPolicyPanel email="your account email" />
          <Message source={source} pending={pending} send={(text) => run(() => askDeskAction(source.id, text))} />
        </aside>
      </div>
    </>
  );
}

function Message({ source, pending, send }: { source: MemberTrade; pending: boolean; send: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <section id="desk" className="rounded-card border border-line bg-white px-5 py-5">
      <h2 className="text-[17px] font-bold">Message the desk</h2>
      <p className="mt-1 text-[13px] text-ink-muted">{source.ref}</p>
      <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Ask a question about this trade" className="mt-3 min-h-[110px] w-full rounded-[10px] border-[1.5px] border-line-strong px-3 py-2.5 text-sm" />
      <Button variant="portal" className="mt-3" disabled={pending || !text.trim()} onClick={() => send(text)}>Send</Button>
    </section>
  );
}
