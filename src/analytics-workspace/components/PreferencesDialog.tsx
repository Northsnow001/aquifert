import type { MouseEvent } from 'react'
import { X } from 'lucide-react'
import { usePersonalisationOptions, useSavePersonalisation } from '@/analytics-workspace/api/hooks'
import { useUiStore } from '@/analytics-workspace/store'
import { PersonalisationEditor } from './PersonalisationEditor'

export function PreferencesDialog() {
  const preferencesOpen = useUiStore((state) => state.preferencesOpen)
  const setPreferencesOpen = useUiStore((state) => state.setPreferencesOpen)
  const profile = useUiStore((state) => state.personalisation)
  const persistence = useUiStore((state) => state.profilePersistence)
  const options = usePersonalisationOptions()
  const save = useSavePersonalisation()
  if (!preferencesOpen) return null

  const backdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) setPreferencesOpen(false)
  }

  return (
    <dialog ref={(dialog) => { if (dialog && !dialog.open) dialog.showModal() }} className="aq-dialog !w-[min(980px,calc(100vw-32px))]" aria-labelledby="preferences-title" onCancel={(event) => { event.preventDefault(); setPreferencesOpen(false) }} onClick={backdrop}>
      <button type="button" className="icon-button absolute right-3 top-3 z-10 bg-[var(--surface)]" aria-label="Close personalisation settings" onClick={() => setPreferencesOpen(false)}><X className="h-4 w-4" /></button>
      {options.isLoading ? <div className="p-8" role="status">Loading published personalisation options…</div> : options.isError || !options.data ? <div className="empty-state m-6" role="alert"><p>Personalisation options could not be loaded.</p><button type="button" className="button-secondary mt-3" onClick={() => void options.refetch()}>Retry</button></div> : <PersonalisationEditor key={profile.updatedAt ?? 'settings'} mode="settings" options={options.data} initialProfile={profile} persistence={persistence} onSave={async (next) => { await save(next); setPreferencesOpen(false) }} onCancel={() => setPreferencesOpen(false)} />}
    </dialog>
  )
}
