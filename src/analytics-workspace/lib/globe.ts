import type { CountryRef, FreightEnquiry, FreightItem, ImportOrigin, Port, RankingRow, SignalFlow, SignalHorizon, Voyage } from '@/analytics-workspace/api/types'
import type { GlobeCountryDatum, GlobePoint, TradeArc } from '@/analytics-workspace/components/globe/types'
import { regionColor } from './colors'
import { fmtInteger } from './format'

export function rankingsToGlobe(rows: RankingRow[]): GlobeCountryDatum[] {
  return rows.filter((row) => row.iso3).map((row) => ({
    iso3: row.iso3!, name: row.name, displayName: row.displayName, region: row.region,
    value: row.value, rank: row.rank, sharePct: row.sharePct, deltaVsAvg: row.deltaVsAvg,
  }))
}

export function originArcs(origins: ImportOrigin[], destinationIso3: string, countries: CountryRef[]): TradeArc[] {
  return origins.filter((origin) => origin.iso3 && origin.iso3 !== destinationIso3).map((origin) => ({
    id: `${origin.iso3}-${destinationIso3}`, fromIso3: origin.iso3!, toIso3: destinationIso3,
    value: origin.volume, color: regionColor(countries.find((country) => country.iso3 === origin.iso3)?.region ?? ''),
    label: `${origin.name} → ${destinationIso3}`,
  }))
}

export function destinationArcs(destinations: Array<{ iso3: string; name: string; volume: number }>, originIso3: string, countries: CountryRef[]): TradeArc[] {
  return destinations.map((destination) => ({
    id: `${originIso3}-${destination.iso3}`, fromIso3: originIso3, toIso3: destination.iso3,
    value: destination.volume, color: regionColor(countries.find((country) => country.iso3 === destination.iso3)?.region ?? ''),
    label: `${originIso3} → ${destination.name}`,
  }))
}

export function freightGlobe(enquiries: FreightEnquiry[], ports: Port[]): { arcs: TradeArc[]; points: GlobePoint[] } {
  const portMap = new Map(ports.map((port) => [port.name, port]))
  const arcs: TradeArc[] = []
  const pointTonnage = new Map<string, number>()
  enquiries.forEach((enquiry) => {
    const load = portMap.get(enquiry.loadPort)
    if (!load) return
    pointTonnage.set(load.name, (pointTonnage.get(load.name) ?? 0) + enquiry.qty)
    const destinations = enquiry.dischargePort.split(' / ').map((name) => portMap.get(name)).filter((port): port is Port => Boolean(port))
    destinations.forEach((destination) => {
      pointTonnage.set(destination.name, (pointTonnage.get(destination.name) ?? 0) + enquiry.qty)
      arcs.push({
        id: enquiry.id, startLat: load.lat, startLng: load.lng, endLat: destination.lat, endLng: destination.lng,
        value: enquiry.qty, color: enquiry.type === 'bulk' ? '#0969da' : '#9a6700',
        label: `${load.name} → ${destination.name} · ${enquiry.type} · ${fmtInteger(enquiry.qty)} t`,
      })
    })
  })
  const points = [...pointTonnage.entries()].map(([name, value]) => {
    const port = portMap.get(name)!
    return { id: name, name, lat: port.lat, lng: port.lng, value, color: '#57606a', label: `${fmtInteger(value)} t routed` }
  })
  return { arcs, points }
}

export const VESSEL_CLASS_COLORS: Record<string, string> = {
  Handysize: '#0969da', Handymax: '#8250df', Supramax: '#1b7c83', Panamax: '#9a6700', Capesize: '#bf3989',
}
export const FREIGHT_STAGE_COLORS = { enquiry: '#0969da', lineup: '#9a6700', confirmed: '#1a7f37' } as const

