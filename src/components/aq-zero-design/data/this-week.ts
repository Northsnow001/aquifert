import type { NewsItem, PriceTile, ZeroTrade } from '@/components/aq-zero-design/types';
import { IMG } from './images';

/** AQ Zero · This week. Illustrative prices for design review. TODO: GET /aq-zero/this-week. */

export const weekInfo = {
  label: 'Week 48 · Prices published Thu 26 Nov',
  nextRelease: 'Thu 3 Dec 2026',
  stats: [
    { label: 'Open trades', value: '2' },
    { label: 'Offers for you', value: '1' },
    { label: 'Documents due', value: '2' },
    { label: 'Next prices', value: 'Thu 3 Dec' },
  ],
};

export const priceBoard: PriceTile[] = [
  { id: 'ug-me', name: 'Urea granular', origin: 'Middle East', incoterm: 'FOB', image: IMG.ureaGranular, price: 422, change: -6, history: [452, 446, 441, 438, 436, 431, 428, 422] },
  { id: 'ug-eg', name: 'Urea granular', origin: 'Egypt', incoterm: 'FOB', image: IMG.ureaGranular, price: 517, change: 4, history: [498, 502, 505, 508, 510, 509, 513, 517] },
  { id: 'dap-ma', name: 'DAP', origin: 'Morocco', incoterm: 'FOB', image: IMG.dap, price: 618, change: -12, history: [648, 645, 641, 640, 636, 632, 630, 618] },
  { id: 'npk-bl', name: 'NPK 15-15-15', origin: 'Baltic', incoterm: 'FOB', image: IMG.npk, price: 405, change: 0, history: [398, 401, 403, 404, 405, 406, 405, 405] },
];

export const TRADE_STAGES = ['Firm offer accepted', 'Contract signed', 'Payment / LC', 'Loading', 'In transit', 'Arrival and discharge', 'Delivered'];

const doc = (name: string, received: boolean, note: string) => ({ name, received, note: received ? `Received ${note}` : note });

export const trades: ZeroTrade[] = [
  {
    id: 'AQZ-T-0007', tabLabel: 'AQZ-T-0007 · Urea', title: 'Urea granular · 5,000 MT', route: 'FOB Middle East → CFR Lagos (Apapa)', image: IMG.ureaGranular,
    status: 'In transit', statusTone: 'blue', contractValue: 'USD 2,240,000', nextMilestone: 'Arrival · ETA Thu 3 Dec',
    stage: 4, stageDates: ['18 Oct', '20 Oct', 'LC opened 24 Oct', '3 to 6 Nov', 'Since 6 Nov', 'ETA 3 Dec', 'Expected mid Dec'],
    from: 'Load port · Middle East', fromWhen: 'Sailed 6 Nov', to: 'Lagos (Apapa)', toWhen: 'ETA 3 Dec · 4 days',
    // TODO: vessel name from the trade record.
    progress: 0.78, vessel: 'MV [VESSEL NAME]', quantity: '5,000 MT', voyage: '78% complete',
    documents: [
      doc('Sales contract', true, '20 Oct'), doc('Proforma invoice', true, '20 Oct'), doc('Letter of credit', true, '24 Oct'),
      doc('Bill of lading', true, '6 Nov'), doc('Certificate of origin', true, '7 Nov'), doc('Quality and quantity certificate', true, '7 Nov'),
      doc('Form M (import permit)', false, 'Due before arrival'), doc('Discharge survey report', false, 'On arrival'),
    ],
  },
  {
    id: 'AQZ-T-0008', tabLabel: 'AQZ-T-0008 · DAP', title: 'DAP · 3,000 MT', route: 'FOB Morocco → CFR Tema', image: IMG.dap,
    status: 'Awaiting payment', statusTone: 'orange', contractValue: 'USD 1,890,000', nextMilestone: 'Open LC · by Fri 4 Dec',
    stage: 2, stageDates: ['24 Nov', '27 Nov', 'Due 4 Dec', 'Laycan 12 to 18 Dec', '—', '—', '—'],
    from: 'Load port · Morocco', fromWhen: 'Laycan 12 to 18 Dec', to: 'Tema', toWhen: 'ETA early Jan',
    progress: 0, vessel: 'To be nominated', quantity: '3,000 MT', voyage: 'Not sailed',
    documents: [
      doc('Sales contract', true, '27 Nov'), doc('Proforma invoice', true, '27 Nov'), doc('Letter of credit', false, 'Due 4 Dec'),
      doc('Bill of lading', false, 'After loading'), doc('Certificate of origin', false, 'After loading'), doc('Quality and quantity certificate', false, 'After loading'),
    ],
  },
];

export const marketNews: NewsItem[] = [
  { id: 'n1', tag: 'Nitrogen · Iran', title: 'Iranian gas rationing cuts methanol and ammonia units. Urea output at risk within 72 hours.', meta: '26 Nov · 17:13', image: IMG.newsRefinery },
  { id: 'n2', tag: 'AQ View', title: 'Paper forward curve and Iran urea: waiting for India to do the work', meta: 'Aquifert Desk · 23 Nov', image: IMG.ureaGranular },
  { id: 'n3', tag: 'Phosphate · FFA', title: 'W48 freight heat map: where the market is working this week', meta: '26 Nov · 09:56', image: IMG.newsTrucks },
];

export const aquibotPrompts = ['Why did urea fob Middle East fall this week?', 'When will my vessel reach Lagos?', 'Which documents are still missing?'];
