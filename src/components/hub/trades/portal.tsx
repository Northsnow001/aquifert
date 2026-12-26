"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Download, FileText, Plus, Ship } from "lucide-react";
import { toast } from "sonner";
import { acceptQuoteAction, askDeskAction, buyerUploadAction, declineQuoteAction } from "@/app/hub/(one)/trade/buyer-actions";
import { CmsField } from "@/components/cms-preview";
import { DownloadAll } from "@/components/hub/trades/doc-actions";
import type { MemberDoc, MemberTrade } from "@/lib/buyer-trades/member";
import { TRACKER_STEPS } from "@/lib/trade-execution/tracker";

type View = "overview" | "list" | "documents" | "detail";
type Bucket = "enquiry" | "confirmed" | "pre-shipment" | "in-transit" | "arrived" | "completed";

const card = "rounded-[14px] border border-[#E4E2D9] bg-white";
const label = "text-[11px] font-bold uppercase tracking-[1.4px] text-[#8B948D]";
const green = "inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#0E5B45] px-4 text-[13px] font-semibold text-white no-underline";
const ghost = "inline-flex h-10 items-center gap-2 rounded-[12px] border border-[#E4E2D9] bg-white px-4 text-[13px] font-semibold text-[#17221C]";

const BUCKETS: { key: Bucket; label: string }[] = [
  { key: "enquiry", label: "Trade Negotiation" },
  { key: "confirmed", label: "Confirmed" },
  { key: "pre-shipment", label: "Pre-shipment" },
  { key: "in-transit", label: "In transit" },
  { key: "arrived", label: "Arrived" },
  { key: "completed", label: "Completed" },
];

const JOURNEY = TRACKER_STEPS.map((step, index) => (index === 0 ? "Offer accepted" : step));

export type TradeHeadings = { overview: string; overviewIntro: string; list: string; documents: string; documentsIntro: string };
export type TradeLabels = { account: string; view: string; coming: string; updates: string; filters: string; trade: string; payments: string };
const DEFAULT_LABELS: TradeLabels = {
  account: "No trades on your account yet.",
  view: "No trades in this view yet.",
  coming: "Coming up",
  updates: "Latest updates",
  filters: "No documents match the current filters.",
  trade: "The desk has not sent a document on this trade yet.",
  payments: "Payments",
};

const DEFAULT_HEADINGS: TradeHeadings = {
  overview: "Your trades",
  overviewIntro: "Every trade with Aquifert in one place: where it is, what has been paid, and every document the desk has sent.",
  list: "Trades",
  documents: "Documents",
  documentsIntro: "One folder per trade. The desk marks each file when it is sent, so you can see which copy is on the trade.",
};

export function BuyerPortal({ view, trades, steps, offerOpen = false, listTab = "active", headings = DEFAULT_HEADINGS, labels = DEFAULT_LABELS }: { view: View; trades: MemberTrade[]; steps: Record<string, number | null>; offerOpen?: boolean; listTab?: "active" | "completed" | "all"; headings?: TradeHeadings; labels?: TradeLabels }) {
  return (
    <div className="aq-portal -mx-3 -mt-4 bg-[#F6F5F1] px-3 pb-10 pt-0 text-[#17221C] sm:-mx-6 sm:-mt-5 sm:px-6 lg:-mx-8 lg:-mt-7 lg:px-8">
      <SubNav current={view === "overview" ? "overview" : view === "documents" ? "documents" : "trades"} />
      <div className="mx-auto flex w-full max-w-[1184px] flex-col gap-6 py-6">
        {view === "overview" ? <Overview trades={trades} steps={steps} headings={headings} labels={labels} /> : null}
        {view === "list" ? <TradeList trades={trades} steps={steps} initialTab={listTab} headings={headings} labels={labels} /> : null}
        {view === "documents" ? <Documents trades={trades} headings={headings} labels={labels} /> : null}
        {view === "detail" && trades[0] ? <Detail trade={trades[0]} step={steps[trades[0].id] ?? null} offerOpen={offerOpen} labels={labels} /> : null}
      </div>
    </div>
  );
}

