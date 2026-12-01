import type { AdminFirmOffer } from '@/components/aq-zero-design/types';

/** Sample firm offer requests (the live admin has none yet). They match the subscriber Firm offers screen. */
export const OFFER_COLUMNS = ['New', 'Desk reviewing', 'Supplier confirmed', 'Offer issued', 'Closed'];

const member = 'Ayodeji Ogunmola';

export const adminFirmOffers: AdminFirmOffer[] = [
  {
    id: 'FO-0013', column: 1, product: 'DAP', quantity: '3,000 MT', destination: 'CFR Tema', member, chip: 'Due in 5 h', tone: 'orange', status: 'Desk reviewing', price: '',
    sla: { label: 'Reply due Sun 29 Nov, 16:40', left: '5 h left', pct: 90, tone: 'orange' },
    terms: [{ label: 'Received', value: 'Fri 27 Nov, 16:40' }, { label: 'Shipment', value: 'January 2027' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Reference price', value: 'USD 618 /MT FOB' }],
    log: [{ what: 'Request received', when: 'Fri 27 Nov 16:40', done: true }, { what: 'Desk started review', when: 'Sat 28 Nov 09:05', done: true }, { what: 'Waiting on supplier price', when: 'now', done: false }],
  },
  {
    id: 'FO-0012', column: 3, product: 'Urea granular', quantity: '5,000 MT', destination: 'CFR Lagos (Apapa)', member, chip: 'Buyer: 20 h', tone: 'blue', status: 'Offer issued', price: '448.00',
    sla: { label: 'Offer valid until Mon 30 Nov, 08:00', left: '20 h left', pct: 58, tone: 'blue' },
    terms: [{ label: 'Offer', value: 'USD 448 /MT CFR' }, { label: 'Shipment', value: '10 to 20 Dec 2026' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Basis', value: 'FOB Middle East + freight' }],
    log: [{ what: 'Request received', when: 'Mon 23 Nov 10:12', done: true }, { what: 'Supplier price confirmed', when: 'Tue 24 Nov 15:05', done: true }, { what: 'Firm offer issued', when: 'Sat 28 Nov 08:00', done: true }, { what: 'Waiting on buyer', when: 'now', done: false }],
  },
  {
    id: 'FO-0010', column: 4, product: 'DAP', quantity: '3,000 MT', destination: 'CFR Tema', member, chip: 'Accepted', tone: 'green', status: 'Accepted', price: '', tradeId: 'AQZ-T-0008',
    terms: [{ label: 'Agreed price', value: 'USD 630 /MT CFR' }, { label: 'Shipment', value: '12 to 18 Dec 2026' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Trade', value: 'AQZ-T-0008' }],
    log: [{ what: 'Request received', when: 'Tue 17 Nov 09:20', done: true }, { what: 'Firm offer issued', when: 'Fri 20 Nov 09:00', done: true }, { what: 'Accepted by buyer', when: 'Tue 24 Nov 14:18', done: true }],
  },
  {
    id: 'FO-0011', column: 4, product: 'NPK 15-15-15', quantity: '2,000 MT', destination: 'CFR Lagos (Apapa)', member, chip: 'Expired', tone: 'neutral', status: 'Expired', price: '',
    terms: [{ label: 'Offer', value: 'USD 441 /MT' }, { label: 'Shipment', value: 'December 2026' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Packing', value: 'Bagged 50 kg' }],
    log: [{ what: 'Request received', when: 'Mon 9 Nov 13:00', done: true }, { what: 'Firm offer issued', when: 'Tue 10 Nov 08:00', done: true }, { what: 'Expired without reply', when: 'Thu 12 Nov 08:00', done: false }],
  },
  {
    id: 'FO-0009', column: 4, product: 'Urea granular', quantity: '5,000 MT', destination: 'CFR Lagos (Apapa)', member, chip: 'Accepted', tone: 'green', status: 'Accepted', price: '', tradeId: 'AQZ-T-0007',
    terms: [{ label: 'Agreed price', value: 'USD 448 /MT CFR' }, { label: 'Shipment', value: 'Early Nov 2026' }, { label: 'Payment', value: 'LC at sight' }, { label: 'Trade', value: 'AQZ-T-0007' }],
    log: [{ what: 'Request received', when: 'Wed 14 Oct 10:00', done: true }, { what: 'Firm offer issued', when: 'Fri 16 Oct 09:00', done: true }, { what: 'Accepted by buyer', when: 'Sun 18 Oct 12:05', done: true }],
  },
];
