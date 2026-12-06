import { useEffect, useMemo, useRef, useState } from 'react'
import Globe, { type GlobeMethods } from 'react-globe.gl'
import { MeshPhongMaterial } from 'three'
import { geoCentroid } from 'd3-geo'
import { fmt, fmtPct } from '@/analytics-workspace/lib/format'
import { EXPORT_RAMP, IMPORT_RAMP, REGION_CENTRES, rampColor } from '@/analytics-workspace/lib/colors'
import type { CountryFeature } from './geo'
import { escapeHtml, featureIso } from './geo'
import type { GlobeCountryDatum, GlobeMode, GlobePoint, GlobeSelection, TradeArc } from './types'

export interface ResolvedArc extends TradeArc { startLat: number; startLng: number; endLat: number; endLng: number }

interface GlobeViewProps {
  features: CountryFeature[]
  data: GlobeCountryDatum[]
  mode: GlobeMode
  selection?: GlobeSelection
  arcs: ResolvedArc[]
  points: GlobePoint[]
  width: number
  height: number
  onCountrySelect?: (iso3: string, displayName: string) => void
  onArcSelect?: (id: string) => void
}

export default function GlobeView({ features, data, mode, selection, arcs, points, width, height, onCountrySelect, onArcSelect }: GlobeViewProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined)
  const containerRef = useRef<HTMLDivElement>(null)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [ready, setReady] = useState(false)
  const [hoveredIso, setHoveredIso] = useState<string>()
  const dark = typeof document !== 'undefined' && Boolean(document.querySelector('.aq-workspace.dark'))
  const globeMaterial = useMemo(() => new MeshPhongMaterial({ color: dark ? '#263c4d' : '#d6e4f2', shininess: 0 }), [dark])
  const dataMap = new Map(data.map((datum) => [datum.iso3, datum]))
  const max = Math.max(...data.map((datum) => Math.abs(datum.value)), 0)
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => () => globeMaterial.dispose(), [globeMaterial])

  useEffect(() => {
    if (!ready || !globeRef.current) return
    const selected = selection?.iso3 ? features.find((feature) => featureIso(feature) === selection.iso3) : undefined
    const view = selected ? { lat: geoCentroid(selected)[1], lng: geoCentroid(selected)[0], altitude: 1.6 } : selection?.region ? { ...REGION_CENTRES[selection.region], altitude: 1.9 } : { lat: 20, lng: 10, altitude: 2.25 }
    globeRef.current.pointOfView(view, reducedMotion ? 0 : 1000)
  }, [ready, selection?.iso3, selection?.region, features, reducedMotion])

  useEffect(() => {
    if (!ready || !globeRef.current) return
    const controls = globeRef.current.controls()
    controls.autoRotate = !reducedMotion
    controls.autoRotateSpeed = 0.32
    controls.enableDamping = true
    const container = containerRef.current
    const stopAndSchedule = () => {
      controls.autoRotate = false
      if (idleTimer.current) clearTimeout(idleTimer.current)
      if (!reducedMotion) idleTimer.current = setTimeout(() => { controls.autoRotate = true }, 9000)
    }
    container?.addEventListener('pointerdown', stopAndSchedule)
    container?.addEventListener('wheel', stopAndSchedule, { passive: true })
    return () => {
      container?.removeEventListener('pointerdown', stopAndSchedule)
      container?.removeEventListener('wheel', stopAndSchedule)
      if (idleTimer.current) clearTimeout(idleTimer.current)
    }
  }, [ready, reducedMotion])

  const colour = (feature: CountryFeature): string => {
    const iso = featureIso(feature)
    const datum = dataMap.get(iso)
    if (selection?.region && datum?.region !== selection.region) return dark ? '#40505c' : '#e1e6ea'
    if (!datum) return dark ? '#33434f' : '#d8dee4'
    if (selection?.iso3 === iso) return '#f0b429'
    if (mode === 'net') return rampColor(datum.value, max, datum.value >= 0 ? EXPORT_RAMP : IMPORT_RAMP)
    return rampColor(datum.value, max, mode === 'import' || mode === 'tracker' ? IMPORT_RAMP : EXPORT_RAMP)
  }
  const altitude = (feature: CountryFeature): number => {
    const iso = featureIso(feature)
    const datum = dataMap.get(iso)
    if (selection?.region && datum?.region !== selection.region) return 0.005
    const base = datum && max ? 0.005 + Math.pow(Math.abs(datum.value) / max, 0.45) * 0.115 : 0.005
    return base + (hoveredIso === iso ? 0.015 : 0)
  }
  const label = (feature: CountryFeature): string => {
    const iso = featureIso(feature)
    const datum = dataMap.get(iso)
    if (!datum) return `<div class="globe-tooltip"><strong>${escapeHtml(String(feature.properties.NAME ?? 'Country'))}</strong><span>No supplied trade data</span></div>`
    return `<div class="globe-tooltip"><strong>${escapeHtml(datum.displayName)}</strong><span>${datum.rank ? `Rank ${datum.rank} · ` : ''}${fmt(datum.value)} 000 t</span><span>${datum.sharePct !== undefined ? `Global share ${fmtPct(datum.sharePct)} · ` : ''}${datum.deltaVsAvg !== undefined ? `vs 3-yr avg ${fmtPct(datum.deltaVsAvg, 1, true)}` : datum.region}</span></div>`
  }

  return (
    <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" aria-label="Interactive 3D trade globe">
      <Globe
        ref={globeRef} width={width} height={height} backgroundColor={dark ? '#101f2b' : '#eaf2fb'} globeImageUrl={null} globeMaterial={globeMaterial}
        showAtmosphere atmosphereColor={dark ? '#58a6ff' : '#0969da'} atmosphereAltitude={0.12}
        polygonsData={features} polygonCapColor={(feature: object) => colour(feature as CountryFeature)}
        polygonSideColor={(feature: object) => featureIso(feature as CountryFeature) === selection?.iso3 ? '#9a6700' : 'rgba(120,135,150,0.45)'}
        polygonStrokeColor={(feature: object) => featureIso(feature as CountryFeature) === selection?.iso3 ? '#9a6700' : dark ? '#526574' : '#ffffff'}
        polygonAltitude={(feature: object) => altitude(feature as CountryFeature)} polygonLabel={(feature: object) => label(feature as CountryFeature)}
        polygonsTransitionDuration={reducedMotion ? 0 : 600}
        onPolygonHover={(feature: object | null) => setHoveredIso(feature ? featureIso(feature as CountryFeature) : undefined)}
        onPolygonClick={(feature: object) => { const country = feature as CountryFeature; const datum = dataMap.get(featureIso(country)); if (datum) onCountrySelect?.(datum.iso3, datum.displayName) }}
        arcsData={arcs} arcStartLat={(arc: object) => (arc as ResolvedArc).startLat} arcStartLng={(arc: object) => (arc as ResolvedArc).startLng}
        arcEndLat={(arc: object) => (arc as ResolvedArc).endLat} arcEndLng={(arc: object) => (arc as ResolvedArc).endLng}
        arcColor={(arc: object) => { const item = arc as ResolvedArc; const opacity = item.horizon === 'Historic' ? '70' : item.horizon === 'Future' ? 'a0' : ''; return item.color.length === 7 ? `${item.color}${opacity}` : item.color }} arcStroke={(arc: object) => Math.max(0.25, Math.min(2.4, Math.sqrt(Math.abs((arc as ResolvedArc).value)) / 45))}
        arcDashLength={(arc: object) => (arc as ResolvedArc).horizon === 'Future' ? 0.06 : (arc as ResolvedArc).horizon === 'Current' ? 0.38 : 1}
        arcDashGap={(arc: object) => (arc as ResolvedArc).horizon === 'Future' ? 0.13 : (arc as ResolvedArc).horizon === 'Current' ? 0.18 : 0}
        arcDashAnimateTime={(arc: object) => (arc as ResolvedArc).horizon === 'Current' && !reducedMotion ? 2200 : 0}
        arcLabel={(arc: object) => `<div class="globe-tooltip"><strong>${escapeHtml((arc as ResolvedArc).label)}</strong><span>${fmt((arc as ResolvedArc).value)}</span></div>`}
        onArcClick={(arc: object) => onArcSelect?.((arc as ResolvedArc).id)}
        pointsData={points} pointLat={(point: object) => (point as GlobePoint).lat} pointLng={(point: object) => (point as GlobePoint).lng}
        pointColor={(point: object) => (point as GlobePoint).color} pointAltitude={(point: object) => (point as GlobePoint).kind === 'vessel' ? 0.025 : 0.012}
        pointRadius={(point: object) => (point as GlobePoint).kind === 'vessel' ? 0.42 : Math.max(0.18, Math.min(0.85, Math.sqrt(Math.abs((point as GlobePoint).value)) / 180))}
        pointLabel={(point: object) => `<div class="globe-tooltip"><strong>${escapeHtml((point as GlobePoint).name)}</strong><span>${escapeHtml((point as GlobePoint).label)}</span></div>`}
        pointsTransitionDuration={reducedMotion ? 0 : 500} onGlobeReady={() => setReady(true)}
      />
      {!ready && <div className="pointer-events-none absolute inset-0 grid place-items-center bg-[var(--map-bg)] text-sm text-[var(--text2)]">Preparing 3D globe…</div>}
    </div>
  )
}