function SubNav({ current }: { current: "overview" | "trades" | "documents" }) {
  const items = [
    { id: "overview" as const, href: "/hub/trade", label: "Overview" },
    { id: "trades" as const, href: "/hub/trade/list", label: "Trades" },
    { id: "documents" as const, href: "/hub/trade/documents", label: "Documents" },
  ];
  return (
    <div className="border-b border-[#E4E2D9] bg-white">
      <nav aria-label="Trades" className="mx-auto flex min-h-[60px] max-w-[1184px] flex-wrap items-stretch gap-1">
        {items.map((item) => (
          <Link key={item.id} href={item.href} aria-current={current === item.id ? "page" : undefined} className={`flex items-center border-b-2 px-3 text-[13px] ${current === item.id ? "border-[#0E5B45] font-bold text-[#0E5B45]" : "border-transparent font-medium text-[#4E5B53]"}`}>
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function Overview({ trades, steps, headings, labels }: { trades: MemberTrade[]; steps: Record<string, number | null>; headings: TradeHeadings; labels: TradeLabels }) {
  const active = trades.filter((trade) => bucketOf(trade, steps[trade.id] ?? null) !== "completed");
  const completed = trades.length - active.length;
  const volume = active.reduce((sum, trade) => sum + (trade.quantityMt ?? 0), 0);
  const products = new Set(active.map((trade) => trade.product).filter(Boolean)).size;
  const coming = trades.flatMap((trade) => comingItems(trade)).slice(0, 4);
  const updates = trades.flatMap((trade) => trade.updates.map((update) => ({ ...update, ref: trade.ref }))).slice(0, 4);
  return (
    <>
      <PageHead title={headings.overview} intro={headings.overviewIntro} actionHref="/hub/order-desk?tab=desk" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Active trades" value={String(active.length)} sub={`${completed} completed`} />
        <Stat label="Active volume" value={volume ? `${volume.toLocaleString("en-GB")} MT` : "—"} sub={products ? `Across ${products} ${products === 1 ? "product" : "products"}` : "No volume recorded"} />
        <Stat label="Next arrival" value="—" sub="No arrival date recorded" />
        <Stat label="Payments due" value="—" sub="No due date recorded" />
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="trade-folders">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="trade-folders" className="text-[18px] font-bold leading-6">Trade folders</h2>
            <span className="text-[12px] text-[#8B948D]">{active.length} active, {completed} completed</span>
          </div>
          <div className="flex flex-col gap-4">
            {trades.length === 0 ? <Empty>{labels.account}</Empty> : trades.map((trade) => <Folder key={trade.id} trade={trade} step={steps[trade.id] ?? null} />)}
          </div>
        </section>
        <aside className="flex flex-col gap-4">
          <SideCard title={labels.coming}>
            {coming.length === 0 ? <p className="text-[13px] text-[#4E5B53]">Nothing is scheduled on your trades yet.</p> : (
              <ul className="flex flex-col gap-4">
                {coming.map((item) => (
                  <li key={`${item.ref}-${item.title}`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[12px] font-bold">{item.when}</span>
                      <span className="text-[11px] text-[#8B948D]">{item.ref}</span>
                    </div>
                    <p className="mt-1 text-[13px] font-bold">{item.title}</p>
                    {item.body ? <p className="mt-1 text-[12px] text-[#4E5B53]">{item.body}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </SideCard>
          <SideCard title={labels.updates}>
            {updates.length === 0 ? <p className="text-[13px] text-[#4E5B53]">No updates yet.</p> : (
              <ul className="flex flex-col gap-4">
                {updates.map((update) => (
                  <li key={`${update.ref}-${update.when}-${update.text}`} className="border-b border-[#E4E2D9] pb-4 last:border-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[12px] font-bold text-[#0E5B45]">{update.when || "—"}</span>
                      <span className="text-[11px] text-[#8B948D]">{update.who || update.ref}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-[#4E5B53]">{update.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </SideCard>
        </aside>
      </div>
    </>
  );
}

function TradeList({ trades, steps, initialTab, headings, labels }: { trades: MemberTrade[]; steps: Record<string, number | null>; initialTab: "active" | "completed" | "all"; headings: TradeHeadings; labels: TradeLabels }) {
  const [tab, setTab] = useState(initialTab);
  const counts = BUCKETS.map((item) => ({ ...item, count: trades.filter((trade) => bucketOf(trade, steps[trade.id] ?? null) === item.key).length }));
  const active = trades.filter((trade) => bucketOf(trade, steps[trade.id] ?? null) !== "completed");
  const completed = trades.filter((trade) => bucketOf(trade, steps[trade.id] ?? null) === "completed");
  const shown = tab === "active" ? active : tab === "completed" ? completed : trades;
  return (
    <>
      <PageHead title={headings.list} intro={headings.overviewIntro} titleField="tip" actionHref="/hub/order-desk?tab=desk" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {counts.map((item) => (
          <div key={item.key} className={`${card} flex items-center justify-between px-4 py-3`}>
            <span className={label}>{item.label}</span>
            <span className="text-[14px] font-bold">{item.count}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-4 border-b border-[#E4E2D9]">
        {([["active", `Active (${active.length})`], ["completed", `Completed (${completed.length})`], ["all", "All"]] as const).map(([value, text]) => (
          <button key={value} type="button" onClick={() => setTab(value)} className={`border-b-2 pb-2 text-[13px] font-semibold ${tab === value ? "border-[#0E5B45] text-[#0E5B45]" : "border-transparent text-[#4E5B53]"}`}>{text}</button>
        ))}
      </div>
      {shown.length === 0 ? <Empty>{labels.view}</Empty> : (
        <>
          <div className="hidden md:block">
            <div className={`${card} overflow-hidden`}>
              <table className="w-full table-fixed text-left text-[13px]">
                <thead className="bg-[#FAF9F5] text-[11px] font-bold uppercase tracking-[1.4px] text-[#8B948D]">
                  <tr>
                    <th className="w-[24%] px-4 py-3">Trade</th>
                    <th className="w-[20%] px-4 py-3">Route</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Shipment</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Documents</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((trade) => <TradeRow key={trade.id} trade={trade} step={steps[trade.id] ?? null} />)}
                </tbody>
              </table>
            </div>
          </div>
          <div className="flex flex-col gap-3 md:hidden">
            {shown.map((trade) => <TradeRow key={trade.id} trade={trade} step={steps[trade.id] ?? null} stacked />)}
          </div>
        </>
      )}
    </>
  );
}

function Documents({ trades, headings, labels }: { trades: MemberTrade[]; headings: TradeHeadings; labels: TradeLabels }) {
  const rows = useMemo(() => trades.flatMap((trade) => rowsFor(trade)), [trades]);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All types");
  const [status, setStatus] = useState("All statuses");
  const [tradeId, setTradeId] = useState("All trades");
  const [page, setPage] = useState(0);
  const types = ["All types", ...unique(rows.map((row) => row.name))];
  const statuses = ["All statuses", ...unique(rows.map((row) => row.status))];
  const tradeOptions = ["All trades", ...unique(rows.map((row) => row.ref))];
  const filtered = rows.filter((row) => {
    const text = `${row.name} ${row.ref} ${row.status}`.toLowerCase();
    if (query.trim() && !text.includes(query.trim().toLowerCase())) return false;
    if (type !== "All types" && row.name !== type) return false;
    if (status !== "All statuses" && row.status !== status) return false;
    if (tradeId !== "All trades" && row.ref !== tradeId) return false;
    return true;
  });
  const size = 10;
  const start = page * size;
  const visible = filtered.slice(start, start + size);
  const finalCount = rows.filter((row) => row.status.toLowerCase() === "sent").length;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[640px]">
          <h1 className="text-[26px] font-bold leading-8"><CmsField field="title" text={headings.documents} as="span" /></h1>
          <CmsField field="description" text={headings.documentsIntro} as="p" className="mt-1.5 max-w-[640px] text-[13px] leading-[18px] text-[#4E5B53]" />
        </div>
        <DownloadAll hrefs={filtered.map((row) => row.href)} className={ghost} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Trade folders" value={String(trades.length)} sub="One folder per trade" />
        <Stat label="Documents" value={String(rows.length)} sub="Copies the desk has sent" />
        <Stat label="Sent" value={String(finalCount)} sub="Ready to open" />
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex h-[38px] w-full max-w-[320px] items-center gap-2 rounded-lg border border-[#E4E2D9] bg-white px-3">
          <span className="sr-only">Search documents</span>
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Search documents" className="w-full bg-transparent text-[13px] outline-none placeholder:text-[#8B948D]" />
        </label>
        <Filter label="Document type" value={type} options={types} onChange={(value) => { setType(value); setPage(0); }} />
        <Filter label="Status" value={status} options={statuses} onChange={(value) => { setStatus(value); setPage(0); }} />
        <Filter label="Trade" value={tradeId} options={tradeOptions} onChange={(value) => { setTradeId(value); setPage(0); }} />
      </div>
      {visible.length === 0 ? <Empty>{labels.filters}</Empty> : (
        <>
          <div className={`${card} hidden overflow-hidden md:block`}>
            <table className="w-full table-fixed text-left text-[13px]">
              <thead className="bg-[#FAF9F5] text-[11px] font-bold uppercase tracking-[1.4px] text-[#8B948D]">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  <th className="w-[18%] px-4 py-3">Trade</th>
                  <th className="w-[16%] px-4 py-3">Status</th>
                  <th className="w-[16%] px-4 py-3">Issued</th>
                  <th className="w-[16%] px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => <DocRow key={row.href} row={row} />)}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 md:hidden">
            {visible.map((row) => <DocRow key={row.href} row={row} stacked />)}
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#8B948D]">
        <span>Showing {filtered.length === 0 ? 0 : start + 1}–{Math.min(start + size, filtered.length)} of {filtered.length} documents</span>
        <div className="flex gap-2">
          <button type="button" className={ghost} disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>Previous</button>
          <button type="button" className={ghost} disabled={start + size >= filtered.length} onClick={() => setPage((current) => current + 1)}>Next</button>
        </div>
      </div>
    </>
  );
}

function Detail({ trade, step, offerOpen, labels }: { trade: MemberTrade; step: number | null; offerOpen: boolean; labels: TradeLabels }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const rows = rowsFor(trade);
  const stage = bucketOf(trade, step);
  const current = step ?? 0;
  const run = (work: () => Promise<{ ok: boolean; message?: string }>) => start(async () => {
    const result = await work();
    if (!result.ok) { toast.error(result.message || "That did not work."); return; }
    toast.success(result.message || "Saved.");
    router.refresh();
  });
  const upload = (kind: "contract" | "sblc" | "consignee", file?: File, details?: string) => {
    const form = new FormData();
    form.set("id", trade.id);
    form.set("kind", kind);
    if (file) form.set("file", file);
    if (details) form.set("details", details);
    run(() => buyerUploadAction(form));
  };
  return (
    <>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] text-[#8B948D]">
        <Link href="/hub/trade/list" className="font-semibold text-[#0E5B45] no-underline">Trades</Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <span aria-current="page">{trade.ref}</span>
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <StageBadge stage={stage} text={stageText(trade, stage)} />
          <h1 className="mt-2 text-[26px] font-bold leading-8">{trade.product}{trade.quantityMt ? `, ${trade.quantityMt.toLocaleString("en-GB")} MT` : ""}</h1>
          <p className="mt-1 text-[13px] text-[#4E5B53]">Specification: {trade.specification || "to confirm"}</p>
          <p className="mt-1 text-[13px] text-[#4E5B53]">{[trade.route, trade.stageNote].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a href="#desk" className={green}>Ask about this trade</a>
          <DownloadAll hrefs={rows.map((row) => row.href)} className={ghost} />
        </div>
      </div>
      {offerOpen ? (
        <div className={`${card} flex flex-wrap items-center justify-between gap-3 p-5`}>
          <p className="text-[14px] font-bold">A firm offer is waiting for you.</p>
          <div className="flex gap-2">
            <button type="button" className={green} disabled={pending} onClick={() => run(() => acceptQuoteAction(trade.id))}>Accept</button>
            <button type="button" className={ghost} disabled={pending} onClick={() => {
              const reason = window.prompt("Tell the desk why you are declining") || "";
              if (!reason.trim()) return;
              run(() => declineQuoteAction(trade.id, reason));
            }}>Decline</button>
          </div>
        </div>
      ) : null}
      <div className={`${card} p-6`}>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-[14px] font-bold">Trade journey</h2>
          <span className="text-[12px] text-[#8B948D]">Step {current || 0} of {JOURNEY.length}</span>
        </div>
        <ol className="grid grid-cols-2 gap-x-2 gap-y-6 sm:grid-cols-5 lg:grid-cols-10">
          {JOURNEY.map((name, index) => {
            const number = index + 1;
            const state = current === 0 ? "upcoming" : number < current ? "done" : number === current ? "current" : "upcoming";
            return (
              <li key={name} className="flex flex-col gap-2">
                <span className={`h-3 w-3 rounded-full border-2 ${state === "done" ? "border-[#2E7D4F] bg-[#2E7D4F]" : state === "current" ? "border-[#2B5EA7] bg-[#2B5EA7]" : "border-[#E4E2D9] bg-white"}`} aria-hidden />
                <span className={`text-[11px] font-semibold leading-tight ${state === "upcoming" ? "text-[#8B948D]" : "text-[#17221C]"}`}>{name}</span>
                <span className={`text-[10px] ${state === "current" ? "font-bold text-[#2B5EA7]" : "text-[#8B948D]"}`}>{state === "current" ? "Now" : "—"}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className={`${card} flex flex-col gap-4 p-6`}>
            <span className={label}>Shipment</span>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#E1EEE7]"><Ship className="h-[18px] w-[18px] text-[#0E5B45]" aria-hidden /></span>
              <div>
                <p className="text-[18px] font-bold leading-6">{trade.shipment || "Not nominated"}</p>
                <p className="text-[11px] text-[#8B948D]">{trade.detail || "No vessel recorded"}</p>
              </div>
            </div>
            <p className="text-[13px] text-[#4E5B53]">{trade.route || "Route not recorded"}</p>
          </div>
          <div className={`${card} p-6`}>
            <span className={label}>Key terms</span>
            {trade.terms.length === 0 ? <p className="mt-3 text-[13px] text-[#4E5B53]">The desk has not recorded terms on this trade yet.</p> : (
              <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {trade.terms.map((term) => (
                  <div key={term.label}>
                    <dt className={label}>{term.label}</dt>
                    <dd className="mt-1 text-[13px] font-medium">{term.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[14px] font-bold">Documents</h2>
              <DownloadAll hrefs={rows.map((row) => row.href)} className={ghost} />
            </div>
            {rows.length === 0 ? <Empty>{labels.trade}</Empty> : (
              <div className="flex flex-col gap-3">
                {rows.map((row) => <DocRow key={row.href} row={row} stacked />)}
              </div>
            )}
          </section>
          {step != null && step < 10 && trade.stage !== "completed" ? (
            <div className={`${card} p-5`}>
              <h2 className="text-[14px] font-bold">What we need from you</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={ghost} onClick={() => pickFile((file) => upload("contract", file))}>Upload signed contract</button>
                <button type="button" className={ghost} onClick={() => pickFile((file) => upload("sblc", file))}>Upload SBLC</button>
                <button type="button" className={ghost} onClick={() => {
                  const details = window.prompt("Consignee and notify party") || "";
                  if (details.trim()) upload("consignee", undefined, details);
                }}>Confirm consignee</button>
              </div>
            </div>
          ) : null}
        </div>
        <aside className="flex flex-col gap-4">
          <SideCard title={labels.payments}>
            <p className="text-[13px] font-semibold">{trade.payment || "Not invoiced"}</p>
            {trade.paymentNote ? <p className="mt-1 text-[12px] text-[#4E5B53]">{trade.paymentNote}</p> : null}
          </SideCard>
          <SideCard title={labels.updates}>
            {trade.updates.length === 0 ? <p className="text-[13px] text-[#4E5B53]">No updates yet.</p> : (
              <ul className="flex flex-col gap-4">
                {trade.updates.map((update) => (
                  <li key={`${update.when}-${update.text}`}>
                    <p className="text-[12px] font-bold text-[#0E5B45]">{update.when || "—"}{update.who ? ` · ${update.who}` : ""}</p>
                    <p className="mt-1 text-[13px] text-[#4E5B53]">{update.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </SideCard>
          <form id="desk" className={`${card} p-5`} onSubmit={(event) => { event.preventDefault(); run(() => askDeskAction(trade.id, text)); setText(""); }}>
            <h2 className="text-[14px] font-bold">Message the desk</h2>
            <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Ask a question about this trade" className="mt-3 min-h-[110px] w-full rounded-[10px] border border-[#E4E2D9] px-3 py-2 text-[13px]" />
            <button type="submit" className={`${green} mt-3`} disabled={pending || text.trim().length < 3}>Send</button>
          </form>
        </aside>
      </div>
    </>
  );
}

function PageHead({ title, intro, actionHref, titleField = "title" }: { title: string; intro: string; actionHref: string; titleField?: "title" | "tip" }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-[620px]">
        <h1 className="text-[26px] font-bold leading-8"><CmsField field={titleField} text={title} as="span" /></h1>
        <CmsField field="description" text={intro} as="p" className="mt-1.5 text-[13px] leading-[18px] text-[#4E5B53]" />
      </div>
      <Link href={actionHref} className={green}><Plus className="h-4 w-4" aria-hidden />Request Fertiliser</Link>
    </div>
  );
}

function Folder({ trade, step }: { trade: MemberTrade; step: number | null }) {
  const rows = rowsFor(trade);
  const stage = bucketOf(trade, step);
  return (
    <article className={`${card} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href={`/hub/trade/${encodeURIComponent(trade.id)}`} className="text-[13px] font-bold text-[#0E5B45] no-underline hover:underline">{trade.ref}</Link>
          <StageBadge stage={stage} text={stageText(trade, stage)} />
        </div>
        <span className="text-[12px] text-[#8B948D]">{rows.length} {rows.length === 1 ? "document" : "documents"}</span>
      </div>
      <p className="mt-2.5 text-[14px] font-bold">{[trade.product, trade.specification, trade.detail].filter(Boolean).join(", ")}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E2D9] pb-4 text-[12px] text-[#4E5B53]">
        <span className="flex items-center gap-1.5"><Ship className="h-3.5 w-3.5 text-[#8B948D]" aria-hidden />{trade.route || "—"}</span>
        <span className="text-[#8B948D]">{trade.shipment || "—"}</span>
      </div>
      <div className="mt-3.5 flex gap-5">
        <Link href={`/hub/trade/${encodeURIComponent(trade.id)}`} className="text-[12px] font-semibold text-[#0E5B45] no-underline hover:underline">Open folder</Link>
        <DownloadAll hrefs={rows.map((row) => row.href)} className="border-0 bg-transparent p-0 text-[12px] font-semibold text-[#4E5B53]" />
      </div>
    </article>
  );
}

function TradeRow({ trade, step, stacked = false }: { trade: MemberTrade; step: number | null; stacked?: boolean }) {
  const stage = bucketOf(trade, step);
  const docs = rowsFor(trade).length;
  if (stacked) {
    return (
      <article className={`${card} p-4`}>
        <Link href={`/hub/trade/${encodeURIComponent(trade.id)}`} className="text-[13px] font-bold text-[#0E5B45] no-underline">{trade.ref}</Link>
        <p className="text-[12px] text-[#8B948D]">{[trade.product, trade.specification, trade.detail].filter(Boolean).join(", ")}</p>
        <p className="mt-2 text-[13px] text-[#4E5B53]">{trade.route || "—"}</p>
        <div className="mt-2"><StageBadge stage={stage} text={stageText(trade, stage)} /></div>
        <p className="mt-2 text-[12px] text-[#4E5B53]">{trade.shipment || "—"}</p>
        <p className="text-[12px] text-[#4E5B53]">{trade.payment || "—"}</p>
        <p className="text-[12px] text-[#8B948D]">{docs} {docs === 1 ? "document" : "documents"}</p>
      </article>
    );
  }
  return (
    <tr className="border-t border-[#E4E2D9]">
      <td className="px-4 py-3 align-top">
        <Link href={`/hub/trade/${encodeURIComponent(trade.id)}`} className="block break-words font-bold text-[#0E5B45] no-underline hover:underline">{trade.ref}</Link>
        <span className="text-[12px] text-[#8B948D]">{[trade.product, trade.specification, trade.detail].filter(Boolean).join(", ")}</span>
      </td>
      <td className="break-words px-4 py-3 align-top text-[#4E5B53]">{trade.route || "—"}</td>
      <td className="px-4 py-3 align-top"><StageBadge stage={stage} text={stageText(trade, stage)} /></td>
      <td className="break-words px-4 py-3 align-top text-[#4E5B53]">{trade.shipment || "—"}</td>
      <td className="break-words px-4 py-3 align-top text-[#4E5B53]">{trade.payment || "—"}</td>
      <td className="px-4 py-3 align-top text-[#4E5B53]">{docs} {docs === 1 ? "document" : "documents"}</td>
    </tr>
  );
}

function DocRow({ row, stacked = false }: { row: DocRowData; stacked?: boolean }) {
  if (stacked) {
    return (
      <article className={`${card} p-4`}>
        <p className="flex items-center gap-2 font-semibold"><FileText className="h-4 w-4 text-[#8B948D]" aria-hidden />{row.name}</p>
        <p className="mt-1 text-[12px] text-[#8B948D]">{row.ref}</p>
        <p className="mt-2 text-[12px]">{row.status}{row.issued ? ` · ${row.issued}` : ""}</p>
        <div className="mt-2 flex gap-4">
          <a href={row.href} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-[#0E5B45] no-underline">View</a>
          <a href={withDownload(row.href)} className="text-[12px] font-semibold text-[#17221C] no-underline">Download</a>
        </div>
      </article>
    );
  }
  return (
    <tr className="border-t border-[#E4E2D9]">
      <td className="px-4 py-3">
        <span className="flex items-center gap-2 font-semibold"><FileText className="h-4 w-4 shrink-0 text-[#8B948D]" aria-hidden />{row.name}</span>
      </td>
      <td className="break-words px-4 py-3 text-[#4E5B53]">{row.ref}</td>
      <td className="px-4 py-3"><span className="inline-flex rounded-full bg-[#E6F2EA] px-2.5 py-1 text-[12px] font-semibold text-[#2E7D4F]">{row.status}</span></td>
      <td className="px-4 py-3 text-[#4E5B53]">{row.issued || "—"}</td>
      <td className="px-4 py-3 text-right">
        <a href={row.href} target="_blank" rel="noreferrer" className="mr-3 text-[12px] font-semibold text-[#0E5B45] no-underline">View</a>
        <a href={withDownload(row.href)} className="text-[12px] font-semibold text-[#17221C] no-underline">Download</a>
      </td>
    </tr>
  );
}

function Stat({ label: name, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className={`${card} flex flex-col gap-1.5 p-4`}>
      <span className={label}>{name}</span>
      <span className="text-[24px] font-bold leading-[30px]">{value}</span>
      <span className="text-[11px] text-[#8B948D]">{sub}</span>
    </div>
  );
}

function SideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${card} p-5`}>
      <h2 className={label}>{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function stageText(trade: MemberTrade, stage: Bucket) {
  if (/^(Discharged at |In transit$)/.test(trade.stageLabel)) return trade.stageLabel;
  return stage === "enquiry" ? trade.stageLabel : undefined;
}

function StageBadge({ stage, text }: { stage: Bucket; text?: string }) {
  const tone = stage === "in-transit" || stage === "arrived" ? "bg-[#E7EEF7] text-[#2B5EA7]" : stage === "pre-shipment" ? "bg-[#F7EEDD] text-[#9A6B1F]" : stage === "confirmed" ? "bg-[#E6F2EA] text-[#2E7D4F]" : "bg-[#EDEFEA] text-[#5B6660]";
  const name = text && text.toLowerCase() !== "quote" ? text : BUCKETS.find((item) => item.key === stage)?.label;
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ${tone}`}><span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />{name}</span>;
}

function Filter({ label: name, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <select aria-label={name} value={value} onChange={(event) => onChange(event.target.value)} className="h-[38px] max-w-full rounded-lg border border-[#E4E2D9] bg-white px-3 text-[13px] text-[#4E5B53]">
      {options.map((option) => <option key={option}>{option}</option>)}
    </select>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className={`${card} px-6 py-10 text-center text-[13px] text-[#4E5B53]`}>{children}</p>;
}

type DocRowData = { href: string; name: string; ref: string; status: string; issued: string };

function rowsFor(trade: MemberTrade): DocRowData[] {
  const shared = trade.documents.find((doc) => doc.kind === "trade_summary");
  const summary: MemberDoc | null = shared
    ? { name: "Trade summary", kind: "trade_summary", status: shared.status, updated: shared.updated, href: shared.href }
    : /^AQ-TR-/.test(trade.ref)
      ? null
      : { name: "Trade summary", kind: "sales_contract", status: "Sent", updated: trade.stageNote || "", href: `/hub/trade/${encodeURIComponent(trade.id)}/summary` };
  const rest = trade.documents.filter((doc) => doc.kind !== "trade_summary");
  return [...(summary ? [summary] : []), ...rest].map((doc) => ({ href: doc.href, name: doc.name, ref: trade.ref, status: doc.status || "Sent", issued: doc.updated || "" }));
}

function bucketOf(trade: MemberTrade, step: number | null): Bucket {
  if (trade.stage === "completed" || (step != null && step >= 9)) return "completed";
  if (step == null) return trade.stage === "confirmed" ? "confirmed" : "enquiry";
  if (step <= 2) return "confirmed";
  if (step <= 6) return "pre-shipment";
  if (step === 7) return "in-transit";
  return "arrived";
}

function comingItems(trade: MemberTrade) {
  const items: { ref: string; when: string; title: string; body: string }[] = [];
  if (trade.shipment && trade.shipment !== "Not nominated") items.push({ ref: trade.ref, when: trade.stageNote || "—", title: "Shipment", body: trade.shipment });
  if (trade.payment && trade.payment !== "Not invoiced") items.push({ ref: trade.ref, when: trade.stageNote || "—", title: trade.payment, body: trade.paymentNote });
  return items;
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function withDownload(href: string) {
  if (href.includes("download=")) return href;
  return `${href}${href.includes("?") ? "&" : "?"}download=1`;
}

function pickFile(done: (file: File) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.onchange = () => { const file = input.files?.[0]; if (file) done(file); };
  input.click();
}
