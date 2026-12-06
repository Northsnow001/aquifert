import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PageBriefSnapshot, PersonalisationProfile } from '@/analytics-workspace/api/types'
import { EMPTY_PROFILE } from '@/analytics-workspace/lib/personalisation'

interface Preferences {
  originUnits: 'n' | 'product'
}

interface UiState {
  preferencesOpen: boolean
  preferences: Preferences
  personalisation: PersonalisationProfile
  profilePersistence: 'browser' | 'server'
  pageBrief: PageBriefSnapshot | null
  setPreferencesOpen: (open: boolean) => void
  setPreferences: (preferences: Preferences) => void
  setOriginUnits: (units: 'n' | 'product') => void
  setPersonalisation: (profile: PersonalisationProfile, persistence?: 'browser' | 'server') => void
  setPageBrief: (snapshot: PageBriefSnapshot | null) => void
}

export const useUiStore = create<UiState>()(persist((set) => ({
  preferencesOpen: false,
  preferences: { originUnits: 'n' },
  personalisation: EMPTY_PROFILE,
  profilePersistence: 'browser',
  pageBrief: null,
  setPreferencesOpen: (preferencesOpen) => set({ preferencesOpen }),
  setPreferences: (preferences) => set({ preferences }),
  setOriginUnits: (originUnits) => set((state) => ({ preferences: { ...state.preferences, originUnits } })),
  setPersonalisation: (personalisation, profilePersistence) => set((state) => ({
    personalisation,
    profilePersistence: profilePersistence ?? state.profilePersistence,
  })),
  setPageBrief: (pageBrief) => set({ pageBrief }),
}), {
  name: 'aq-analytics-ui',
  version: 3,
  partialize: (state) => ({ preferences: state.preferences, personalisation: state.personalisation, profilePersistence: state.profilePersistence }),
  migrate: (persisted) => {
    const state = (persisted ?? {}) as Partial<UiState> & { preferences?: Partial<Preferences> }
    return {
      ...state,
      preferences: { originUnits: state.preferences?.originUnits === 'product' ? 'product' : 'n' },
      personalisation: { ...EMPTY_PROFILE, ...(state.personalisation ?? {}) },
      profilePersistence: state.profilePersistence === 'server' ? 'server' : 'browser',
    } as UiState
  },
}))
