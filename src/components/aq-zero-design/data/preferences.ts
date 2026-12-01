import type { OptionCard, PreferenceSelection, ProductOption } from '@/components/aq-zero-design/types';
import { IMG } from './images';

/** Options for every preference group, shared by the welcome pop-up and the Preferences page. */
export const COMPANY_TYPES = ['Importer', 'Distributor', 'Blender', 'Retailer', 'Cooperative', 'Trader', 'Grower or farm', 'Other'];
export const COUNTRIES = ['Nigeria', 'South Africa', 'Kenya', 'Ghana', 'Brazil', 'India', 'United Kingdom', 'United States', 'Other'];
export const ORIGINS = ['Middle East', 'Egypt', 'Algeria', 'Nigeria', 'China', 'Baltic', 'Morocco', 'Canada'];
export const REGIONS = ['West Africa', 'East Africa', 'Southern Africa', 'Latin America', 'South Asia', 'Europe', 'North America'];
export const PORTS = ['Lagos (Apapa)', 'Onne', 'Tema', 'Abidjan', 'Mombasa', 'Durban', 'Paranaguá', 'Kandla'];
export const ALERT_TOPICS = ['New weekly prices', 'Firm offer updates', 'Shipment milestones', 'Documents ready', 'Market flashes', 'Price moves over 3%'];
export const DIGESTS = ['Thursday, when prices publish', 'Monday summary', 'Daily digest'];

export const PRODUCT_OPTIONS: ProductOption[] = [
  { id: 'Urea granular', label: 'Urea granular', spec: '46% N', image: IMG.ureaGranular },
  { id: 'Urea prilled', label: 'Urea prilled', spec: '46% N', image: IMG.ureaPrilled },
  { id: 'DAP', label: 'DAP', spec: '18-46-0', image: IMG.dap },
  { id: 'MAP', label: 'MAP', spec: '11-52-0', image: IMG.map },
  { id: 'MOP', label: 'MOP (potash)', spec: '60% K₂O', image: IMG.mop },
  { id: 'Ammonium sulphate', label: 'Ammonium sulphate', spec: '21% N · 24% S', image: IMG.ammoniumSulphate },
  { id: 'NPK 15-15-15', label: 'NPK 15-15-15', spec: 'Compound', image: IMG.npk },
  { id: 'CAN 27', label: 'CAN 27', spec: '27% N', image: IMG.can },
  { id: 'UAN 32', label: 'UAN 32', spec: 'Liquid · 32% N', image: IMG.uan },
];

export const DASHBOARD_MODULES: OptionCard[] = [
  { id: 'prices', label: 'Weekly price board', glyph: '$', desc: 'This week’s at-cost prices for your products, with the change on last week.' },
  { id: 'tracker', label: 'Trade tracker', glyph: '→', desc: 'Every trade from firm offer to delivery, stage by stage.' },
  { id: 'docs', label: 'Shipment and documents', glyph: '≡', desc: 'Vessel, ETA and which documents are in or still due.' },
  { id: 'offers', label: 'Firm offer status', glyph: '✓', desc: 'Open requests, offers issued and how long they stay valid.' },
  { id: 'news', label: 'Market updates', glyph: 'N', desc: 'Telex flashes and AQ View notes on your products and regions.' },
  { id: 'freight', label: 'Freight indicators', glyph: '≈', desc: 'Freight on your routes, to see delivered cost.' },
];

export const CHANNELS: OptionCard[] = [
  { id: 'Email', label: 'Email', glyph: '@', desc: 'Full weekly digest' },
  { id: 'WhatsApp', label: 'WhatsApp', glyph: 'W', desc: 'Short alerts' },
  { id: 'WeChat', label: 'WeChat', glyph: 'C', desc: 'Short alerts' },
  { id: 'In-app', label: 'In-app only', glyph: '●', desc: 'Bell in the header' },
];

/** The subscriber's saved answers. TODO: load from GET /aq-zero/preferences. */
export const DEFAULT_PREFERENCES: PreferenceSelection = {
  biz: ['Importer', 'Distributor'],
  ctry: ['Nigeria', 'Ghana'],
  prod: ['Urea granular', 'DAP', 'NPK 15-15-15'],
  orig: ['Middle East', 'Egypt'],
  reg: ['West Africa'],
  port: ['Lagos (Apapa)', 'Onne', 'Tema'],
  mod: ['prices', 'tracker', 'docs', 'offers', 'news'],
  top: ['New weekly prices', 'Firm offer updates', 'Shipment milestones', 'Documents ready'],
  chan: ['Email', 'WhatsApp'],
  freq: ['Thursday, when prices publish'],
};

export const subscriber = { firstName: 'Ayodeji', fullName: 'Ayodeji Ogunmola', initials: 'AO' };
