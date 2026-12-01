import type { AqZeroSettings } from '@/components/aq-zero-design/types';

export interface SettingsFormProps {
  value: AqZeroSettings;
  set: (patch: Partial<AqZeroSettings>) => void;
}
