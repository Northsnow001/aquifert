import { useEffect, useMemo, useRef } from 'react'
import { PackageCheck, SearchCheck, Waypoints } from 'lucide-react'
import { useArgusIntelligence, useFixtures, useFreightItems, useMeta } from '@/analytics-workspace/api/hooks'
import type { FreightRegion, FreightStage } from '@/analytics-workspace/api/types'
import { ChartPanel } from '@/analytics-workspace/components/ChartPanel'
import { DataPanel, FilterChip, KpiTile, PageIntro } from '@/analytics-workspace/components/DataPanel'
import { Bar, chartFont, chartGrid } from '@/analytics-workspace/components/charts'
import { TradeGlobe } from '@/analytics-workspace/components/globe/TradeGlobe'
import { displayDateShort, fmtCompact, fmtInteger } from '@/analytics-workspace/lib/format'
import { useUrlState } from '@/analytics-workspace/lib/url'
import { useActiveSections } from '@/analytics-workspace/cms-headings'
import { dateInRange, useAnalyticsFilters, usePageBriefSnapshot } from '@/analytics-workspace/lib/filters'

function weekStart(value: string): string {
  const date = new Date(`${value}T00:00:00Z`)
  const day = date.getUTCDay()
  date.setUTCDate(date.getUTCDate() - (day === 0 ? 6 : day - 1))
  return date.toISOString().slice(0, 10)
}

