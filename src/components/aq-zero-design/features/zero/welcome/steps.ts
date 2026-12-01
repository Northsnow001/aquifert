/** The welcome pop-up's seven steps (0 = welcome, 6 = all set). */
export const WELCOME_STEPS = [
  { title: 'Welcome', sub: 'What AQ Zero gives you' },
  { title: 'Your business', sub: 'Type and countries' },
  { title: 'Products', sub: 'What you buy' },
  { title: 'Markets and regions', sub: 'Origins and ports' },
  { title: 'Dashboard', sub: 'What you see' },
  { title: 'Weekly updates', sub: 'Alerts and digest' },
  { title: 'All set', sub: 'Your summary' },
] as const;

export const LAST_STEP = WELCOME_STEPS.length - 1;
