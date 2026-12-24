import type { Sampleable, TradeStage } from './common';
import type { TrackerPosition } from './tracker';

export type BuyerTodoKind = 'review_offer' | 'sign_contract' | 'upload_sblc' | 'confirm_consignee';

export interface BuyerTodo {
  id: string;
  kind: BuyerTodoKind;
  title: string;
  note: string;
  actionLabel: string;
  done: boolean;
}

export type BuyerDocStatus = 'auto' | 'accepted' | 'new' | 'needs_signature';
export type BuyerDocType = 'Summary' | 'Offer' | 'Invoice' | 'Contract';

export interface BuyerDocument {
  id: string;
  name: string;
  reference: string;
  sharedAt: string;
  status: BuyerDocStatus;
  type: BuyerDocType;
  href?: string;
}

export interface KeyValue {
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'good' | 'warn' | 'muted';
}

export interface BuyerUpdate {
  id: string;
  at: string;
  kind: string;
  text: string;
  tone: 'blue' | 'green' | 'amber' | 'neutral' | 'orange';
}

export interface BuyerFirmOffer {
  validUntil: string;
  terms: KeyValue[];
  attachments: string[];
}

export interface BuyerTrade extends Sampleable {
  id: string;
  reference: string;
  product: string;
  specification: string;
  quantityLabel: string;
  route: string;
  stage: TradeStage;
  /** Short label for Close trade trades (e.g. "Sourcing", "Firm offer"). */
  statusLabel: string;
  trackerStep: TrackerPosition;
  title: string;
  subtitle: string;
  facts: KeyValue[];
  shipmentNote: string;
  paymentNote: string;
  documentsNote: string;
  nextStep: string;
  nextStepLabel: string;
  trackNote: string;
  todos: BuyerTodo[];
  documents: BuyerDocument[];
  comingNext: { name: string; when: string }[];
  updates: BuyerUpdate[];
  payment: KeyValue[];
  shipment: KeyValue[];
  offer?: BuyerFirmOffer;
  email: string;
}

export interface TradeSummaryData {
  reference: string;
  tradeReference: string;
  generatedAt: string;
  version: 'interim' | 'final';
  parties: KeyValue[];
  product: KeyValue[];
  financial: KeyValue[];
  balanceOutstanding: string;
  timelineNotes: string[];
  timelineDates: Partial<Record<number, string>>;
  documents: { name: string; reference: string; date: string; status: string }[];
}
