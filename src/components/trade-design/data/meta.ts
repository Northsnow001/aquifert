import type { CloseTradeStatus } from "@/components/trade-design/types";

export const CLOSE_TRADE_STATUS_META: Record<
  CloseTradeStatus,
  { label: string; sub: string; next: string; line: string; tone: "orange" | "green" | "amber" | "blue"; dot: string }
> = {
  needs_matt: { label: "Needs Matt", sub: "Supplier and margin to pick", next: "Matt to pick the supplier and margin", line: "Trade Negotiation · costing and margin", tone: "orange", dot: "bg-orange" },
  firm_interest: { label: "Firm interest", sub: "Buyer said yes", next: "Prepare the firm offer", line: "Trade Negotiation · sourcing", tone: "green", dot: "bg-green" },
  fo_to_review: { label: "FO to review", sub: "Firm offer waiting to send", next: "Review and send the firm offer", line: "Trade Negotiation · firm offer to send", tone: "amber", dot: "bg-[#D9A400]" },
  sent_to_buyer: { label: "Sent to buyer", sub: "Waiting on the buyer", next: "Waiting on the buyer", line: "Trade Negotiation · waiting for the buyer", tone: "blue", dot: "bg-blue" },
};

export const DOC_GROUP_META = {
  contract: { title: "Contract and payment", note: "agreed with the buyer" },
  supplier: { title: "Supplier order", note: "agreed with the supplier" },
  quality: { title: "Quality and origin", note: "buyer gets Aquifert copies" },
  shipping: { title: "Shipping", note: "issued at loading" },
} as const;
