import { useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import type { FeatureCollection } from 'geojson'
import { fmt, fmtPct } from '@/analytics-workspace/lib/format'
import { EXPORT_RAMP, IMPORT_RAMP, rampColor } from '@/analytics-workspace/lib/colors'
import type { CountryFeature } from './geo'
import { featureIso } from './geo'
import type { ResolvedArc } from './GlobeView'
import type { GlobeCountryDatum, GlobeMode, GlobePoint, GlobeSelection } from './types'

interface FlatMapProps {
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

export function FlatMap({ features, data, mode, selection, arcs, points, width, height, onCountrySelect, onArcSelect }: FlatMapProps) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; title: string; detail: string }>()
  const dark = typeof document !== 'undefined' && Boolean(document.querySelector('.aq-workspace.dark'))
  const mapStroke = dark ? '#526574' : '#ffffff'
  const collection = useMemo(() => ({ type: 'FeatureCollection', features }) as FeatureCollection, [features])
  const projection = useMemo(() => geoNaturalEarth1().fitExtent([[8, 8], [Math.max(9, width - 8), Math.max(9, height - 8)]], collection), [collection, width, height])
  const path = useMemo(() => geoPath(projection), [projection])
  const dataMap = new Map(data.map((datum) => [datum.iso3, datum]))
  const max = Math.max(...data.map((datum) => Math.abs(datum.value)), 0)
  const colour = (feature: CountryFeature) => {
    const datum = dataMap.get(featureIso(feature))
    if (selection?.region && datum?.region !== selection.region) return dark ? '#40505c' : '#e1e6ea'
    if (!datum) return dark ? '#33434f' : '#d8dee4'
    if (selection?.iso3 === datum.iso3) return '#f0b429'
    if (mode === 'net') return rampColor(datum.value, max, datum.value >= 0 ? EXPORT_RAMP : IMPORT_RAMP)
    return rampColor(datum.value, max, mode === 'import' || mode === 'tracker' ? IMPORT_RAMP : EXPORT_RAMP)
  }
  const showTooltip = (event: MouseEvent<SVGElement>, title: string, detail: string) => {
    const bounds = event.currentTarget.ownerSVGElement?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect()
    setTooltip({ x: event.clientX - bounds.left + 10, y: event.clientY - bounds.top + 10, title, detail })
  }
  const keySelect = (event: KeyboardEvent<SVGPathElement>, action: () => void) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action() }
  }
  return (
    <div className="relative h-full w-full bg-[var(--map-bg)]">
      <svg width={width} height={height} className="block h-full w-full" role="img" aria-label="Flat Natural Earth trade map">
        <g>{features.map((feature, index) => {
          const datum = dataMap.get(featureIso(feature))
          const action = () => { if (datum) onCountrySelect?.(datum.iso3, datum.displayName) }
          return <path key={`${featureIso(feature)}-${index}`} d={path(feature) ?? ''} fill={colour(feature)} stroke={selection?.iso3 === featureIso(feature) ? '#9a6700' : mapStroke} strokeWidth={selection?.iso3 === featureIso(feature) ? 1.6 : 0.45}
            className={datum ? 'cursor-pointer outline-none transition-[fill] duration-500 hover:stroke-[#0969da] focus:stroke-[#0969da]' : ''} tabIndex={datum ? 0 : undefined} role={datum ? 'button' : undefined}
            aria-label={datum ? `${datum.displayName}, ${fmt(datum.value)} 000 tonnes` : undefined} onClick={action} onKeyDown={(event) => keySelect(event, action)}
            onMouseMove={(event) => { if (datum) showTooltip(event, datum.displayName, `${fmt(datum.value)} 000 t · ${datum.sharePct !== undefined ? fmtPct(datum.sharePct) : datum.region}`) }} onMouseLeave={() => setTooltip(undefined)} />
        })}</g>
        <g>{arcs.map((arc) => {
          const start = projection([arc.startLng, arc.startLat]); const end = projection([arc.endLng, arc.endLat])
          if (!start || !end) return null
          const midX = (start[0] + end[0]) / 2; const midY = Math.min(start[1], end[1]) - Math.max(18, Math.abs(start[0] - end[0]) * 0.16)
          const selected = selection?.enquiryId === arc.id
          return <path key={arc.id} d={`M${start[0]},${start[1]} Q${midX},${midY} ${end[0]},${end[1]}`} fill="none" stroke={arc.color} strokeWidth={selected ? 3 : Math.max(0.8, Math.min(3, Math.sqrt(Math.abs(arc.value)) / 80))} strokeDasharray={arc.horizon === 'Historic' ? undefined : arc.horizon === 'Future' ? '2 4' : '5 4'} className="map-flow cursor-pointer outline-none" opacity={selected ? 1 : arc.horizon === 'Historic' ? 0.38 : 0.78} tabIndex={0} role="button" aria-label={arc.label}
            onClick={() => onArcSelect?.(arc.id)} onKeyDown={(event) => keySelect(event, () => onArcSelect?.(arc.id))} onMouseMove={(event) => showTooltip(event, arc.label, fmt(arc.value))} onMouseLeave={() => setTooltip(undefined)} />
        })}</g>
        <g>{points.map((point) => { const projected = projection([point.lng, point.lat]); if (!projected) return null; const radius = point.kind === 'vessel' ? 4 : Math.max(2, Math.min(7, Math.sqrt(Math.abs(point.value)) / 90)); return <g key={point.id}>{point.kind === 'vessel' ? <rect x={projected[0] - radius} y={projected[1] - radius} width={radius * 2} height={radius * 2} transform={`rotate(45 ${projected[0]} ${projected[1]})`} fill={point.color} stroke={mapStroke} strokeWidth={1.2}><title>{point.name}: {point.label}</title></rect> : <circle cx={projected[0]} cy={projected[1]} r={radius} fill={point.color} stroke={mapStroke} strokeWidth={1.2}><title>{point.name}: {point.label}</title></circle>}</g> })}</g>
      </svg>
      {tooltip && <div className="pointer-events-none absolute z-20 max-w-56 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg" style={{ left: Math.min(tooltip.x, width - 190), top: Math.min(tooltip.y, height - 70) }}><strong className="block text-[var(--text)]">{tooltip.title}</strong><span className="numeric mt-1 block text-[var(--text2)]">{tooltip.detail}</span></div>}
    </div>
  )
}
