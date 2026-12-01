import type { Incoterm, ProductCategory, Tone } from './common';

export type CycleStepState = 'done' | 'warn' | 'todo';
export type CycleFocus = 'open' | 'request' | 'close' | 'check' | 'publish' | 'live';

export interface CycleStep {
  id: CycleFocus;
  label: string;
  sub: string;
  state: CycleStepState;
  to: string;
}

export interface OverviewTask {
  id: number;
  title: string;
  tag: string;
  tone: Tone;
  body: string;
  to: string;
  cta: string;
}

export interface Milestone {
  label: string;
  value: string;
  note: string;
  done: boolean;
}

export interface PriceWeek {
  num: number;
  title: string;
  range: string;
  status: string;
  tone: Tone;
  deadline: string;
  replies: string;
  canSend: boolean;
  accepted: number;
  needsCheck: number;
  published: number;
  hasLinks: boolean;
  milestones: Milestone[];
}

export type ReplyStatus = 'check' | 'accepted' | 'rejected';

export interface SupplierReply {
  id: string;
  day: string;
  time: string;
  supplier: string | null;
  message: string;
  product: string;
  price: number;
  basis: Incoterm | '';
  /** Location we read from the message. */
  location: string;
  /** Location the message actually mentions. */
  messageLocation: string;
}

export interface ReplyFlag {
  label: string;
  why: string;
  tone: 'orange' | 'red' | 'amber';
}

export interface SupplierQuote {
  id: string;
  rfq: string;
  date: string;
  time: string;
  supplier: string | null;
  product: string;
  price: string;
  basis: Incoterm;
  place: string;
  quantity: string;
  shipment: string;
  message: string;
  kind: 'Weekly' | 'RFQ reply';
  source: 'WeChat' | 'Email' | 'WhatsApp' | 'Manual';
}

export const COST_LINE_LABELS = [
  'Product cost',
  'Freight',
  'Insurance',
  'Port, handling and storage',
  'Inspection and testing',
  'Finance and bank charges',
  'Duties and taxes',
  'Other',
] as const;

export interface PriceLineIssue {
  short: string;
  long: string;
}

export interface PriceLine {
  id: string;
  name: string;
  basis: Incoterm;
  location: string;
  supplier: string;
  minimum: string;
  /** Last published total, to detect changes. */
  publishedTotal: string;
  /** Eight cost lines as typed (strings so the inputs keep what the user typed). */
  costs: string[];
  include: boolean;
  issues: PriceLineIssue[];
}

export interface PublishedPrice {
  id: string;
  name: string;
  supplier: string;
  basis: Incoterm;
  location: string;
  price: string;
  rfq: string;
  note: string;
  validLabel?: string;
  visibility?: string;
  costs?: { label: string; amount: string }[];
}

export interface AdminCatalogueProduct {
  key: string;
  code: string;
  name: string;
  suggestedCategory: string;
  livePrice: string;
  category: string;
  minimum: string;
  visible: boolean;
}

export type OfferColumn = 0 | 1 | 2 | 3 | 4;

export interface AdminFirmOffer {
  id: string;
  column: OfferColumn;
  product: string;
  quantity: string;
  destination: string;
  member: string;
  chip: string;
  tone: Tone;
  status: string;
  price: string;
  sla?: { label: string; left: string; pct: number; tone: 'orange' | 'blue' };
  terms: { label: string; value: string }[];
  log: { what: string; when: string; done: boolean }[];
  tradeId?: string;
}

export interface WelcomeQuestion {
  label: string;
  step: number;
  options: number;
  shown: boolean;
  required: boolean;
}

export interface AqZeroSettings {
  available: boolean;
  times: [string, string, string, string];
  currency: 'USD' | 'EUR' | 'GBP';
  priceAlertPercent: string;
  planLabel: string;
  annualLabel: string;
  defaultMinimum: string;
  replyHours: string;
  terms: string;
  autoOpen: boolean;
  secondApproval: boolean;
  message: string;
  questions: WelcomeQuestion[];
}