export function signalFlowArcs(flows: SignalFlow[], horizon: SignalHorizon = 'Historic'): TradeArc[] {
  return flows.flatMap((flow, index) => {
    if (!flow.originIso3 || !flow.destIso3) return []
    return [{
      id: `signal-${horizon}-${flow.originIso3}-${flow.destIso3}-${index}`,
      fromIso3: flow.originIso3, toIso3: flow.destIso3,
      startLat: flow.origin?.lat ?? undefined, startLng: flow.origin?.lng ?? undefined,
      endLat: flow.dest?.lat ?? undefined, endLng: flow.dest?.lng ?? undefined,
      value: flow.tonnes, color: horizon === 'Current' ? '#0969da' : horizon === 'Future' ? '#8250df' : '#1b7c83', horizon,
      label: `${flow.origin?.name ?? flow.originIso3} → ${flow.dest?.name ?? flow.destIso3} · ${fmtInteger(flow.tonnes)} t${flow.estimatedShare ? ` · ${Math.round(flow.estimatedShare * 100)}% est.` : ''}`,
    }]
  })
}

export function signalVoyageArcs(voyages: Voyage[]): TradeArc[] {
  return voyages.flatMap((voyage) => {
    const load = voyage.loadPort; const discharge = voyage.dischargePort
    if (load?.lat == null || load.lng == null || discharge?.lat == null || discharge.lng == null) return []
    return [{
      id: voyage.voyageId, startLat: load.lat, startLng: load.lng, endLat: discharge.lat, endLng: discharge.lng,
      value: voyage.quantityT ?? 0, color: VESSEL_CLASS_COLORS[voyage.vesselClass ?? ''] ?? '#0969da',
      horizon: voyage.horizon, vesselClass: voyage.vesselClass,
      label: `${voyage.vesselName ?? 'Vessel'} · ${load.name} → ${discharge.name} · ${voyage.quantityT === null ? 'quantity unavailable' : `${fmtInteger(voyage.quantityT)} t${voyage.quantityEstimated ? ' est.' : ''}`}`,
    }]
  })
}

export function signalVesselPoints(voyages: Voyage[]): GlobePoint[] {
  return voyages.flatMap((voyage) => voyage.estimatedPosition ? [{
    id: `position-${voyage.voyageId}`, name: voyage.vesselName ?? `Voyage ${voyage.voyageId}`,
    lat: voyage.estimatedPosition.lat, lng: voyage.estimatedPosition.lng, value: 1,
    color: '#bf3989', kind: 'vessel' as const, progress: voyage.estimatedPosition.progress,
    label: `Estimated position · ${Math.round(voyage.estimatedPosition.progress * 100)}% of voyage · not an AIS observation`,
  }] : [])
}

export function signalFreightGlobe(items: FreightItem[]): { arcs: TradeArc[]; points: GlobePoint[] } {
  const arcs: TradeArc[] = []
  const portVolumes = new Map<string, { point: NonNullable<FreightItem['loadPort']>; value: number }>()
  items.forEach((item) => {
    const load = item.loadPort; const discharge = item.dischargePort
    const tonnes = (item.qtyMin + item.qtyMax) / 2
    ;[load, discharge].forEach((port) => {
      if (!port || port.lat == null || port.lng == null) return
      const key = `${port.name}-${port.lat}-${port.lng}`
      const current = portVolumes.get(key)
      portVolumes.set(key, { point: port, value: (current?.value ?? 0) + tonnes })
    })
    if (load?.lat == null || load.lng == null || discharge?.lat == null || discharge.lng == null) return
    arcs.push({ id: item.id, startLat: load.lat, startLng: load.lng, endLat: discharge.lat, endLng: discharge.lng,
      value: tonnes, color: FREIGHT_STAGE_COLORS[item.stage], stage: item.stage,
      label: `${load.name} → ${discharge.name} · ${item.stage} · ${fmtInteger(tonnes)} t` })
  })
  const points = [...portVolumes.entries()].map(([id, { point, value }]) => ({ id, name: point.name, lat: point.lat!, lng: point.lng!,
    value, color: '#57606a', label: `${fmtInteger(value)} t routed${point.unlocode ? ` · ${point.unlocode}` : ''}` }))
  return { arcs, points }
}

export function trackerPoints(ports: Port[], dischargePorts: Array<{ label: string; pct: number }>): GlobePoint[] {
  return dischargePorts.flatMap((item) => {
    const port = ports.find((candidate) => candidate.name === item.label)
    return port ? [{ id: port.name, name: port.name, lat: port.lat, lng: port.lng, value: item.pct, color: '#1a7f37', label: `${item.pct}% of tracked discharge calls` }] : []
  })
}
