import { createContext } from 'react';
import type { PreferenceGroup, PreferenceSelection } from '@/components/aq-zero-design/types';

export interface PreferencesValue {
  selection: PreferenceSelection;
  isSelected: (group: PreferenceGroup, key: string) => boolean;
  toggle: (group: PreferenceGroup, key: string) => void;
  add: (group: PreferenceGroup, key: string) => void;
  saved: boolean;
  savedOnce: boolean;
  save: () => void;
  reset: () => void;
  onboardingComplete: boolean;
  completeOnboarding: () => void;
}

export const PreferencesContext = createContext<PreferencesValue | null>(null);
