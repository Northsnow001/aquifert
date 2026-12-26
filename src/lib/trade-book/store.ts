import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import { emptyBook } from "@/lib/trade-book/rules";
import type { BookTrade, TradeBook } from "@/lib/trade-book/types";

function tradeOf(trade: BookTrade): BookTrade {
  return {
    ...trade,
    vesselName: trade.vesselName || "",
    vesselImo: trade.vesselImo || "",
    loadingWindowStart: trade.loadingWindowStart || "",
    loadingWindowEnd: trade.loadingWindowEnd || "",
    arrivedAt: trade.arrivedAt || "",
    berthedAt: trade.berthedAt || "",
    dischargedAt: trade.dischargedAt || "",
    outturnMt: Number(trade.outturnMt) || 0,
  };
}

function bookOf(raw: unknown): TradeBook {
  const blank = emptyBook();
  if (!raw || typeof raw !== "object") return blank;
  const book = raw as Partial<TradeBook>;
  return {
    trades: Array.isArray(book.trades) ? book.trades.map(tradeOf) : [],
    documents: Array.isArray(book.documents) ? book.documents : [],
    versions: Array.isArray(book.versions) ? book.versions : [],
    comparisons: Array.isArray(book.comparisons) ? book.comparisons : [],
    requests: Array.isArray(book.requests) ? book.requests : [],
    links: Array.isArray(book.links) ? book.links : [],
    sends: Array.isArray(book.sends) ? book.sends : [],
    signing: Array.isArray(book.signing) ? book.signing : [],
    summaries: Array.isArray(book.summaries) ? book.summaries : [],
    payments: Array.isArray(book.payments) ? book.payments : [],
    audit: Array.isArray(book.audit) ? book.audit : [],
    cadences: Array.isArray(book.cadences) ? book.cadences : [],
    milestones: Array.isArray(book.milestones) ? book.milestones : [],
    cargoMessages: Array.isArray(book.cargoMessages) ? book.cargoMessages : [],
    templates: Array.isArray(book.templates) ? book.templates : [],
    vesselTracks: Array.isArray(book.vesselTracks) ? book.vesselTracks : [],
    vesselEvents: Array.isArray(book.vesselEvents) ? book.vesselEvents : [],
    portalUpdates: Array.isArray(book.portalUpdates) ? book.portalUpdates : [],
  };
}

export async function readTradeBook() {
  return bookOf(await readDocument("trade-book"));
}

export async function changeTradeBook<T>(change: (book: TradeBook) => { book: TradeBook; result: T } | Promise<{ book: TradeBook; result: T }>) {
  let result: T | undefined;
  await updateDocument("trade-book", async (current) => {
    const next = await change(bookOf(current));
    result = next.result;
    return next.book;
  });
  return result as T;
}

export function tradeByRef(book: TradeBook, ref: string) {
  const wanted = decodeURIComponent(ref).trim();
  return book.trades.find((trade) => trade.ref === wanted || trade.id === wanted || trade.dealId === wanted) ?? null;
}
