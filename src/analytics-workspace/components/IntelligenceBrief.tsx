import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Settings, Square } from 'lucide-react'
import { AquibotIcon } from './AquibotIcon'
import { api } from '@/analytics-workspace/api'
import type { BriefRequest } from '@/analytics-workspace/api/types'
import { DataPanel } from './DataPanel'
import { downloadBriefReport } from '@/analytics-workspace/lib/briefReport'
import { useUiStore } from '@/analytics-workspace/store'

export function IntelligenceBrief() {
  const profile = useUiStore((state) => state.personalisation)
  const pageBrief = useUiStore((state) => state.pageBrief)
  const setPreferencesOpen = useUiStore((state) => state.setPreferencesOpen)
  const [text, setText] = useState('')
  const [recommendation, setRecommendation] = useState('')
  const [generatedAt, setGeneratedAt] = useState('')
  const [requestSnapshot, setRequestSnapshot] = useState<BriefRequest | null>(null)
  const [status, setStatus] = useState<'idle' | 'streaming' | 'done' | 'error'>('idle')
  const [error, setError] = useState('')
  const controllerRef = useRef<AbortController | null>(null)

  const stop = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setStatus((current) => current === 'streaming' ? 'idle' : current)
  }, [])

  const generate = useCallback(async () => {
    const snapshot = useUiStore.getState().pageBrief
    const currentProfile = useUiStore.getState().personalisation
    if (!snapshot) { setError('This page is still preparing its visible-data snapshot. Try again in a moment.'); setStatus('error'); return }
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const capturedAt = new Date().toISOString()
    const { filters, ...page } = snapshot
    const request: BriefRequest = {
      country: snapshot.country ?? filters.countries[0] ?? 'GLOBAL',
      profile: currentProfile,
      filters,
      page,
      capturedAt,
    }
    setRequestSnapshot(request)
    setText(''); setRecommendation(''); setGeneratedAt(''); setError(''); setStatus('streaming')
    try {
      await api.streamBrief(request, {
        signal: controller.signal,
        onDelta: (delta) => setText((current) => current + delta),
        onRecommendation: (value, timestamp) => {
          setRecommendation(value)
          setGeneratedAt(timestamp ?? new Date().toISOString())
          setStatus('done')
        },
      })
      if (!controller.signal.aborted) setStatus((current) => current === 'streaming' ? 'done' : current)
    } catch (reason) {
      if (controller.signal.aborted) return
      setError(reason instanceof Error ? reason.message : 'The brief could not be streamed.')
      setStatus('error')
    }
  }, [])

  useEffect(() => () => controllerRef.current?.abort(), [])
  const paragraphs = text.split('\n\n').filter(Boolean)
  const canDownload = status === 'done' && Boolean(text && recommendation && requestSnapshot)
  const personalised = profile.completed

  return (
    <DataPanel
      id="intelligence-brief"
      className="mb-5"
      title="AQ Intelligence Brief"
      description={`${pageBrief?.pageTitle ?? 'Current page'} · ${personalised ? profile.primaryObjective : 'Non-personalised'} · visible data and filters captured at click`}
      actions={<><button type="button" className="button-secondary" onClick={() => setPreferencesOpen(true)} title="Edit Settings → Personalisation"><Settings className="h-4 w-4" /><span className="hidden sm:inline">Personalisation</span></button>{status === 'streaming'
        ? <button type="button" className="button-secondary" onClick={stop}><Square className="h-3.5 w-3.5" /> Stop</button>
        : <button type="button" className="button-primary" onClick={generate}><AquibotIcon className="h-5 w-5" /> {text || status === 'error' ? 'Regenerate Brief with Aquibot' : 'Generate Brief with Aquibot'}</button>}</>}
    >
      {status === 'idle' && !text ? <div className="empty-state"><AquibotIcon className="mx-auto mb-2 h-7 w-7" /><p>Generate {personalised ? 'a personalised' : 'a non-personalised'} interpretation of this page’s current filters and visible KPIs, charts and tables.</p><p className="mt-1 text-xs">{personalised ? `Your ${profile.roles.join(' / ')} perspective and ${profile.primaryObjective} objective are applied.` : 'Personalisation was skipped. Complete Settings → Personalisation at any time for tailored recommendations.'}</p></div> : status === 'error' ? <div className="empty-state" role="alert"><p className="font-medium text-[var(--red)]">{error}</p><button type="button" className="button-secondary mt-3" onClick={generate}>Retry stream</button></div> : <div className="max-w-none">
        <div className="space-y-4 text-sm leading-7 text-[var(--text)]">{paragraphs.map((paragraph, index) => <p key={index}>{paragraph}{status === 'streaming' && index === paragraphs.length - 1 && <span className="streaming-cursor" aria-label="Streaming" />}</p>)}</div>
        {recommendation && <div className="mt-5 border-l-2 border-[var(--accent)] bg-[var(--blue-soft)] px-4 py-3"><p className="section-title !text-[var(--blue-soft-text)]">Aquibot recommendation · {personalised ? 'personalised' : 'non-personalised'} alert focus</p><p className="mt-2 text-sm leading-6 text-[var(--text)]">{recommendation}</p></div>}
        {canDownload && requestSnapshot && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4"><div><p className="text-xs font-semibold">Brief and recommendation report</p><p className="mt-1 text-xs text-[var(--text2)]">Includes personalisation status, captured filters, visible data and method notes. Open the HTML report to print or save as PDF.</p></div><button type="button" className="button-primary" onClick={() => downloadBriefReport(requestSnapshot, text, recommendation, generatedAt)}><Download className="h-4 w-4" /> Download report</button></div>}
      </div>}
    </DataPanel>
  )
}
