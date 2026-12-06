import { useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import type { PersonalisationOptions, PersonalisationProfile } from '@/analytics-workspace/api/types'
import { PersonalisationEditor } from './PersonalisationEditor'

interface OnboardingWizardProps {
  options?: PersonalisationOptions
  optionsLoading: boolean
  optionsError: boolean
  onRetryOptions: () => void
  initialProfile: PersonalisationProfile
  persistence: 'browser' | 'server'
  onSave: (profile: PersonalisationProfile) => Promise<void>
  onSkip: (profile: PersonalisationProfile) => Promise<void>
}

export function OnboardingWizard({ options, optionsLoading, optionsError, onRetryOptions, initialProfile, persistence, onSave, onSkip }: OnboardingWizardProps) {
  const [skipping, setSkipping] = useState(false)
  const [error, setError] = useState('')

  const skipWithoutOptions = async () => {
    setSkipping(true); setError('')
    try {
      await onSkip({ ...initialProfile, completed: false, skipped: true, updatedAt: new Date().toISOString() })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'AQ Analytics could not be opened without personalisation. Try again.')
      setSkipping(false)
    }
  }

  return (
    <dialog
      ref={(dialog) => { if (dialog && !dialog.open) dialog.showModal() }}
      className="aq-dialog aq-onboarding-dialog"
      aria-labelledby="onboarding-title"
      onCancel={(event) => event.preventDefault()}
    >
      {options ? <PersonalisationEditor
        mode="onboarding"
        options={options}
        initialProfile={initialProfile}
        persistence={persistence}
        onSave={onSave}
        onSkip={onSkip}
      /> : <div className="p-6 sm:p-8">
        <p className="section-title !text-[var(--accent)]">AQ ANALYTICS · PERSONALISATION WIZARD</p>
        <h1 id="onboarding-title" className="mt-3 text-2xl font-semibold">Personalise your intelligence workspace</h1>
        {optionsLoading ? <p className="mt-4 text-sm text-[var(--text2)]" role="status">Loading live countries and published intelligence lists…</p> : optionsError ? <div className="mt-4" role="alert"><p className="text-sm">Personalisation options could not be loaded. You can retry or skip and complete the wizard later.</p><button type="button" className="button-secondary mt-4" onClick={onRetryOptions} disabled={skipping}>Retry options</button></div> : null}
        {error && <p className="mt-4 text-sm text-[var(--red)]" role="alert">{error}</p>}
        <div className="mt-6 border-t border-[var(--border)] pt-5"><button type="button" className="button-secondary" onClick={skipWithoutOptions} disabled={skipping}>{skipping && <LoaderCircle className="h-4 w-4 animate-spin" />}{skipping ? 'Skipping…' : 'Skip for now'}</button><p className="mt-3 text-xs leading-5 text-[var(--text2)]">Explore without personalisation. Complete the wizard later in Settings → Personalisation.</p></div>
      </div>}
    </dialog>
  )
}
