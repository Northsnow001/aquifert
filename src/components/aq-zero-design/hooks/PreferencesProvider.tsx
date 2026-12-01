import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { PreferenceGroup, PreferenceSelection } from '@/components/aq-zero-design/types';
import { PreferencesContext } from './preferencesContext';

const EMPTY: PreferenceSelection = { biz: [], ctry: [], prod: [], orig: [], reg: [], port: [], mod: [], top: [], chan: [], freq: [] };

/** Saved subscriber answers. Nothing is pre-selected unless the account already has it. */
export function PreferencesProvider({ children, initial = EMPTY, onSave }: { children: ReactNode; initial?: PreferenceSelection; onSave?: (selection: PreferenceSelection) => void }) {
  const [selection, setSelection] = useState<PreferenceSelection>(initial);
  const [saved, setSaved] = useState(true);
  const [savedOnce, setSavedOnce] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState(true);

  const isSelected = useCallback((group: PreferenceGroup, key: string) => selection[group].includes(key), [selection]);

  const toggle = useCallback((group: PreferenceGroup, key: string) => {
    setSelection((s) => ({ ...s, [group]: s[group].includes(key) ? s[group].filter((k) => k !== key) : [...s[group], key] }));
    setSaved(false);
  }, []);

  const add = useCallback((group: PreferenceGroup, key: string) => {
    const clean = key.trim();
    if (!clean) return;
    setSelection((s) => (s[group].includes(clean) ? s : { ...s, [group]: [...s[group], clean] }));
    setSaved(false);
  }, []);

  const save = useCallback(() => {
    setSaved(true);
    setSavedOnce(true);
    onSave?.(selection);
  }, [onSave, selection]);

  const reset = useCallback(() => {
    setSelection(initial);
    setSaved(true);
    setSavedOnce(false);
  }, [initial]);

  const completeOnboarding = useCallback(() => {
    setOnboardingComplete(true);
    setSaved(true);
    onSave?.(selection);
  }, [onSave, selection]);

  const value = useMemo(
    () => ({ selection, isSelected, toggle, add, saved, savedOnce, save, reset, onboardingComplete, completeOnboarding }),
    [selection, isSelected, toggle, add, saved, savedOnce, save, reset, onboardingComplete, completeOnboarding],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}
