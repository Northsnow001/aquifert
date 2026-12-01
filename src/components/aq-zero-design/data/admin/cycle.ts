import type { CycleStep, OverviewTask, PriceWeek } from '@/components/aq-zero-design/types';

/** Week 49 data from the live admin, where it was visible. TODO: GET /admin/aq-zero/cycle. */

export const CYCLE_STEPS: CycleStep[] = [
  { id: 'open', label: 'Week opened', sub: 'Week 49, 2026', state: 'done', to: '/admin/aq-zero/weeks' },
  { id: 'request', label: 'WeChat request', sub: 'Sent Thu 26 Nov, 09:00', state: 'done', to: '/admin/aq-zero/weeks' },
  { id: 'close', label: 'Replies close', sub: 'Fri 27 Nov, 17:00 · 70 replies', state: 'done', to: '/admin/aq-zero/supplier-quotes' },
  { id: 'check', label: 'Check prices', sub: '67 replies still need a check', state: 'warn', to: '/admin/aq-zero/supplier-prices' },
  { id: 'publish', label: 'Review and publish', sub: '3 prices published', state: 'done', to: '/admin/aq-zero/review' },
  { id: 'live', label: 'Live to subscribers', sub: 'Mon 30 Nov 08:00 to Fri 4 Dec 17:00', state: 'todo', to: '/admin/aq-zero/published' },
];

export const overviewTasks: OverviewTask[] = [
  { id: 1, title: 'Check 67 supplier replies', tag: 'Urgent', tone: 'orange', body: 'Most replies are Unmatched. Match each to a supplier, then accept or reject. Two look wrong: an NPK at USD 0.00 and one at USD 100.00.', to: '/admin/aq-zero/supplier-prices', cta: 'Check now' },
  { id: 2, title: 'Make products visible to subscribers', tag: 'Subscribers see nothing', tone: 'red', body: 'No product in the catalogue is marked visible, so the subscriber catalogue is empty even though 3 prices are live.', to: '/admin/aq-zero/catalogue', cta: 'Open catalogue' },
  { id: 3, title: 'Fix the location on 2 live prices', tag: 'Data check', tone: 'orange', body: 'HouseFert shows FOB Nigeria but MATT Ltd quoted FOB Tianjin. Opedeen Fertiliser has no location.', to: '/admin/aq-zero/review', cta: 'Review' },
  { id: 4, title: 'Fill in 4 empty settings', tag: 'Set-up', tone: 'blue', body: 'Firm offer terms, plan price label, annual price label and default minimum quantity (MT) are blank.', to: '/admin/aq-zero/settings', cta: 'Settings' },
  { id: 5, title: 'Publish Week 49', tag: 'Done', tone: 'green', body: '3 prices are published and go live Mon 30 Nov, 08:00 UK.', to: '/admin/aq-zero/published', cta: 'View' },
];

export const overviewLive = [
  { name: 'HouseFert', meta: 'FOB Nigeria · MATT Ltd', price: 'USD 317.00' },
  { name: 'Opedeen Fertiliser', meta: 'FOB · no location · Whorl Fert', price: 'USD 410.00' },
  { name: 'Urea', meta: 'FOB China · Matthew Limted', price: 'USD 400.00' },
];

export const overviewReplies = [
  { product: 'Urea', price: 'USD 500.00', meta: 'Unmatched supplier · Fri 20 Nov, 10:41', tone: 'muted' as const },
  { product: 'Urea', price: 'USD 600.00', meta: 'Unmatched supplier · Fri 20 Nov, 10:37', tone: 'muted' as const },
  { product: 'NPK', price: 'USD 100.00', meta: 'Matthew Limted · far below other NPK replies', tone: 'warn' as const },
  { product: 'NPK', price: 'USD 0.00', meta: 'No price read from the message', tone: 'bad' as const },
];

const ms = (label: string, value: string, note: string, done: boolean) => ({ label, value, note, done });

export function priceWeeks(week50Open: boolean): PriceWeek[] {
  return [
    {
      num: 50, title: 'Week 50, 2026', range: 'Prices valid Mon 7 Dec to Fri 11 Dec', status: week50Open ? 'Collecting replies' : 'Opens automatically', tone: week50Open ? 'blue' : 'neutral',
      deadline: 'Fri 4 Dec 2026, 17:00 UK', replies: week50Open ? '0' : '—', canSend: week50Open, accepted: 0, needsCheck: 0, published: 0, hasLinks: false,
      milestones: [ms('Request', 'Thu 3 Dec, 09:00', 'WeChat to suppliers', false), ms('Deadline', 'Fri 4 Dec, 17:00', 'Replies close', false), ms('Publish', 'Mon 7 Dec, 08:00', 'Goes live to subscribers', false), ms('Valid until', 'Fri 11 Dec, 17:00', 'Prices expire', false)],
    },
    {
      num: 49, title: 'Week 49, 2026', range: 'Prices valid Mon 30 Nov to Fri 4 Dec', status: 'Published', tone: 'green',
      deadline: 'Fri 27 Nov 2026, 17:00 UK', replies: '70', canSend: true, accepted: 3, needsCheck: 67, published: 3, hasLinks: true,
      milestones: [ms('Request', 'Thu 26 Nov, 09:00', 'Sent on WeChat', true), ms('Deadline', 'Fri 27 Nov, 17:00', '70 replies in', true), ms('Publish', 'Mon 30 Nov, 08:00', '3 prices published', true), ms('Valid until', 'Fri 4 Dec, 17:00', 'Then Week 50 takes over', false)],
    },
  ];
}

export const WECHAT_REQUEST =
  "Please send this week's prices for the products below. For each product include price, currency, basis (FOB, CFR, CIF, FCA or DAP), port or location, minimum and maximum quantity in MT, packing, loading window and how long the offer is valid. Reference: {reference}.";
