import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { geoCentroid } from 'd3-geo'
import { Globe2, Map as MapIcon, RotateCcw, X } from 'lucide-react'
import { fmt } from '@/analytics-workspace/lib/format'
import { signalFreightGlobe, signalVesselPoints, signalVoyageArcs } from '@/analytics-workspace/lib/globe'
import type { SignalHorizon } from '@/analytics-workspace/api/types'
import { FlatMap } from './FlatMap'
import { featureIso } from './geo'
import type { CountryFeature } from './geo'
import type { ResolvedArc } from './GlobeView'
import type { TradeGlobeProps } from './types'

const GlobeView = lazy(() => import('./GlobeView'))

function supportsWebGL(): boolean {
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch { return false }
}

export function TradeGlobe({ data, mode, selection, arcs = [], points = [], units = '000 t product', height = 430, onCountrySelect, onArcSelect, onClearSelection, className = '', voyageFlows = [], vesselPositions = [], freightItems = [], period, vesselClass, stage = 'all', showHorizonControls = false }: TradeGlobeProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(680)
  const [webgl] = useState(() => supportsWebGL())
  const [view, setView] = useState<'globe' | 'flat'>(() => webgl ? 'globe' : 'flat')
  const [features, setFeatures] = useState<CountryFeature[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [reloadKey, setReloadKey] = useState(0)
  const [visibleHorizons, setVisibleHorizons] = useState<SignalHorizon[]>(['Historic', 'Current', 'Future'])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    fetch('/aq-analytics/geo/countries.geojson', { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Country geometry could not be loaded.')
      return response.json() as Promise<{ features: CountryFeature[] }>
    }).then((geojson) => setFeatures(geojson.features)).catch((reason: unknown) => {
      if (reason instanceof DOMException && reason.name === 'AbortError') return
      setError(reason instanceof Error ? reason.message : 'Country geometry could not be loaded.')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [reloadKey])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClearSelection?.() }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [onClearSelection])

  const aggregated = useMemo(() => {
    const map = new Map<string, (typeof data)[number]>()
    data.forEach((datum) => {
      const current = map.get(datum.iso3)
      if (!current) map.set(datum.iso3, { ...datum })
      else map.set(datum.iso3, {
        ...current, value: current.value + datum.value, displayName: `${current.displayName} / ${datum.displayName}`,
        sharePct: (current.sharePct ?? 0) + (datum.sharePct ?? 0),
        deltaVsAvg: ((current.deltaVsAvg ?? 0) + (datum.deltaVsAvg ?? 0)) / 2,
        rank: Math.min(current.rank ?? Infinity, datum.rank ?? Infinity),
      })
    })
    return [...map.values()].filter((datum) => datum.iso3)
  }, [data])
  const voyageArcs = useMemo(() => signalVoyageArcs(voyageFlows.filter((voyage) => !vesselClass || voyage.vesselClass === vesselClass)), [voyageFlows, vesselClass])
  const freight = useMemo(() => signalFreightGlobe(freightItems.filter((item) => stage === 'all' || item.stage === stage)), [freightItems, stage])
  const vesselPoints = useMemo(() => signalVesselPoints(vesselPositions.filter((voyage) => visibleHorizons.includes(voyage.horizon) && (!vesselClass || voyage.vesselClass === vesselClass))), [vesselPositions, visibleHorizons, vesselClass])
  const resolvedArcs = useMemo<ResolvedArc[]>(() => {
    const byIso = new Map(features.map((feature) => [featureIso(feature), feature]))
    return [...arcs, ...voyageArcs, ...freight.arcs].filter((arc) => !arc.horizon || visibleHorizons.includes(arc.horizon)).flatMap((arc) => {
      const from = arc.fromIso3 ? byIso.get(arc.fromIso3) : undefined
      const to = arc.toIso3 ? byIso.get(arc.toIso3) : undefined
      const fromCentre = from ? geoCentroid(from) : undefined
      const toCentre = to ? geoCentroid(to) : undefined
      const startLat = arc.startLat ?? fromCentre?.[1]; const startLng = arc.startLng ?? fromCentre?.[0]
      const endLat = arc.endLat ?? toCentre?.[1]; const endLng = arc.endLng ?? toCentre?.[0]
      if ([startLat, startLng, endLat, endLng].some((value) => value === undefined || !Number.isFinite(value))) return []
      return [{ ...arc, startLat: startLat!, startLng: startLng!, endLat: endLat!, endLng: endLng! }]
    })
  }, [arcs, voyageArcs, freight.arcs, visibleHorizons, features])
  const max = Math.max(...aggregated.map((datum) => Math.abs(datum.value)), 0)
  const selectCountry = useCallback((iso3: string, displayName: string) => onCountrySelect?.(iso3, displayName), [onCountrySelect])
  const commonProps = { features, data: aggregated, mode, selection, arcs: resolvedArcs, points: [...points, ...vesselPoints, ...freight.points], width, height, onCountrySelect: selectCountry, onArcSelect }

  return (
    <div className={`relative overflow-hidden rounded-md border border-[var(--border)] bg-[var(--map-bg)] ${className}`} style={{ height }} ref={containerRef}>
      <div className="globe-overlay absolute left-3 top-3 z-20 max-w-[calc(100%-170px)] rounded-md border px-2.5 py-1.5 text-[11px] font-medium text-[var(--text2)] shadow-sm">{mode === 'freight' ? 'Port-to-port freight routes' : mode === 'tracker' ? 'Origin flows' : mode === 'net' ? 'Net trade position' : 'Country volume and trade flows'}{period ? ` · ${period}` : ''}</div>
      <div className="globe-overlay absolute right-3 top-3 z-20 flex items-center gap-1 rounded-md border p-1 shadow-sm">
        <button type="button" className={`map-toggle ${view === 'globe' ? 'map-toggle-active' : ''}`} onClick={() => setView('globe')} disabled={!webgl} aria-pressed={view === 'globe'} title={webgl ? '3D globe' : 'WebGL unavailable'}><Globe2 className="h-3.5 w-3.5" /> Globe</button>
        <button type="button" className={`map-toggle ${view === 'flat' ? 'map-toggle-active' : ''}`} onClick={() => setView('flat')} aria-pressed={view === 'flat'}><MapIcon className="h-3.5 w-3.5" /> Flat</button>
      </div>
      {showHorizonControls && <div className="globe-overlay absolute left-3 top-14 z-20 flex max-w-[calc(100%-24px)] flex-wrap gap-1 rounded-md border p-1 shadow-sm" aria-label="Voyage horizon layers">{(['Historic', 'Current', 'Future'] as const).map((horizon) => <button key={horizon} type="button" className={`map-toggle ${visibleHorizons.includes(horizon) ? 'map-toggle-active' : ''}`} aria-pressed={visibleHorizons.includes(horizon)} onClick={() => setVisibleHorizons((current) => current.includes(horizon) ? current.filter((item) => item !== horizon) : [...current, horizon])}>{horizon}</button>)}</div>}
      {(selection?.iso3 || selection?.region || selection?.enquiryId) && onClearSelection && <button type="button" className="absolute right-3 top-14 z-20 icon-button bg-[var(--surface)]" onClick={onClearSelection} aria-label="Clear globe selection" title="Clear selection (Esc)"><X className="h-4 w-4" /></button>}
      {loading ? <div className="grid h-full place-items-center"><div className="text-center"><div className="mx-auto mb-3 h-10 w-10 animate-pulse rounded-full border border-[#b7cdea] bg-[#dbeafe]" /><p className="text-xs text-[var(--text2)]">Loading Natural Earth countries…</p></div></div> : error ? <div className="grid h-full place-items-center p-5 text-center"><div><p className="text-sm font-medium text-[var(--red)]">{error}</p><button type="button" className="button-secondary mt-3" onClick={() => { setLoading(true); setError(undefined); setReloadKey((value) => value + 1) }}><RotateCcw className="h-4 w-4" /> Retry</button></div></div> : view === 'globe' && webgl ? <Suspense fallback={<div className="grid h-full place-items-center text-xs text-[var(--text2)]">Loading 3D renderer…</div>}><GlobeView {...commonProps} /></Suspense> : <FlatMap {...commonProps} />}
      <div className="globe-overlay pointer-events-none absolute bottom-3 left-3 z-20 rounded-md border px-3 py-2 text-[10px] text-[var(--text2)] shadow-sm">
        <div className="mb-1.5 flex items-center justify-between gap-5"><span>0</span><span>{fmt(max)} {units}</span></div>
        <div className="h-2 w-44 rounded-sm" style={{ background: mode === 'import' || mode === 'tracker' ? 'linear-gradient(to right,#d2f0d7,#1a7f37)' : 'linear-gradient(to right,#cfe2fa,#0969da)' }} />
        <p className="mt-1.5">{!webgl ? 'Flat view · WebGL unavailable' : 'Drag to rotate · Scroll to zoom · Click to select'}</p>
      </div>
    </div>
  )
}
