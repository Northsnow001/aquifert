import type { Incoterm, ProductCategory, Tone } from './common';

/** Every preference group is multi-select. Keys match the welcome pop-up and the Preferences page. */
export type PreferenceGroup = 'biz' | 'ctry' | 'prod' | 'orig' | 'reg' | 'port' | 'mod' | 'top' | 'chan' | 'freq';
export type PreferenceSelection = Record<PreferenceGroup, string[]>;

export type DashboardModule = 'prices' | 'tracker' | 'docs' | 'offers' | 'news' | 'freight';

export interface OptionCard {
  id: string;
  label: string;
  desc?: string;
  glyph?: string;
  spec?: string;
  image?: string;
}

export interface ProductOption {
  id: string;
  label: string;
  spec: string;
  image: string;
}

export interface PriceTile {
  id: string;
  name: string;
  origin: string;
  incoterm: Incoterm;
  image: string;
  currency?: string;
  price: number;
  /** Shown under the figure, for example "USD per MT · FOB". */
  unit?: string;
  /** Change versus last week's published price, per MT. */
  change: number;
  /** False when no earlier published price is stored. */
  changeKnown?: boolean;
  /** Last 8 weeks of published prices, oldest first. */
  history: number[];
}

export type TradeStageIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface TradeDocument {
  name: string;
  received: boolean;
  /** "Received 20 Oct" or a due note such as "Due before arrival". */
  note: string;
}

export interface ZeroTrade {
  id: string;
  tabLabel: string;
  title: string;
  route: string;
  image: string;
  status: string;
  statusTone: Tone;
  contractValue: string;
  nextMilestone: string;
  /** Current stage (0 = firm offer accepted … 6 = delivered). */
  stage: TradeStageIndex;
  stageDates: string[];
  from: string;
  fromWhen: string;
  to: string;
  toWhen: string;
  /** 0 to 1: drives the vessel position on the route arc. */
  progress: number;
  vessel: string;
  quantity: string;
  voyage: string;
  documents: TradeDocument[];
}

export interface NewsItem {
  id: string;
  tag: string;
  title: string;
  meta: string;
  image: string;
  href?: string;
}

export interface CatalogueProduct {
  id: string;
  name: string;
  category: ProductCategory;
  spec: string;
  origin: string;
  incoterm: Incoterm;
  price: number;
  currency?: string;
  change: number;
  changeKnown?: boolean;
  minimum: string;
  packing: string;
  image: string;
}

export type FirmOfferState = 'progress' | 'offer' | 'accepted' | 'expired';

export interface FirmOfferRequest {
  id: string;
  product: string;
  quantity: string;
  destination: string;
  image: string;
  requestedOn: string;
  state: FirmOfferState;
  /** Index of the current tracking step (0 to 4). */
  stage: number;
  note: string;
  stepDates: string[];
  terms: { label: string; value: string }[];
  offerPrice?: string;
  validUntil?: string;
  /** 0 to 100: share of the reply window still left. */
  validPct?: number;
  validLeft?: string;
  tradeId?: string;
}

export interface CategoryMeta {
  label: ProductCategory;
  className: string;
}
