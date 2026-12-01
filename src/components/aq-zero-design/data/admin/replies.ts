import type { ReplyStatus, SupplierReply } from '@/components/aq-zero-design/types';

/**
 * Week 49 WeChat replies visible in the live admin. The other 60 load from the API.
 * TODO: GET /admin/aq-zero/weeks/:id/replies (paginated).
 */
export const supplierReplies: SupplierReply[] = [
  { id: 'r1', day: 'Fri 20 Nov', time: '10:41', supplier: null, message: 'Example: Urea granular 46%, USD 500/MT, FOB Tianjin china, 3000 MT, big bags, shipment December, valid 3 days.', product: 'Urea', price: 500, basis: 'FOB', location: '', messageLocation: 'Tianjin' },
  { id: 'r2', day: 'Fri 20 Nov', time: '10:37', supplier: null, message: 'Urea granular 46%, USD 600/MT, FOB Qingdao, 5000 MT, big bags, shipment December, valid 3 days.', product: 'Urea', price: 600, basis: 'FOB', location: '', messageLocation: 'Qingdao' },
  { id: 'r3', day: 'Fri 20 Nov', time: '10:03', supplier: 'Matthew Limted', message: 'AQ Trade ID: rfq#067 Product: NPK Qtty: 3500MT Packing: Big Bags Price: 100 FOB Shipping: December || Tianjin', product: 'NPK', price: 100, basis: 'FOB', location: '', messageLocation: 'Tianjin' },
  { id: 'r4', day: 'Fri 20 Nov', time: '09:06', supplier: null, message: '—', product: 'NPK', price: 0, basis: '', location: '', messageLocation: '' },
  { id: 'r5', day: 'Thu 19 Nov', time: '17:42', supplier: null, message: '560 USD/MT, FOB Qingdao', product: 'NPK', price: 560, basis: 'FOB', location: '', messageLocation: 'Qingdao' },
  { id: 'r6', day: 'Thu 19 Nov', time: '17:34', supplier: null, message: 'Urea granular 46%, USD 850/MT, FOB Qingdao, 5000 MT, 50 kg bags, shipment December, valid 3 days.', product: 'Urea', price: 850, basis: 'FOB', location: 'Tianjin', messageLocation: 'Qingdao' },
  { id: 'r7', day: 'Thu 19 Nov', time: '—', supplier: null, message: 'Urea granular, USD 395/t, FOB Qingdao, 5000 MT, 50 kg bags…', product: 'Urea', price: 395, basis: 'FOB', location: 'Tianjin', messageLocation: 'Qingdao' },
  { id: 'a1', day: 'Sat 21 Nov', time: '17:53', supplier: 'MATT Ltd', message: 'Aquifert RFQ rfq#026 Product: HouseFert Qty: 690 MT Dest: Nigeria Timing: march 2027 usd 317 FOB Tianjin', product: 'HouseFert', price: 317, basis: 'FOB', location: 'Tianjin', messageLocation: 'Tianjin' },
  { id: 'a2', day: 'Sat 21 Nov', time: '17:53', supplier: 'Whorl Fert', message: 'RFQ No. rfq#027 Product: Opedeen Fertiliser USD/MT: 410 Incoterms: FOB Qty: 690 MT Load port: India, Netherlands Validity: 4months from today', product: 'Opedeen Fertiliser', price: 410, basis: 'FOB', location: '', messageLocation: 'India, Netherlands' },
  { id: 'a3', day: 'Sat 21 Nov', time: '17:53', supplier: 'Matthew Limted', message: 'RFQ Notice 11-13 Aquifert RFQ rfq#014 Product: Urea Qty: 500 MT Dest: China Timing: 2 weeks. Urea 500 MT BULK USD 400 FOB Tianjion China Shipment: November', product: 'Urea', price: 400, basis: 'FOB', location: 'Tianjin', messageLocation: 'Tianjin' },
];

export const initialReplyStatus: Record<string, ReplyStatus> = {
  r1: 'check', r2: 'check', r3: 'check', r4: 'check', r5: 'check', r6: 'check', r7: 'check', a1: 'accepted', a2: 'accepted', a3: 'accepted',
};

/** Totals for the whole week (only 10 replies are in the mocks). */
export const WEEK_TOTALS = { check: 67, accepted: 3, rejected: 0, all: 70 };

export const SUPPLIERS = ['Matthew Limted', 'MATT Ltd', 'Whorl Fert', 'Campbell Inc'];
