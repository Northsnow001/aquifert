/** Navigation data. TODO: drive the counters from the API. */

export interface AdminNavItem {
  id: string;
  label: string;
  mark: string;
  to: string;
  badge?: string;
  tone?: 'warn' | 'info' | 'ok';
}

export const ADMIN_GROUPS_TOP = ['Overview', 'Content', 'Publishing', 'Library', 'AQ modules', 'Calculators', 'Desk'];
export const ADMIN_GROUPS_BOTTOM = ['Trade book', 'Aquifert repository', 'Assistant', 'Members', 'Move'];

export const ADMIN_SECTIONS: { title: string; items: AdminNavItem[] }[] = [
  {
    title: 'Weekly cycle',
    items: [
      { id: 'overview', label: 'Overview', mark: '•', to: '/admin/aq-zero' },
      { id: 'weeks', label: 'Price weeks', mark: '1', to: '/admin/aq-zero/weeks' },
      { id: 'prices', label: 'Supplier prices', mark: '2', to: '/admin/aq-zero/supplier-prices', badge: '67', tone: 'warn' },
      { id: 'review', label: 'Review and publish', mark: '3', to: '/admin/aq-zero/review' },
      { id: 'published', label: 'Published prices', mark: '4', to: '/admin/aq-zero/published', badge: '3 live', tone: 'ok' },
    ],
  },
  {
    title: 'Books',
    items: [
      { id: 'quotes', label: 'Supplier quotes', mark: 'Q', to: '/admin/aq-zero/supplier-quotes' },
      { id: 'offers', label: 'Firm offer requests', mark: 'F', to: '/admin/aq-zero/firm-offers' },
    ],
  },
  {
    title: 'Set-up',
    items: [
      { id: 'catalogue', label: 'Product catalogue', mark: 'P', to: '/admin/aq-zero/catalogue', badge: '3', tone: 'warn' },
      { id: 'settings', label: 'Settings', mark: 'S', to: '/admin/aq-zero/settings', badge: '4', tone: 'warn' },
    ],
  },
];

export const ZERO_NAV = [
  { id: 'this-week', label: 'This week', to: '/aq-zero' },
  { id: 'catalogue', label: 'Catalogue', to: '/aq-zero/catalogue' },
  { id: 'firm-offers', label: 'Firm offers', to: '/aq-zero/firm-offers', badge: '2' },
  { id: 'preferences', label: 'Preferences', to: '/aq-zero/preferences' },
  { id: 'buy', label: 'Buy fertiliser', to: '' },
] as const;

export const PORTAL_MENU = [
  { label: 'Dashboard' }, { label: 'Client suite', hasMenu: true }, { label: 'AQ Analytics' }, { label: 'AQ Zero', to: '/aq-zero' },
  { label: 'Nitrogen report' }, { label: 'Order fertiliser' }, { label: 'Market call' }, { label: 'Trades' }, { label: 'Trade desk' },
];

export const MARKET_INDICATORS = [
  { label: 'Nitrogen', direction: '◆ Steady', tone: 'text-white/80' },
  { label: 'Phosphate', direction: '▼ Softening', tone: 'text-[#F3A0A0]' },
  { label: 'Potassium', direction: '◆ Steady', tone: 'text-white/80' },
];

export const MARKET_TELEX = [
  { tag: 'Telex · Nitrogen', text: 'Iranian gas rationing cuts methanol and ammonia units. Urea output at risk' },
  { tag: 'Telex · Phosphate', text: 'W48 freight heat map: where the market is working this week.' },
];
