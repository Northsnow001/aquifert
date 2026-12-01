import type { AqZeroSettings } from '@/components/aq-zero-design/types';
import { WECHAT_REQUEST } from './cycle';

/** Current AQ Zero settings (4 fields are empty in the live admin). TODO: GET /admin/aq-zero/settings. */
export const initialSettings: AqZeroSettings = {
  available: true,
  times: ['09:00', '17:00', '08:00', '17:00'],
  currency: 'USD',
  priceAlertPercent: '15',
  planLabel: '',
  annualLabel: '',
  defaultMinimum: '',
  replyHours: '48',
  terms: '',
  autoOpen: true,
  secondApproval: false,
  message: WECHAT_REQUEST,
  questions: [
    { label: 'Company type', step: 1, options: 8, shown: true, required: true },
    { label: 'Countries you operate in', step: 1, options: 9, shown: true, required: false },
    { label: 'Products you buy', step: 2, options: 8, shown: true, required: true },
    { label: 'Origins you buy from', step: 3, options: 8, shown: true, required: false },
    { label: 'Destination regions', step: 3, options: 7, shown: true, required: false },
    { label: 'Destination ports or delivery towns', step: 3, options: 8, shown: true, required: false },
    { label: 'Dashboard sections', step: 4, options: 6, shown: true, required: false },
    { label: 'Weekly updates and channels', step: 5, options: 13, shown: true, required: false },
  ],
};

export const SCHEDULE_LABELS = ['WeChat request', 'Reply deadline', 'Publish time', 'Valid until'] as const;
export const SCHEDULE_DAYS = ['Thursday', 'Friday', 'Monday', 'Friday'] as const;