export default function FreightPage() {
  const panels = useActiveSections().panels ?? {}
  const { searchParams, setParam, setParams } = useUrlState()
  const { filters } = useAnalyticsFilters()
  const meta = useMeta()
  const typeParam = searchParams.get('type') ?? 'all'
  const regionParam = searchParams.get('freightRegion') ?? 'all'
  const stageParam = searchParams.get('stage') ?? 'all'
  const type = (['all', 'bulk', 'bagged'].includes(typeParam) ? typeParam : 'all') as 'all' | 'bulk' | 'bagged'
  const region = (['all', 'med', 'meg', 'asia'].includes(regionParam) ? regionParam : 'all') as FreightRegion
  const stage = (['all', 'enquiry', 'lineup', 'confirmed'].includes(stageParam) ? stageParam : 'all') as FreightStage | 'all'
  const selectedId = searchParams.get('enquiry') ?? undefined
  const freight = useFreightItems({ stage, packaging: type, region, from: filters.from, to: filters.to })
  const fixtures = useFixtures({ from: filters.from, to: filters.to })
  const argus = useArgusIntelligence()
  const matchesArgusGeography = (text: string, statedCountry?: string | null) => {
    const countries = meta.data?.countries.filter((country) => statedCountry === country.displayName || statedCountry === country.name || text.toLowerCase().includes(country.displayName.toLowerCase())) ?? []
    if (filters.countries.length && !countries.some((country) => country.iso3 && filters.countries.includes(country.iso3))) return false
    if (filters.region && !countries.some((country) => country.region === filters.region)) return false
    return true
  }
  const argusItems = (argus.data?.observations ?? []).filter((item) => {
    if (!['freight', 'lineup'].includes(item.kind) || !dateInRange(item.publicationDate, filters)) return false
    return matchesArgusGeography(item.kind === 'freight' ? `${item.loading ?? ''} ${item.destination ?? ''}` : `${item.origin ?? ''} ${item.dischargePort ?? ''}`, item.country)
  })
  const argusFreight = argusItems.filter((item) => item.kind === 'freight')
  const argusLineups = argusItems.filter((item) => item.kind === 'lineup')
  const argusTotals = (argus.data?.lineupTotals ?? []).filter((item) => dateInRange(item.publicationDate, filters) && matchesArgusGeography(item.country ?? '', item.country))
  const selectedRef = useRef<HTMLTableRowElement>(null)
  const items = useMemo(() => (freight.data?.items ?? []).filter((item) => {
    const isoCodes = [item.loadPort?.iso3, item.dischargePort?.iso3].filter((iso3): iso3 is string => Boolean(iso3))
    if (filters.countries.length && !isoCodes.some((iso3) => filters.countries.includes(iso3))) return false
    if (filters.region && !isoCodes.some((iso3) => meta.data?.countries.find((country) => country.iso3 === iso3)?.region === filters.region)) return false
    return true
  }), [freight.data, filters.countries, filters.region, meta.data])
  const weeks = [...new Set(items.flatMap((item) => item.laycanFrom ? [weekStart(item.laycanFrom)] : []))].sort()
  const weekVolumes = weeks.map((week) => items.filter((item) => item.laycanFrom && weekStart(item.laycanFrom) === week).reduce((total, item) => total + (item.qtyMin + item.qtyMax) / 2, 0))
  const vesselNames = [...new Set(items.flatMap((item) => item.vesselClass ? [item.vesselClass] : []))]
  const total = items.reduce((sum, item) => sum + (item.qtyMin + item.qtyMax) / 2, 0)
  const largest = items.reduce<(typeof items)[number] | null>((current, item) => !current || item.qtyMax > current.qtyMax ? item : current, null)
  const peakLaycanWeek = weeks.map((week) => ({ week, count: items.filter((item) => item.laycanFrom && weekStart(item.laycanFrom) === week).length })).sort((a, b) => b.count - a.count || a.week.localeCompare(b.week))[0]?.week ?? null
  const fixtureItems = useMemo(() => (fixtures.data?.fixtures ?? []).filter((item) => {
    const isoCodes = [item.loadPort?.iso3, item.dischargePort?.iso3].filter((iso3): iso3 is string => Boolean(iso3))
    if (filters.countries.length && !isoCodes.some((iso3) => filters.countries.includes(iso3))) return false
    if (filters.region && !isoCodes.some((iso3) => meta.data?.countries.find((country) => country.iso3 === iso3)?.region === filters.region)) return false
    return true
  }), [fixtures.data, filters.countries, filters.region, meta.data])
  const isMock = freight.data?.source === 'mock'
  useEffect(() => { if (selectedId) selectedRef.current?.scrollIntoView({ block: 'nearest' }) }, [selectedId, items])

  usePageBriefSnapshot({
    pageTitle: 'Freight intelligence',
    metrics: [
      { label: 'Freight items', value: fmtInteger(items.length), detail: `${stage} stage · ${type} cargo · ${region.toUpperCase()} freight region`, source: freight.data?.source },
      { label: 'Total quantity', value: `${fmtInteger(total)} t`, detail: 'Midpoint of supplied quantity ranges', source: freight.data?.source },
      { label: 'Largest cargo', value: largest ? `${fmtInteger(largest.qtyMax)} t` : 'Not supplied', detail: largest ? `${largest.loadPort?.name ?? '—'} → ${largest.dischargePort?.name ?? '—'}` : undefined, source: freight.data?.source },
      { label: 'Peak laycan week', value: peakLaycanWeek ?? 'Not supplied', detail: 'Week with the most visible laycan openings', source: freight.data?.source },
      { label: 'Argus assessed freight routes', value: argus.data ? fmtInteger(argusFreight.length) : 'Not supplied', detail: 'Urea only · UAN category excluded', source: 'Argus Nitrogen' },
      { label: 'Argus Brazil line-up vessels', value: argus.data ? fmtInteger(argusLineups.length) : 'Not supplied', detail: 'Urea and ammonium sulphate remain separate', source: 'Argus Nitrogen' },
    ],
    series: [{ name: 'Freight quantity by laycan opening week', labels: weeks, values: weekVolumes, unit: 't product · range midpoint', source: freight.data?.source }],
    tables: [
      { name: 'Urea freight items', columns: ['ID', 'Stage', 'Load', 'Discharge', 'Minimum t', 'Maximum t', 'Type', 'Vessel', 'Laycan / ETA', 'Rate'], source: freight.data?.source, rows: items.slice(0, 30).map((item) => [item.id, item.stage, item.loadPort?.name ?? null, item.dischargePort?.name ?? null, item.qtyMin, item.qtyMax, item.packaging, item.vesselName ?? item.vesselClass, item.laycanFrom ?? item.eta, item.rate]) },
      { name: 'Fixtures and rates', columns: ['Fixture', 'Vessel', 'Load', 'Discharge', 'Quantity t', 'Laycan', 'Rate', 'Rate type'], source: fixtures.data?.source, rows: fixtureItems.slice(0, 30).map((item) => [item.id, item.vesselName ?? item.vesselClass, item.loadPort?.name ?? null, item.dischargePort?.name ?? null, (item.qtyMin + item.qtyMax) / 2, item.laycanFrom, item.rate, item.rateType]) },
      { name: 'Argus urea freight assessments', columns: ['Loading', 'Destination', 'Tonnage kt', 'Rate low $/t', 'Rate high $/t', 'Issue', 'Published', 'Page'], source: 'Argus Nitrogen', rows: argusFreight.map((item) => [item.loading ?? null, item.destination ?? null, item.tonnageKt ?? null, item.rateLow ?? null, item.rateHigh ?? null, item.issue, item.publicationDate, item.page]) },
      { name: 'Argus Brazil import line-ups', columns: ['Product', 'Vessel', 'Quantity kt', 'Origin', 'Discharge port', 'Status', 'ETB', 'Issue', 'Published', 'Page'], source: 'Argus Nitrogen', rows: argusLineups.map((item) => [item.product ?? null, item.vessel ?? null, item.quantityKt ?? null, item.origin ?? null, item.dischargePort ?? null, item.status ?? null, item.etb ?? null, item.issue, item.publicationDate, item.page]) },
      { name: 'Argus printed line-up totals', columns: ['Product', 'Period', 'Printed quantity kt', 'Issue', 'Page'], source: 'Argus Nitrogen', rows: argusTotals.map((item) => [item.product ?? null, item.period ?? null, item.quantityKt ?? null, item.issue, item.page]) },
    ],
    notes: ['Enquiries, lineups and confirmed voyages are separate observable stages.', 'Fixtures and rates are not inferred from enquiries or vessel class.', 'Argus freight assessments and Brazil import line-ups are not merged with Signal observations.', 'Argus printed totals are retained even when individually rounded vessel rows differ by 1kt.', 'Quantity totals use the midpoint of each supplied range; no bill of lading is inferred.'],
  })

  return (
    <>
      <PageIntro title="Freight intelligence" description="Signal scraped cargoes, port lineups and AIS-confirmed voyages share stage, packaging and region filters. Fixtures remain separate from voyage confirmation." />
      <section className="panel mb-5" aria-labelledby="freight-stage-title"><h2 id="freight-stage-title" className="section-title mb-4">Three observable freight stages</h2><div className="grid gap-4 md:grid-cols-3">{[
        { icon: SearchCheck, step: '01', title: 'Open enquiry', text: 'Scraped urea cargo requirements with load, discharge, quantity range and laycan.' },
        { icon: Waypoints, step: '02', title: 'Port lineup', text: 'Vessel and port-call observations with operation and ETA; not yet a completed shipment.' },
        { icon: PackageCheck, step: '03', title: 'Confirmed voyage', text: 'Historic AIS voyage confirmation. A bill of lading still requires a customs or B/L provider.' },
      ].map(({ icon: Icon, step, title, text }) => <div key={step} className="flex gap-3"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" /><div><p className="text-[10px] font-semibold tracking-wider text-[var(--text2)]">STAGE {step}</p><h3 className="mt-0.5 text-sm font-semibold">{title}</h3><p className="mt-1 text-xs leading-5 text-[var(--text2)]">{text}</p></div></div>)}</div></section>
      <DataPanel title={panels.position || 'Filtered freight position'} description={freight.data ? `${isMock ? 'Mock Signal contract · supplied enquiry observations only' : 'Signal Ocean'} · as of ${new Date(freight.data.asOf).toLocaleString('en-GB')}` : 'Count, quantity, largest cargo and peak laycan week come from /freight/items.'} query={freight} className="mb-5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4"><KpiTile label="Freight items" value={fmtInteger(items.length)} note="Current stage and filters" /><KpiTile label="Total quantity" value={`${fmtCompact(total)} t`} note={`${fmtInteger(total)} tonnes · range midpoint`} tone="blue" /><KpiTile label="Largest cargo" value={largest ? `${fmtCompact(largest.qtyMax)} t` : '—'} note={largest ? `${largest.loadPort?.name ?? '—'} → ${largest.dischargePort?.name ?? '—'}` : 'No matching item'} /><KpiTile label="Peak laycan week" value={peakLaycanWeek ? displayDateShort(peakLaycanWeek) : '—'} note="Most frequent opening week" tone="amber" /></div>
      </DataPanel>
      <div className="mb-4 space-y-3"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-[var(--text2)]">Stage</span>{(['all', 'enquiry', 'lineup', 'confirmed'] as const).map((item) => <FilterChip key={item} active={stage === item} onClick={() => setParams({ stage: item, enquiry: null })}>{item === 'all' ? 'All stages' : item}</FilterChip>)}</div><div className="flex flex-wrap items-center gap-x-5 gap-y-3"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-[var(--text2)]">Cargo</span>{(['all', 'bulk', 'bagged'] as const).map((item) => <FilterChip key={item} active={type === item} onClick={() => setParams({ type: item, enquiry: null })}>{item === 'all' ? 'All types' : item}</FilterChip>)}</div><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-[var(--text2)]">Region</span>{(['all', 'med', 'meg', 'asia'] as const).map((item) => <FilterChip key={item} active={region === item} onClick={() => setParams({ freightRegion: item, enquiry: null })}>{item === 'all' ? 'All regions' : item.toUpperCase()}</FilterChip>)}</div></div></div>
      <DataPanel title={panels.routes || 'Port-to-port freight routes'} description="Blue enquiry, amber lineup and green confirmed arcs. Port points are sized by routed tonnage; selecting an arc highlights its row." query={freight} isEmpty={!items.length} emptyMessage={isMock && stage !== 'all' && stage !== 'enquiry' ? 'The supplied mock contains enquiry-stage items only.' : (panels.routesEmpty || 'No supplied freight items match these filters.')} className="mb-5">
        <TradeGlobe data={[]} mode="freight" selection={{ enquiryId: selectedId }} freightItems={items} stage={stage} period={stage === 'all' ? 'All stages' : stage} units="t routed" height={460} onArcSelect={(id) => setParam('enquiry', id)} onClearSelection={() => setParam('enquiry', null)} />
      </DataPanel>
      <div className="grid items-start gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <ChartPanel title={panels.laycan || 'Laycan week'} description="Quantity range midpoint by laycan opening week · tonnes" query={freight} isEmpty={!weeks.length} height={300}>
          <Bar data={{ labels: weeks.map((week) => `Week of ${displayDateShort(week)}`), datasets: [{ label: 'Freight quantity', data: weekVolumes, backgroundColor: '#0969da', borderRadius: 3, maxBarThickness: 42 }] }} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (context) => `${fmtInteger(context.parsed.y)} t` } } }, scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, ticks: { font: chartFont, callback: (value) => fmtCompact(Number(value)) } } } }} />
        </ChartPanel>
        <DataPanel title={panels.vessels || 'Vessel size rows'} description="Filtered item count and quantity by stated vessel class" query={freight} isEmpty={!items.length}>
          <div className="space-y-4">{vesselNames.map((vessel) => { const vesselItems = items.filter((item) => item.vesselClass === vessel); const qty = vesselItems.reduce((totalQty, item) => totalQty + (item.qtyMin + item.qtyMax) / 2, 0); return <div key={vessel}><div className="flex items-end justify-between gap-3"><div><p className="text-sm font-medium">{vessel}</p><p className="text-xs text-[var(--text2)]">{vesselItems.length} items</p></div><p className="numeric text-sm font-semibold">{fmtInteger(qty)} t</p></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><div className="h-full bg-[var(--teal)]" style={{ width: `${total ? qty / total * 100 : 0}%` }} /></div></div> })}</div>
        </DataPanel>
      </div>
      <DataPanel title={panels.items || 'Urea freight items'} description="Quantities show the supplied range. Select a route or row to synchronise its highlight." query={freight} isEmpty={!items.length} emptyMessage={panels.itemsEmpty || 'No supplied freight observations match this stage and filter combination.'} className="mt-5">
        <div className="max-h-[560px] overflow-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[1180px]"><thead><tr><th>ID</th><th>Stage</th><th>Load</th><th>Discharge</th><th className="text-right">Quantity · t</th><th>Type</th><th>Vessel</th><th>Laycan / ETA</th><th>Charterer</th><th className="text-right">Rate</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} ref={item.id === selectedId ? selectedRef : undefined} className={item.id === selectedId ? 'row-selected' : ''} onClick={() => setParam('enquiry', item.id)}><td><button type="button" className="numeric font-medium text-[var(--accent)]" onClick={(event) => { event.stopPropagation(); setParam('enquiry', item.id) }}>{item.id}</button></td><td><span className={`cargo-tag ${item.stage === 'lineup' ? 'cargo-tag-bagged' : ''}`}>{item.stage}</span></td><td><span className="font-medium">{item.loadPort?.name ?? '—'}</span><span className="block text-xs text-[var(--text2)]">{item.loadPort?.iso3 ?? 'Regional port'}</span></td><td><span className="font-medium">{item.dischargePort?.name ?? '—'}</span><span className="block text-xs text-[var(--text2)]">{item.dischargePort?.iso3 ?? 'Regional port'}</span></td><td className="numeric whitespace-nowrap text-right font-medium">{item.qtyMin === item.qtyMax ? fmtInteger(item.qtyMin) : `${fmtInteger(item.qtyMin)}–${fmtInteger(item.qtyMax)}`}</td><td><span className={`cargo-tag ${item.packaging === 'bagged' ? 'cargo-tag-bagged' : ''}`}>{item.packaging}</span></td><td>{item.vesselName ?? item.vesselClass ?? '—'}</td><td className="numeric whitespace-nowrap">{item.laycanFrom ? `${displayDateShort(item.laycanFrom)}–${item.laycanTo ? displayDateShort(item.laycanTo) : '—'}` : item.eta ? displayDateShort(item.eta.slice(0, 10)) : '—'}</td><td>{item.charterer ?? '—'}</td><td className="numeric text-right">{item.rate == null ? '—' : `${item.rate} ${item.rateType ?? ''}`}</td></tr>)}</tbody></table></div>
      </DataPanel>
      <DataPanel title={panels.fixtures || 'Fixtures and rates'} description="Recent urea fixture records with RateValue and RateType. Fixture rates are not inferred from cargo enquiries or vessel class." query={fixtures} isEmpty={!fixtureItems.length} emptyMessage={isMock ? 'No fixture or rate observations are included in the supplied mock pack.' : 'No urea fixtures are available for this period.'} className="mt-5">
        <div className="overflow-x-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[900px]"><thead><tr><th>Fixture</th><th>Vessel</th><th>Route</th><th className="text-right">Quantity · t</th><th>Laycan</th><th>Charterer</th><th className="text-right">Rate</th><th>Rate type</th></tr></thead><tbody>{fixtureItems.map((item) => <tr key={item.id}><td className="numeric font-medium">{item.id}</td><td>{item.vesselName ?? item.vesselClass ?? '—'}</td><td>{item.loadPort?.name ?? '—'} → {item.dischargePort?.name ?? '—'}</td><td className="numeric text-right">{fmtInteger((item.qtyMin + item.qtyMax) / 2)}</td><td>{item.laycanFrom ? displayDateShort(item.laycanFrom) : '—'}</td><td>{item.charterer ?? '—'}</td><td className="numeric text-right font-medium">{item.rate ?? '—'}</td><td>{item.rateType ?? '—'}</td></tr>)}</tbody></table></div>
      </DataPanel>
      <DataPanel title={panels.argus || 'Argus urea freight assessments'} description={argus.data?.asOf ? `Argus Nitrogen · ${argus.data.asOf} · assessed low/high $/t ranges. These are not Signal enquiries, fixtures or confirmed voyages.` : 'Published Argus urea freight assessments appear here in their own source-specific view.'} query={argus} isEmpty={!argusFreight.length} emptyMessage="No published Argus urea freight routes match the shared filters." className="mt-5">
        <div className="overflow-x-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[850px]"><thead><tr><th>Loading</th><th>Destination</th><th className="text-right">Tonnage · kt</th><th className="text-right">Low · $/t</th><th className="text-right">High · $/t</th><th>Issue / page</th></tr></thead><tbody>{argusFreight.map((item) => <tr key={`${item.documentId}:${item.key}`}><td className="font-medium">{item.loading}</td><td>{item.destination}</td><td className="numeric text-right">{item.tonnageKt}</td><td className="numeric text-right">{item.rateLow}</td><td className="numeric text-right">{item.rateHigh}</td><td className="numeric">{item.issue} · p.{item.page}</td></tr>)}</tbody></table></div>
      </DataPanel>
      <DataPanel title={panels.lineups || 'Argus Brazil import line-ups'} description="Vessel-level Argus observations in 000 tonnes product. Printed totals are shown separately and never replaced by a recalculated sum. Licensed data, internal use only." query={argus} isEmpty={!argusLineups.length} emptyMessage="No published Argus Brazil line-ups match the shared filters." className="mt-5">
        {argusTotals.length > 0 && <div className="mb-4 flex flex-wrap gap-2">{argusTotals.map((item) => <span key={`${item.documentId}:${item.key}`} className="trend-pill">{item.product} · {item.period}: <strong className="numeric ml-1">{item.quantityKt} kt</strong></span>)}</div>}
        <div className="max-h-[620px] overflow-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[1080px]"><thead><tr><th>Product</th><th>Vessel</th><th className="text-right">Quantity · kt</th><th>Origin</th><th>Discharge port</th><th>Status</th><th>ETB</th><th>Issue / page</th></tr></thead><tbody>{argusLineups.map((item) => <tr key={`${item.documentId}:${item.key}`}><td>{item.product}</td><td className="font-medium">{item.vessel}</td><td className="numeric text-right">{item.quantityKt}</td><td>{item.origin}</td><td>{item.dischargePort}</td><td>{item.status}</td><td className="numeric">{item.etb}</td><td className="numeric">{item.issue} · p.{item.page}</td></tr>)}</tbody></table></div>
      </DataPanel>
    </>
  )
}
