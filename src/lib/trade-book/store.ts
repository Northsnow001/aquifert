import "server-only";

import { readDocument, updateDocument } from "@/lib/data/documents";
import { emptyBook } from "@/lib/trade-book/rules";
import type { TradeBook } from "@/lib/trade-book/types";

function bookOf(raw: unknown): TradeBook {
  const blank = emptyBook();
  if (!raw || typeof raw !== "object") return blank;
  const book = raw as Partial<TradeBook>;
  return {
    trades: Array.isArray(book.trades) ? book.trades : [],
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
