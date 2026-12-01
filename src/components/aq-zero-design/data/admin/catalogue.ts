import type { AdminCatalogueProduct, ProductCategory } from '@/components/aq-zero-design/types';

/** Admin product catalogue (P-001 to P-012 plus the three products with live prices). TODO: GET /admin/aq-zero/catalogue. */
const base: [string, string, ProductCategory | '', string?][] = [
  ['P-001', '14-46-0+1S', 'Phosphate'], ['P-002', 'AKP', 'Phosphate'], ['P-003', 'Ammonium Nitrate', 'Nitrogen'], ['P-004', 'Ammonium Sulphate', 'Sulphur'],
  ['P-005', 'Ammonium Sulphate (Crystalline)', 'Sulphur'], ['P-006', 'Ammonium Sulphate (Granular)', 'Sulphur'], ['P-007', 'Ammonium Sulphate Capro grade (Powder)', 'Sulphur'],
  ['P-008', 'Ammonium Sulphate Capro Gran', 'Sulphur'], ['P-009', 'Amsul', 'Sulphur'], ['P-010', 'Amsul Capro Crystal', 'Sulphur'], ['P-011', 'Amsul Capro Gran', 'Sulphur'],
  ['P-012', 'APP 10-34', 'Phosphate'],
  // Codes for these three weren't visible in the live admin. TODO: load real product codes.
  ['P-[ID]', 'HouseFert', '', '317.00'], ['P-[ID]', 'Opedeen Fertiliser', '', '410.00'], ['P-[ID]', 'Urea', 'Nitrogen', '400.00'],
];

export const adminCatalogue: AdminCatalogueProduct[] = base.map(([code, name, suggested, price], i) => ({
  key: `k${i}`, code, name, suggestedCategory: suggested, livePrice: price ?? '', category: '', minimum: '', visible: false,
}));
