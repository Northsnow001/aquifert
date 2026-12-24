import type { AuditEvent, Channel, Incoterm, Sampleable } from './common';

export type CloseTradeStatus = 'needs_matt' | 'firm_interest' | 'fo_to_review' | 'sent_to_buyer';

export interface CloseTradeRow extends Sampleable {
  id: string;
  reference: string;
  product: string;
  specification: string;
  buyerName: string;
  quantityMT: number;
  destination?: string;
  status: CloseTradeStatus;
}

export interface DeskTrade {
  id: string;
  reference: string;
  status: string;
  buyerPlan: string;
  product: string;
  specification: string;
  quantityMT: number;
  incoterm: Incoterm;
  destination: string;
  packing: string;
  payment: string;
  origin: string;
  shipment: string;
  buyer: { name: string; phone: string; email: string };
  buyerPricePerMT: number;
  /** Desk only: never sent to the buyer. */
  supplier: { name: string; costPerMT: number; marginPct: number; marginPerMT: number; chosenBy: string };
  trackerStep: number;
}

export type QuoteDocType = 'COA' | 'TDS' | 'Product photos' | 'Firm offer';
export type QuoteDocStatus = 'missing' | 'requested' | 'received';

export interface SupplierQuote {
  id: string;
  supplierName: string;
  pricePerMT: number;
  quantityMT: number;
  channel: Channel;
  receivedAt: string;
  terms: string;
  chosen: boolean;
  onShortlist: boolean;
  documents: { type: QuoteDocType; status: QuoteDocStatus }[];
  messages: { at: string; author: string; text: string; subject?: string; files?: { id: string; filename: string }[] }[];
}

export interface FirmOfferCheck {
  id: string;
  label: string;
  detail: string;
}

export interface FirmOfferDraft {
  subject: string;
  personalNote: string;
  letter: string;
  validityHours: number;
  signedBy: string;
  packFiles: string[];
  checks: FirmOfferCheck[];
}

export interface ThreadMessage {
  id: string;
  kind: 'note' | 'desk' | 'buyer';
  text: string;
  at: string;
}

export interface AuditGroup {
  title: string;
  accent: 'blue' | 'green';
  events: AuditEvent[];
}
