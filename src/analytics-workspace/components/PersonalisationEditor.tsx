import { useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, LoaderCircle, Search, Settings } from 'lucide-react'
import type { PersonalisationOptions, PersonalisationProfile } from '@/analytics-workspace/api/types'
import { isProfileComplete, MARKET_OPTIONS, OBJECTIVE_OPTIONS, ROLE_OPTIONS } from '@/analytics-workspace/lib/personalisation'
import { useUiStore } from '@/analytics-workspace/store'

const steps = [
  { title: 'Markets tracked', short: 'Markets', description: 'Select every shipping or commodity market you need Aquibot and AQ Analytics to prioritise.' },
  { title: 'Your roles', short: 'Roles', description: 'Select all roles that apply. Widgets, recommendations and reports will use this combined perspective.' },
  { title: 'Primary objective', short: 'Objective', description: 'Choose the main outcome you want from AQ Analytics.' },
  { title: 'Countries', short: 'Countries', description: 'Choose priority countries from the live AQ country list. They appear first in country filters and reports.' },
  { title: 'Telex Tags', short: 'Telex', description: 'Subscribe to the system-published Telex topics that should shape your market ticker and intelligence scope.' },
  { title: 'Categories', short: 'Categories', description: 'Choose the published news categories used for intelligence, alerts, briefs and reports.' },
]

interface EditorProps {
  options: PersonalisationOptions
  initialProfile: PersonalisationProfile
  mode: 'onboarding' | 'settings'
  persistence: 'browser' | 'server'
  onSave: (profile: PersonalisationProfile) => Promise<void>
  onSkip?: (profile: PersonalisationProfile) => Promise<void>
  onCancel?: () => void
}

