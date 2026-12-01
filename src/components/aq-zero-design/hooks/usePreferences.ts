import { useContext } from 'react';
import { PreferencesContext, type PreferencesValue } from './preferencesContext';

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences must be used inside <PreferencesProvider>');
  return value;
}
