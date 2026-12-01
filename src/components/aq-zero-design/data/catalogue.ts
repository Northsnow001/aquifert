import type { CatalogueProduct, ProductCategory } from '@/components/aq-zero-design/types';
import { IMG } from './images';

/** Products the desk made visible, with this week's published at-cost price. TODO: GET /aq-zero/catalogue. */
export const catalogue: CatalogueProduct[] = [
  { id: 'c1', name: 'Urea granular', category: 'Nitrogen', spec: '46% N · 2 to 4 mm', origin: 'Middle East', incoterm: 'FOB', price: 422, change: -6, minimum: '5,000 MT', packing: 'Bulk', image: IMG.ureaGranular },
  { id: 'c2', name: 'Urea granular', category: 'Nitrogen', spec: '46% N · 2 to 4 mm', origin: 'Egypt', incoterm: 'FOB', price: 517, change: 4, minimum: '5,000 MT', packing: 'Bulk', image: IMG.ureaGranular },
  { id: 'c3', name: 'Urea prilled', category: 'Nitrogen', spec: '46% N · 1 to 2.4 mm', origin: 'China', incoterm: 'FOB', price: 398, change: -3, minimum: '3,000 MT', packing: 'Bagged 50 kg', image: IMG.ureaPrilled },
  { id: 'c4', name: 'DAP', category: 'Phosphate', spec: '18-46-0', origin: 'Morocco', incoterm: 'FOB', price: 618, change: -12, minimum: '3,000 MT', packing: 'Bulk', image: IMG.dap },
  { id: 'c5', name: 'MAP', category: 'Phosphate', spec: '11-52-0', origin: 'Morocco', incoterm: 'FOB', price: 602, change: -8, minimum: '3,000 MT', packing: 'Bulk', image: IMG.map },
  { id: 'c6', name: 'MOP granular', category: 'Potash', spec: '60% K₂O', origin: 'Baltic', incoterm: 'FOB', price: 318, change: 0, minimum: '5,000 MT', packing: 'Bulk', image: IMG.mop },
  { id: 'c7', name: 'Ammonium sulphate', category: 'Sulphur', spec: '21% N · 24% S', origin: 'China', incoterm: 'FOB', price: 132, change: 2, minimum: '5,000 MT', packing: 'Bagged 50 kg', image: IMG.ammoniumSulphate },
  { id: 'c8', name: 'NPK 15-15-15', category: 'Compound', spec: 'Granular compound', origin: 'Baltic', incoterm: 'FOB', price: 405, change: 0, minimum: '2,000 MT', packing: 'Bagged 50 kg', image: IMG.npk },
  { id: 'c9', name: 'CAN 27', category: 'Nitrogen', spec: '27% N · granular', origin: 'Baltic', incoterm: 'FOB', price: 289, change: -4, minimum: '3,000 MT', packing: 'Bagged 50 kg', image: IMG.can },
  { id: 'c10', name: 'UAN 32', category: 'Nitrogen', spec: 'Liquid · 32% N', origin: 'Baltic', incoterm: 'FOB', price: 268, change: 1, minimum: '10,000 MT', packing: 'Liquid bulk', image: IMG.uan },
];

export const CATEGORIES: ProductCategory[] = ['Nitrogen', 'Phosphate', 'Potash', 'Sulphur', 'Compound'];

export const CATEGORY_TEXT: Record<ProductCategory, string> = {
  Nitrogen: 'text-category-nitrogen',
  Phosphate: 'text-category-phosphate',
  Potash: 'text-category-potash',
  Sulphur: 'text-category-sulphur',
  Compound: 'text-category-compound',
};