export function PersonalisationEditor({ options, initialProfile, mode, persistence, onSave, onSkip, onCancel }: EditorProps) {
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState(initialProfile)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const busy = saving || skipping
  const originUnits = useUiStore((state) => state.preferences.originUnits)
  const setOriginUnits = useUiStore((state) => state.setOriginUnits)

  const values = [draft.markets, draft.roles, draft.primaryObjective ? [draft.primaryObjective] : [], draft.countries, draft.telexTags, draft.newsCategories]
  const complete = isProfileComplete(draft)
  const currentValues = values[step]
  const currentComplete = currentValues.length > 0
  const selectedCount = values.reduce((total, item) => total + item.length, 0)

  const available = useMemo(() => {
    if (step === 0) return MARKET_OPTIONS.map((value) => ({ id: value, label: value, description: '' }))
    if (step === 1) return ROLE_OPTIONS.map((value) => ({ id: value, label: value, description: '' }))
    if (step === 3) return options.countries.flatMap((country) => country.iso3 ? [{ id: country.iso3, label: country.displayName, description: `${country.iso3} · ${country.region}` }] : [])
    if (step === 4) return options.telexTags
    if (step === 5) return options.newsCategories
    return []
  }, [step, options])
  const visible = available.filter((item) => `${item.label} ${item.description}`.toLowerCase().includes(query.toLowerCase()))

  const toggle = (id: string) => {
    setError('')
    if (step === 0) setDraft((current) => ({ ...current, markets: current.markets.includes(id) ? current.markets.filter((item) => item !== id) : [...current.markets, id] }))
    if (step === 1) setDraft((current) => ({ ...current, roles: current.roles.includes(id) ? current.roles.filter((item) => item !== id) : [...current.roles, id] }))
    if (step === 3) setDraft((current) => ({ ...current, countries: current.countries.includes(id) ? current.countries.filter((item) => item !== id) : [...current.countries, id] }))
    if (step === 4) setDraft((current) => ({ ...current, telexTags: current.telexTags.includes(id) ? current.telexTags.filter((item) => item !== id) : [...current.telexTags, id] }))
    if (step === 5) setDraft((current) => ({ ...current, newsCategories: current.newsCategories.includes(id) ? current.newsCategories.filter((item) => item !== id) : [...current.newsCategories, id] }))
  }

  const next = () => {
    if (!currentComplete) { setError(`Answer “${steps[step].title}” before continuing.`); return }
    setError(''); setQuery(''); setStep((current) => Math.min(5, current + 1))
  }

  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!complete) {
      const missing = values.findIndex((item) => !item.length)
      setStep(missing); setError(`Complete “${steps[missing].title}” before saving. All six questions are required.`)
      return
    }
    setSaving(true); setError('')
    try {
      await onSave({ ...draft, completed: true, skipped: false, updatedAt: new Date().toISOString() })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your personalisation could not be saved. Try again.')
    } finally {
      setSaving(false)
    }
  }

  const skip = async () => {
    if (!onSkip) return
    setSkipping(true); setError('')
    try {
      await onSkip({ ...draft, completed: false, skipped: true, updatedAt: new Date().toISOString() })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'AQ Analytics could not be opened without personalisation. Try again.')
    } finally {
      setSkipping(false)
    }
  }

  return (
    <form onSubmit={submit} className={mode === 'onboarding' ? 'grid min-h-full lg:grid-cols-[minmax(0,1fr)_300px]' : 'flex min-h-0 flex-col'}>
      <div className={mode === 'onboarding' ? 'px-5 py-7 sm:px-9 sm:py-10' : 'flex min-h-0 flex-col'}>
        {mode === 'onboarding' && <div className="mb-7 max-w-2xl"><p className="section-title !text-[var(--accent)]">AQ ANALYTICS · PERSONALISATION WIZARD</p><h1 id="onboarding-title" className="mt-3 text-2xl font-semibold tracking-[-0.025em]">Personalise your intelligence workspace</h1><p className="mt-3 max-w-[65ch] text-sm leading-6 text-[var(--text2)]">Answer six questions to tailor country priority, market coverage, Aquibot recommendations, alerts and reports. Or skip for now to explore AQ Analytics without personalisation; you can complete this later in <strong className="text-[var(--text)]">Settings → Personalisation</strong>.</p></div>}
        {mode === 'settings' && <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div className="flex items-center gap-2"><Settings className="h-4 w-4 text-[var(--accent)]" /><div><h2 id="preferences-title" className="font-semibold">Settings → Personalisation</h2><p className="mt-0.5 text-xs text-[var(--text2)]">{persistence === 'server' ? 'Saved to your authenticated user profile' : 'Browser-local mock profile · not synced across devices'}</p></div></div></div>}

        <div className={mode === 'settings' ? 'min-h-0 overflow-y-auto px-5 py-5' : ''}>
          <ol className="mb-7 grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Personalisation questions">
            {steps.map((item, index) => <li key={item.title}><button type="button" onClick={() => { setStep(index); setQuery(''); setError('') }} aria-current={step === index ? 'step' : undefined} className={`flex min-h-12 w-full items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-[11px] font-semibold transition-colors ${step === index ? 'border-[var(--accent)] bg-[var(--blue-soft)] text-[var(--blue-soft-text)]' : values[index].length ? 'border-[var(--border)] text-[var(--text)]' : 'border-[var(--border)] text-[var(--text2)]'}`}><span>{values[index].length ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}</span>{item.short}</button></li>)}
          </ol>

          <section aria-labelledby="personalisation-question">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-[var(--accent)]">Question {step + 1} of 6 · Required</p><h2 id="personalisation-question" className="mt-1 text-xl font-semibold">{steps[step].title}</h2><p className="mt-2 max-w-[65ch] text-sm leading-6 text-[var(--text2)]">{steps[step].description}</p></div><span className="trend-pill">{currentValues.length} selected</span></div>

            {step === 2 ? <fieldset className="mt-6"><legend className="sr-only">Primary objective</legend><div className="grid gap-2 sm:grid-cols-2">{OBJECTIVE_OPTIONS.map((objective) => <label key={objective} className={`check-label ${draft.primaryObjective === objective ? 'border-[var(--accent)] bg-[var(--blue-soft)]' : ''}`}><input type="radio" name="primary-objective" value={objective} checked={draft.primaryObjective === objective} onChange={() => { setDraft((current) => ({ ...current, primaryObjective: objective })); setError('') }} /><span>{objective}</span></label>)}</div></fieldset> : <>
              {step >= 3 && <label className="relative mt-5 block max-w-md"><span className="sr-only">Search {steps[step].title}</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text2)]" /><input className="form-control pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${steps[step].title.toLowerCase()}…`} /></label>}
              <fieldset className="mt-5"><legend className="sr-only">{steps[step].title}</legend><div className={`grid gap-2 ${step <= 1 ? 'sm:grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2'} ${step >= 3 ? 'max-h-[330px] overflow-y-auto pr-1' : ''}`}>
                {visible.map((item) => <label key={item.id} className={`check-label items-start ${currentValues.includes(item.id) ? 'border-[var(--accent)] bg-[var(--blue-soft)]' : ''}`}><input className="mt-0.5" type="checkbox" checked={currentValues.includes(item.id)} onChange={() => toggle(item.id)} /><span><span className="block">{item.label}</span>{item.description && <span className="mt-0.5 block text-xs font-normal leading-5 text-[var(--text2)]">{item.description}</span>}</span></label>)}
              </div></fieldset>
              {!visible.length && <p className="empty-state mt-4" role="status">No published options match “{query}”.</p>}
            </>}
            {error && <p className="mt-4 rounded-md border border-[var(--red)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--red)]" role="alert">{error}</p>}
          </section>

          {mode === 'settings' && <label className="form-label mt-7 block border-t border-[var(--border)] pt-5">Import-origin units<select className="form-control mt-1.5" value={originUnits} onChange={(event) => setOriginUnits(event.target.value as 'n' | 'product')}><option value="n">000 t nitrogen equivalent</option><option value="product">000 t product (N ÷ 0.46)</option></select></label>}
        </div>

        <div className={`${mode === 'settings' ? 'border-t border-[var(--border)] px-5 py-4' : 'mt-8'} flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex flex-wrap gap-2"><button type="button" className="button-secondary" disabled={step === 0 || busy} onClick={() => { setStep((current) => Math.max(0, current - 1)); setError(''); setQuery('') }}><ArrowLeft className="h-4 w-4" /> Back</button>{mode === 'onboarding' && <button type="button" className="button-secondary" onClick={skip} disabled={busy}>{skipping && <LoaderCircle className="h-4 w-4 animate-spin" />}{skipping ? 'Skipping…' : 'Skip for now'}</button>}</div>
          <div className="flex flex-wrap gap-2">{mode === 'settings' && <button type="button" className="button-secondary" onClick={onCancel} disabled={busy}>Cancel</button>}{step < 5 ? <button key="next" type="button" className="button-primary" onClick={next} disabled={busy}>Continue <ArrowRight className="h-4 w-4" /></button> : <button key="save" type="submit" className="button-primary" disabled={busy}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{saving ? 'Saving…' : mode === 'onboarding' ? 'Save & open AQ Analytics' : 'Save personalisation'}</button>}{mode === 'settings' && step < 5 && <button type="submit" className="button-primary" disabled={busy || !complete}>Save changes</button>}</div>
        </div>
      </div>

      {mode === 'onboarding' && <aside className="border-t border-[var(--border)] bg-[var(--surface2)] px-6 py-7 lg:border-l lg:border-t-0"><h2 className="section-title">Your AQ profile</h2><p className="mt-3 text-sm leading-6 text-[var(--text2)]">A single profile drives the entire workspace. You can update it later in <strong className="text-[var(--text)]">Settings → Personalisation</strong>.</p><dl className="mt-6 space-y-4">{steps.map((item, index) => <div key={item.title} className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3 text-sm"><dt className="text-[var(--text2)]">{item.title}</dt><dd className="numeric font-semibold">{values[index].length ? `${values[index].length} selected` : 'Required'}</dd></div>)}</dl><div className="mt-6 rounded-md border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs font-semibold">Profile storage</p><p className="mt-1 text-xs leading-5 text-[var(--text2)]">{persistence === 'server' ? 'Your responses are saved to the authenticated AQ user profile.' : 'Mock mode stores responses in this browser only. Connect the authenticated AQ API for server-side profile sync.'}</p></div><p className="mt-5 text-xs text-[var(--text2)]">{selectedCount} total selections</p></aside>}
    </form>
  )
}
