import type { FirmOfferRequest } from '@/components/aq-zero-design/types';
import { IMG } from './images';

/** The subscriber's firm offer requests (sample data, matches the admin board). TODO: GET /aq-zero/firm-offers. */

export const FIRM_OFFER_STEPS = ['Request sent', 'Desk reviewing', 'Supplier price confirmed', 'Firm offer issued', 'Accepted, contract drawn up'];

export const firmOfferRequests: FirmOfferRequest[] = [
  {
    id: 'FO-0013', product: 'DAP', quantity: '3,000 MT', destination: 'CFR Tema', image: IMG.dap, requestedOn: 'Fri 27 Nov', state: 'progress', stage: 1,
    note: 'Reply expected Mon 30 Nov', stepDates: ['Fri 27 Nov · 16:40', 'Since Sat 28 Nov · 09:05', 'Waiting on supplier', '—', '—'],
    terms: [
      { label: 'Product', value: 'DAP 18-46-0' }, { label: 'Quantity', value: '3,000 MT (±10%)' }, { label: 'Delivery', value: 'CFR Tema' },
      { label: 'Shipment', value: 'January 2027' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Reference price', value: 'USD 618 /MT FOB' },
    ],
  },
  {
    id: 'FO-0012', product: 'Urea granular', quantity: '5,000 MT', destination: 'CFR Lagos (Apapa)', image: IMG.ureaGranular, requestedOn: 'Mon 23 Nov', state: 'offer', stage: 3,
    note: 'Valid for 21 h', offerPrice: 'USD 448 /MT', validUntil: 'Mon 30 Nov · 08:00', validPct: 44, validLeft: '21 h left of 48 h',
    stepDates: ['Mon 23 Nov · 10:12', 'Mon 23 Nov · 11:30', 'Tue 24 Nov · 15:05', 'Sat 28 Nov · 08:00', 'Waiting on you'],
    terms: [
      { label: 'Product', value: 'Urea granular 46% N' }, { label: 'Quantity', value: '5,000 MT (±10%)' }, { label: 'Delivery', value: 'CFR Lagos (Apapa)' },
      { label: 'Shipment', value: '10 to 20 Dec 2026' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Basis', value: 'FOB Middle East + freight' },
    ],
  },
  {
    id: 'FO-0010', product: 'DAP', quantity: '3,000 MT', destination: 'CFR Tema', image: IMG.dap, requestedOn: 'Tue 17 Nov', state: 'accepted', stage: 5,
    note: 'Now trade AQZ-T-0008', tradeId: 'AQZ-T-0008',
    stepDates: ['Tue 17 Nov · 09:20', 'Tue 17 Nov · 10:02', 'Thu 19 Nov · 12:40', 'Fri 20 Nov · 09:00', 'Tue 24 Nov · 14:18'],
    terms: [
      { label: 'Product', value: 'DAP 18-46-0' }, { label: 'Quantity', value: '3,000 MT' }, { label: 'Delivery', value: 'CFR Tema' },
      { label: 'Shipment', value: '12 to 18 Dec 2026' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Agreed price', value: 'USD 630 /MT CFR' },
    ],
  },
  {
    id: 'FO-0011', product: 'NPK 15-15-15', quantity: '2,000 MT', destination: 'CFR Lagos (Apapa)', image: IMG.npk, requestedOn: 'Mon 9 Nov', state: 'expired', stage: 3,
    note: 'Lapsed Thu 12 Nov', offerPrice: 'USD 441 /MT', validUntil: 'Thu 12 Nov · 08:00', validPct: 0, validLeft: 'This offer has expired',
    stepDates: ['Mon 9 Nov · 13:00', 'Mon 9 Nov · 15:22', 'Tue 10 Nov · 11:45', 'Tue 10 Nov · 08:00', 'Expired Thu 12 Nov'],
    terms: [
      { label: 'Product', value: 'NPK 15-15-15' }, { label: 'Quantity', value: '2,000 MT' }, { label: 'Delivery', value: 'CFR Lagos (Apapa)' },
      { label: 'Shipment', value: 'December 2026' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Packing', value: 'Bagged 50 kg' },
    ],
  },
  {
    id: 'FO-0009', product: 'Urea granular', quantity: '5,000 MT', destination: 'CFR Lagos (Apapa)', image: IMG.ureaGranular, requestedOn: 'Wed 14 Oct', state: 'accepted', stage: 5,
    note: 'Now trade AQZ-T-0007', tradeId: 'AQZ-T-0007',
    stepDates: ['Wed 14 Oct · 10:00', 'Wed 14 Oct · 11:10', 'Thu 15 Oct · 16:30', 'Fri 16 Oct · 09:00', 'Sun 18 Oct · 12:05'],
    terms: [
      { label: 'Product', value: 'Urea granular 46% N' }, { label: 'Quantity', value: '5,000 MT' }, { label: 'Delivery', value: 'CFR Lagos (Apapa)' },
      { label: 'Shipment', value: 'Early Nov 2026' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Agreed price', value: 'USD 448 /MT CFR' },
    ],
  },
];

export const FIRM_OFFER_STATE_META = {
  progress: { label: 'Desk reviewing', group: 'In progress', tone: 'blue' },
  offer: { label: 'Offer issued', group: 'Offer issued', tone: 'orange' },
  accepted: { label: 'Accepted', group: 'Accepted', tone: 'green' },
  expired: { label: 'Expired', group: 'Expired', tone: 'neutral' },
} as const;
