import type { PriceLine, PublishedPrice } from '@/components/aq-zero-design/types';

const zeros = (productCost: string) => [productCost, '0.00', '0.00', '0.00', '0.00', '0.00', '0.00', '0.00'];

/** Review and publish lines for Week 49. TODO: GET /admin/aq-zero/weeks/49/price-lines. */
export const priceLines: PriceLine[] = [
  {
    id: 'hf', name: 'HouseFert', basis: 'FOB', location: 'Nigeria', supplier: 'MATT Ltd', minimum: '690', publishedTotal: '317.00', costs: zeros('317.00'), include: true,
    issues: [{ short: 'Location looks wrong', long: 'This line says FOB Nigeria, but MATT Ltd quoted USD 317 FOB Tianjin in RFQ#026. Nigeria is the destination, not the load port.' }],
  },
  {
    id: 'op', name: 'Opedeen Fertiliser', basis: 'FOB', location: '', supplier: 'Whorl Fert', minimum: '690', publishedTotal: '410.00', costs: zeros('410.00'), include: true,
    issues: [{ short: 'No location', long: 'Subscribers will see FOB with no place. Whorl Fert gave load port India, Netherlands in RFQ#027.' }],
  },
  {
    id: 'ur', name: 'Urea', basis: 'FOB', location: 'China', supplier: 'Matthew Limted', minimum: '', publishedTotal: '400.00', costs: zeros('400.00'), include: true,
    issues: [{ short: 'Minimum order not set', long: 'Add a minimum order so subscribers know the smallest lot. Matthew Limted quoted 500 MT in RFQ#014.' }],
  },
];

export const LIVE_WINDOW = 'Mon 30 Nov 08:00 to Fri 4 Dec 17:00 UK';

/** Live published prices. TODO: GET /admin/aq-zero/published. */
export const publishedPrices: PublishedPrice[] = [
  { id: 'hf', name: 'HouseFert', supplier: 'MATT Ltd', basis: 'FOB', location: 'Nigeria', price: '317.00', rfq: 'RFQ#026', note: 'MATT Ltd quoted FOB Tianjin, and Nigeria is the destination. Check the location before subscribers see it.' },
  { id: 'op', name: 'Opedeen Fertiliser', supplier: 'Whorl Fert', basis: 'FOB', location: '', price: '410.00', rfq: 'RFQ#027', note: 'No location is set. Whorl Fert gave load port India, Netherlands.' },
  { id: 'ur', name: 'Urea', supplier: 'Matthew Limted', basis: 'FOB', location: 'China', price: '400.00', rfq: 'RFQ#014', note: '' },
];
