import { useMemo } from 'react'
import { useNavigate, useParams } from '@/analytics-workspace/router'
import type { ChartOptions } from 'chart.js'
import { useMeta, usePorts, useSignalArrivals, useSignalFlows, useSignalVoyages, useTracker, useVesselFlow } from '@/analytics-workspace/api/hooks'
import { ApiError } from '@/analytics-workspace/api/types'
import { ChartPanel } from '@/analytics-workspace/components/ChartPanel'
import { DataPanel, FilterChip, KpiTile, PageIntro } from '@/analytics-workspace/components/DataPanel'
import { Bar, chartFont, chartGrid, Doughnut, Line } from '@/analytics-workspace/components/charts'
import { TradeGlobe } from '@/analytics-workspace/components/globe/TradeGlobe'
import type { GlobeCountryDatum, TradeArc } from '@/analytics-workspace/components/globe/types'
import { CHART_COLORS, regionColor } from '@/analytics-workspace/lib/colors'
import { average, cumulative, fmtCompact, fmtInteger, fmtPct, MONTHS, sum } from '@/analytics-workspace/lib/format'
import { signalFlowArcs, trackerPoints } from '@/analytics-workspace/lib/globe'
import { useActiveSections } from '@/analytics-workspace/cms-headings'
import { useAnalyticsFilters, usePageBriefSnapshot, usePersonalisedCountries, yearInRange } from '@/analytics-workspace/lib/filters'
import { useUrlState } from '@/analytics-workspace/lib/url'

const trackerLineOptions: ChartOptions<'line'> = {
  responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, spanGaps: false,
  plugins: { legend: { position: 'bottom', labels: { font: chartFont, usePointStyle: true, boxWidth: 9 } } },
  scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, ticks: { font: chartFont, callback: (value) => fmtCompact(Number(value)) } } },
}

function isoDate(offsetDays: number) {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + offsetDays)
  return date.toISOString().slice(0, 10)
}

function signalDescription(source?: string, asOf?: string) {
  return `Signal Ocean${source === 'mock' ? ' · mock contract' : ''} · as of ${asOf ? new Date(asOf).toLocaleString('en-GB') : '—'}`
}

function nowcastHatch(): CanvasPattern | string {
  if (typeof document === 'undefined') return 'rgba(130,80,223,0.4)'
  const canvas = document.createElement('canvas')
  canvas.width = 10; canvas.height = 10
  const context = canvas.getContext('2d')
  if (!context) return 'rgba(130,80,223,0.4)'
  context.fillStyle = 'rgba(130,80,223,0.18)'; context.fillRect(0, 0, 10, 10)
  context.strokeStyle = '#8250df'; context.lineWidth = 2
  context.beginPath(); context.moveTo(-2, 10); context.lineTo(10, -2); context.moveTo(3, 13); context.lineTo(13, 3); context.stroke()
  return context.createPattern(canvas, 'repeat') ?? 'rgba(130,80,223,0.4)'
}

function PaceRow({ label, actual, expected, variance, unavailable }: { label: string; actual: number | null; expected: number | null; variance: number | null; unavailable?: string }) {
  const width = actual !== null && expected ? Math.min(100, actual / expected * 100) : 0
  return <div className="border-t border-[var(--border)] py-4 first:border-t-0 first:pt-0 last:pb-0"><div className="flex flex-wrap items-center justify-between gap-3 text-sm"><span className="font-medium">{label}</span><span className={`numeric text-lg font-semibold ${(variance ?? 0) < 0 ? 'text-[var(--red)]' : 'text-[var(--green)]'}`}>{fmtPct(variance, 1, true)}</span><span className="numeric text-[var(--text2)]">{actual === null ? '—' : `${fmtInteger(actual)} t`} / {expected === null ? '—' : `${fmtInteger(expected)} t expected`}</span></div>{unavailable ? <p className="mt-2 text-xs text-[var(--text2)]">{unavailable}</p> : <><div className="relative mt-3 h-3 overflow-hidden rounded-full bg-[var(--surface2)]"><div className={`h-full rounded-full ${(variance ?? 0) < 0 ? 'bg-[var(--amber)]' : 'bg-[var(--green)]'}`} style={{ width: `${width}%` }} /></div><div className="mt-2 flex justify-between text-xs text-[var(--text2)]"><span>0</span><span>Seasonal expectation = 100%</span></div></>}</div>
}

export default function MarketTrackerPage() {
  const panels = useActiveSections().panels ?? {}
  const { country = 'TUR' } = useParams()
  const navigate = useNavigate()
  const { filters, setCountries } = useAnalyticsFilters()
  const iso3 = (filters.countries[0] ?? country).toUpperCase()
  const { searchParams, setParam } = useUrlState()
  const originMode = searchParams.get('originSource') === 'signal' ? 'signal' : 'customs'
  const tracker = useTracker(iso3)
  const vessel = useVesselFlow(iso3)
  const ports = usePorts()
  const meta = useMeta()
  const countryOptions = usePersonalisedCountries()
  const arrivals = useSignalArrivals(iso3, { from: filters.from, to: filters.to })
  const signalOrigins = useSignalFlows({ flow: 'imp', country: iso3, from: filters.range === 'all' ? isoDate(-90) : filters.from, to: filters.range === 'all' ? isoDate(0) : filters.to, horizon: 'Historic', level: 'country' }, originMode === 'signal')
  const inbound = useSignalVoyages({ country: iso3, direction: 'inbound', from: filters.from, to: filters.to, limit: 200 })
  const data = tracker.data
  const notCovered = tracker.error instanceof ApiError && tracker.error.status === 404
  const selectedCountry = meta.data?.countries.find((item) => item.iso3 === iso3)
  const regionMismatch = Boolean(filters.region && selectedCountry && selectedCountry.region !== filters.region)
  const countryName = selectedCountry?.displayName ?? (iso3 === 'TUR' ? 'Turkey' : iso3)
  const currentYear = data?.latestMonth.slice(0, 4) ?? '2026'
  const monthIndex = data ? Number(data.latestMonth.slice(5, 7)) - 1 : 8
  const currentYtd = data?.annual[currentYear] ?? 0
  const customsYtdInScope = Boolean(data && (!filters.from || filters.from <= `${currentYear}-01-01`) && (!filters.to || filters.to >= `${data.latestMonth}-01`))
  const visibleCurrentYtd = customsYtdInScope ? currentYtd : null
  const previousYear = String(Number(currentYear) - 1)
  const previousYtd = sum(data?.monthly[previousYear]?.slice(0, monthIndex + 1) ?? [])
  const fiveYears = ['2020', '2021', '2022', '2023', '2024']
  const averageAnnual = average(fiveYears.map((year) => data?.annual[year] ?? 0))
  const seasonalToDate = sum(data?.seasonalPct.slice(0, monthIndex + 1) ?? [])
  const expectedYtd = averageAnnual * seasonalToDate / 100
  const paceVariance = customsYtdInScope && expectedYtd ? (currentYtd - expectedYtd) / expectedYtd * 100 : null
  const yoy = customsYtdInScope && previousYtd ? (currentYtd - previousYtd) / previousYtd * 100 : null
  const years = Object.keys(data?.annual ?? {}).sort()
  const monthInScope = (year: string, index: number) => {
    const month = `${year}-${String(index + 1).padStart(2, '0')}`
    return (!filters.from || month >= filters.from.slice(0, 7)) && (!filters.to || month <= filters.to.slice(0, 7))
  }
  const visibleMonthly = (year: string) => (data?.monthly[year] ?? []).map((value, index) => monthInScope(year, index) ? value : null)
  const fiveYearValues = (index: number) => fiveYears.flatMap((year) => {
    const value = visibleMonthly(year)[index]
    return typeof value === 'number' ? [value] : []
  })
  const annualYearInScope = (year: string) => year === currentYear
    ? customsYtdInScope
    : yearInRange(year, filters) && (!filters.from || filters.from <= `${year}-01-01`) && (!filters.to || filters.to >= `${year}-12-31`)
  const visibleAnnualYears = years.filter(annualYearInScope)
  const nowcastMonths = useMemo(() => arrivals.data?.months.filter((item) => data && item.month > data.latestMonth && item.month.startsWith(currentYear)) ?? [], [arrivals.data, data, currentYear])
  const hasNowcast = customsYtdInScope && nowcastMonths.length > 0
  const nowcastTotal = hasNowcast ? sum(nowcastMonths.map((item) => item.tonnes)) : null
  const combinedYtd = nowcastTotal === null ? null : currentYtd + nowcastTotal
  const latestNowcastIndex = hasNowcast ? Math.max(...nowcastMonths.map((item) => Number(item.month.slice(5, 7)) - 1)) : monthIndex
  const combinedSeasonalToDate = sum(data?.seasonalPct.slice(0, latestNowcastIndex + 1) ?? [])
  const combinedExpectedYtd = hasNowcast ? averageAnnual * combinedSeasonalToDate / 100 : null
  const combinedPaceVariance = combinedYtd !== null && combinedExpectedYtd ? (combinedYtd - combinedExpectedYtd) / combinedExpectedYtd * 100 : null
  const monthlyNowcast = MONTHS.map((_, index) => {
    const month = `${currentYear}-${String(index + 1).padStart(2, '0')}`
    return nowcastMonths.find((item) => item.month === month)?.tonnes ?? null
  })
  const hatch = useMemo(() => nowcastHatch(), [])
  const customsOriginRows = useMemo(() => [...(data?.origins ?? [])].sort((a, b) => b.volume - a.volume), [data])
  const signalOriginRows = useMemo(() => {
    const grouped = new Map<string, { name: string; iso3: string; volume: number; estimatedTonnes: number }>()
    ;(signalOrigins.data?.flows ?? []).forEach((flow) => {
      if (!flow.originIso3) return
      const current = grouped.get(flow.originIso3) ?? {
        name: meta.data?.countries.find((country) => country.iso3 === flow.originIso3)?.displayName ?? flow.originIso3,
        iso3: flow.originIso3, volume: 0, estimatedTonnes: 0,
      }
      current.volume += flow.tonnes; current.estimatedTonnes += flow.tonnes * flow.estimatedShare
      grouped.set(flow.originIso3, current)
    })
    return [...grouped.values()].sort((a, b) => b.volume - a.volume)
  }, [signalOrigins.data, meta.data])
  const originRows = useMemo(() => originMode === 'signal' ? signalOriginRows : customsYtdInScope ? customsOriginRows : [], [originMode, signalOriginRows, customsYtdInScope, customsOriginRows])
  const originTotal = originMode === 'signal' ? sum(signalOriginRows.map((origin) => origin.volume)) : customsYtdInScope ? currentYtd : 0
  const voyages = inbound.data?.voyages ?? []
  const pipelineVoyages = voyages.filter((voyage) => {
    const arrival = voyage.dischargeArrivalDate?.slice(0, 10)
    return voyage.horizon !== 'Historic' && arrival && arrival >= isoDate(0) && arrival <= isoDate(30) && (!filters.from || arrival >= filters.from) && (!filters.to || arrival <= filters.to)
  })
  const pipelineOrigins = useMemo(() => {
    const grouped = new Map<string, { name: string; tonnes: number; estimatedTonnes: number }>()
    pipelineVoyages.forEach((voyage) => {
      if (voyage.quantityT === null) return
      const iso = voyage.loadPort?.iso3
      const key = iso ?? voyage.loadPort?.name ?? 'Unspecified origin'
      const current = grouped.get(key) ?? { name: meta.data?.countries.find((country) => country.iso3 === iso)?.displayName ?? voyage.loadPort?.name ?? 'Unspecified origin', tonnes: 0, estimatedTonnes: 0 }
      current.tonnes += voyage.quantityT!
      if (voyage.quantityEstimated) current.estimatedTonnes += voyage.quantityT
      grouped.set(key, current)
    })
    return [...grouped.values()].sort((a, b) => b.tonnes - a.tonnes)
  }, [pipelineVoyages, meta.data])
  const observedPipelineTonnes = pipelineVoyages.some((voyage) => voyage.quantityT !== null) ? sum(pipelineVoyages.map((voyage) => voyage.quantityT)) : null
  const fullPipelineWindowInScope = (!filters.from || filters.from <= isoDate(0)) && (!filters.to || filters.to >= isoDate(30))
  const pipelineTonnes = fullPipelineWindowInScope ? arrivals.data?.pipelineNext30dT ?? observedPipelineTonnes : observedPipelineTonnes
  const globeData = useMemo<GlobeCountryDatum[]>(() => {
    if (!meta.data || !originRows.length) return []
    const origins = originRows.flatMap((origin) => origin.iso3 ? [{
      iso3: origin.iso3, name: origin.name, displayName: origin.name,
      region: meta.data.countries.find((country) => country.iso3 === origin.iso3)?.region ?? 'Various', value: origin.volume / 1000,
    }] : [])
    return [...origins, { iso3, name: iso3, displayName: iso3 === 'TUR' ? 'Turkey' : iso3, region: 'West Asia', value: originTotal / 1000 }]
  }, [originRows, meta.data, iso3, originTotal])
  const arcs = useMemo<TradeArc[]>(() => {
    if (originMode === 'signal') return signalFlowArcs(signalOrigins.data?.flows ?? [])
    return originRows.filter((origin) => origin.iso3).map((origin) => ({
      id: `${origin.iso3}-${iso3}`, fromIso3: origin.iso3!, toIso3: iso3, value: origin.volume,
      color: regionColor(meta.data?.countries.find((country) => country.iso3 === origin.iso3)?.region ?? ''),
      label: `${origin.name} → Turkey · ${fmtInteger(origin.volume)} t`,
    })) ?? []
  }, [originMode, signalOrigins.data, originRows, iso3, meta.data])
  const points = trackerPoints(ports.data ?? [], vessel.data?.dischargePorts ?? [])
  const globeQuery = { isLoading: tracker.isLoading || ports.isLoading || vessel.isLoading || meta.isLoading || (originMode === 'signal' && signalOrigins.isLoading), isError: tracker.isError || ports.isError || meta.isError || (originMode === 'signal' && signalOrigins.isError), error: tracker.error ?? ports.error ?? meta.error ?? (originMode === 'signal' ? signalOrigins.error : null), refetch: () => { if (tracker.isError) void tracker.refetch(); if (ports.isError) void ports.refetch(); if (meta.isError) void meta.refetch(); if (originMode === 'signal' && signalOrigins.isError) void signalOrigins.refetch() } }
  const originQuery = originMode === 'signal' ? signalOrigins : tracker
  const annualOptions: ChartOptions<'bar'> = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (context) => `${fmtInteger(context.parsed.y)} t` } } }, scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, ticks: { font: chartFont, callback: (value) => fmtCompact(Number(value)) } } } }
  const hasPageCoverage = !notCovered && !regionMismatch

  usePageBriefSnapshot({
    pageTitle: `${countryName} Market Tracker`,
    country: iso3,
    metrics: hasPageCoverage ? [
      { label: `${currentYear} customs YTD`, value: visibleCurrentYtd === null ? 'Not in selected scope' : `${fmtInteger(visibleCurrentYtd)} t`, detail: `Through ${data?.latestMonth ?? 'latest supplied month'}`, source: data?.source },
      { label: 'Customs + nowcast', value: combinedYtd === null ? 'Not supplied' : `${fmtInteger(combinedYtd)} t`, detail: hasNowcast ? `${fmtInteger(nowcastTotal)} t post-customs vessel-tracked estimate` : 'No compatible post-customs observation', source: arrivals.data?.source },
      { label: `Vs ${previousYear} same period`, value: fmtPct(yoy, 1, true), source: data?.source },
      { label: '5-yr seasonal expectation', value: customsYtdInScope ? `${fmtInteger(expectedYtd)} t` : 'Not in selected scope', source: data?.source },
      { label: 'Customs pace variance', value: fmtPct(paceVariance, 1, true), source: data?.source },
      { label: 'Pipeline · next 30 days', value: pipelineTonnes === null ? 'Not supplied' : `${fmtInteger(pipelineTonnes)} t`, source: arrivals.data?.source ?? inbound.data?.source },
    ] : [],
    series: hasPageCoverage ? [
      { name: `${currentYear} monthly customs imports`, labels: [...MONTHS], values: visibleMonthly(currentYear), unit: 't product', source: data?.source },
      { name: `${currentYear} monthly vessel-tracked estimate`, labels: [...MONTHS], values: monthlyNowcast, unit: 't product', source: arrivals.data?.source },
      { name: originMode === 'signal' ? 'Vessel-tracked origin volumes' : 'Customs origin volumes', labels: originRows.map((origin) => origin.name), values: originRows.map((origin) => origin.volume), unit: 't product', source: originMode === 'signal' ? signalOrigins.data?.source : data?.source },
    ] : [],
    tables: hasPageCoverage ? [
      { name: 'Visible origin table', columns: ['Origin', 'ISO3', 'Volume t', 'Share %'], source: originMode === 'signal' ? signalOrigins.data?.source : data?.source, rows: originRows.slice(0, 30).map((origin) => [origin.name, origin.iso3, origin.volume, originTotal ? origin.volume / originTotal * 100 : null]) },
      { name: 'Next-30-day pipeline origins', columns: ['Origin', 'Tonnes', 'Estimated tonnes'], source: inbound.data?.source, rows: pipelineOrigins.slice(0, 30).map((origin) => [origin.name, origin.tonnes, origin.estimatedTonnes]) },
    ] : [],
    notes: [
      'Official customs actuals and Signal vessel-tracked estimates remain separate; Current/Future pipeline quantities are not counted as customs actuals.',
      'Customs + nowcast is calculated only when compatible post-customs observations exist.',
      filters.countries.length > 1 ? `Market Tracker shows the first selected country (${iso3}); the shared filter retains all selected countries for other pages.` : 'The shared country filter selects the tracker destination.',
      ...(notCovered ? [`No monthly customs tracker coverage is supplied for ${iso3}.`] : []),
      ...(regionMismatch ? [`${countryName} does not match the selected ${filters.region} region filter.`] : []),
    ],
  })

  if (notCovered) return <><PageIntro title="Market Tracker" description="Monthly customs tracking is parameterised by country. Add a backend response and mock file to extend coverage." /><DataPanel title={`${panels.covered || 'No tracker coverage'} · ${iso3}`} isEmpty emptyMessage={panels.coveredBody || 'Only Turkey (TUR) has supplied monthly customs data. Use /tracker/TUR or add a new tracker country as described in the README.'}>{null}</DataPanel><button type="button" className="button-primary mt-4" onClick={() => { setCountries(['TUR']); navigate('/tracker/TUR') }}>{panels.open || 'Open Turkey tracker'}</button></>
  if (regionMismatch) return <><PageIntro title={`${countryName} Market Tracker`} description="The shared region and country filters must identify compatible coverage." /><DataPanel title="No tracker observations in this region scope" isEmpty emptyMessage={`${countryName} is not in ${filters.region}. Clear the region filter or choose a compatible country.`}>{null}</DataPanel></>

  return (
    <>
      <PageIntro title={`${countryName} Market Tracker`} description={`${data?.source ?? 'Monthly customs tracker'} · official customs actuals remain separate from vessel-tracked estimates`} actions={<label className="text-xs font-medium text-[var(--text2)]">Tracker country<select className="form-control ml-2 w-36" value={iso3} onChange={(event) => { setCountries([event.target.value]); navigate(`/tracker/${event.target.value}`) }}>{countryOptions.map((item) => <option key={item.iso3} value={item.iso3 ?? ''}>{item.displayName}</option>)}</select></label>} />
      <DataPanel title={`${currentYear} ${panels.position || 'import position'} through ${MONTHS[monthIndex]}`} query={tracker} className="mb-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5"><KpiTile label={`${currentYear} customs YTD`} value={visibleCurrentYtd === null ? '—' : `${fmtCompact(visibleCurrentYtd)} t`} note={visibleCurrentYtd === null ? 'Outside the selected date scope' : fmtInteger(visibleCurrentYtd)} tone="green" /><KpiTile label="Customs + nowcast" value={combinedYtd === null ? '—' : `${fmtCompact(combinedYtd)} t`} note={hasNowcast ? `${fmtCompact(nowcastTotal)} t vessel-tracked estimate` : 'No post-customs nowcast mock is supplied'} tone="blue" /><KpiTile label={`Vs ${previousYear} same period`} value={fmtPct(yoy, 1, true)} note={`${previousYear} customs YTD ${fmtInteger(previousYtd)} t`} /><KpiTile label="5-yr seasonal expectation" value={customsYtdInScope ? `${fmtCompact(expectedYtd)} t` : '—'} note={customsYtdInScope ? `${fmtPct(seasonalToDate)} of average annual pace` : 'Outside the selected date scope'} /><KpiTile label="Customs pace variance" value={fmtPct(paceVariance, 1, true)} note="Customs actual vs seasonal expectation" tone="amber" /></div>
      </DataPanel>
      <DataPanel title={panels.pipeline || 'Next 30 days · inbound pipeline'} description={`${signalDescription(arrivals.data?.source ?? inbound.data?.source, arrivals.data?.asOf ?? inbound.data?.asOf)} · Current and Expected voyages plus matched lineups. Future quantities are not counted as customs actuals.`} query={arrivals.isError ? arrivals : inbound} className="mb-5">
        <div className="grid gap-5 lg:grid-cols-[240px_1fr]"><KpiTile label="Pipeline · next 30 days" value={pipelineTonnes === null ? '—' : `${fmtCompact(pipelineTonnes)} t`} note={pipelineTonnes === null ? 'No pipeline observation is supplied in the mock pack' : 'Vessel-tracked inbound quantity'} tone="blue" /><div>{pipelineOrigins.length ? <div className="space-y-3">{pipelineOrigins.map((origin) => { const total = sum(pipelineOrigins.map((item) => item.tonnes)); const share = total ? origin.tonnes / total * 100 : 0; return <div key={origin.name}><div className="mb-1 flex justify-between gap-3 text-xs"><span>{origin.name}</span><span className="numeric">{fmtInteger(origin.tonnes)} t · {fmtPct(share)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><div className="h-full rounded-full bg-[#1b7c83]" style={{ width: `${share}%` }} /></div></div>})}</div> : <div className="empty-state" role="status"><p>No Current/Future voyage or lineup origin breakdown is supplied for the next 30 days.</p></div>}</div></div>
      </DataPanel>
      <DataPanel title={originMode === 'signal' ? `Origin flows · vessel-tracked ${filters.range === 'all' ? 'last 90 days' : 'selected period'}` : `${currentYear} origin flows into ${countryName} · customs`} description={originMode === 'signal' ? `${signalDescription(signalOrigins.data?.source, signalOrigins.data?.asOf)} · country extrusion and arcs use product tonnes; discharge points use supplied vessel-flow shares.` : 'TurkStat customs YTD origins. Switch to vessel-tracked to compare the last-90-day Signal view without merging the two series.'} query={globeQuery} className="mb-5" actions={<div className="flex gap-1"><FilterChip active={originMode === 'customs'} onClick={() => setParam('originSource', null)}>Customs YTD</FilterChip><FilterChip active={originMode === 'signal'} onClick={() => setParam('originSource', 'signal')}>Vessel-tracked · 90 days</FilterChip></div>}>
        <TradeGlobe data={globeData} mode="tracker" selection={{ iso3 }} arcs={arcs} points={points} voyageFlows={originMode === 'signal' ? voyages : []} vesselPositions={originMode === 'signal' ? voyages.filter((voyage) => voyage.horizon === 'Current') : []} showHorizonControls={originMode === 'signal'} units="000 t product" period={originMode === 'signal' ? `Signal · ${filters.range === 'all' ? 'last 90 days' : 'selected period'}` : 'TurkStat · customs YTD'} height={460} />
      </DataPanel>
      <div className="grid gap-5 xl:grid-cols-2">
        <ChartPanel title="Cumulative YTD" description={`${years.slice(-3).join(', ')} customs actuals and five-year seasonal pace · tonnes`} query={tracker} height={330}>
          {data && <Line data={{ labels: [...MONTHS], datasets: [
            { label: '2024', data: cumulative(visibleMonthly('2024')), borderColor: '#8c959f', backgroundColor: '#8c959f', pointRadius: 2, tension: 0.25 },
            { label: '2025', data: cumulative(visibleMonthly('2025')), borderColor: '#0969da', backgroundColor: '#0969da', pointRadius: 2, tension: 0.25 },
            { label: currentYear, data: cumulative(visibleMonthly(currentYear)), borderColor: '#1a7f37', backgroundColor: '#1a7f37', pointRadius: 3, tension: 0.25 },
            { label: '5-yr seasonal pace', data: cumulative(data.seasonalPct).map((value) => (value ?? 0) * averageAnnual / 100), borderColor: '#9a6700', borderDash: [5, 4], pointRadius: 0, tension: 0.25 },
          ] }} options={trackerLineOptions} />}
        </ChartPanel>
        <ChartPanel title="Annual import totals" description={`${currentYear} is customs YTD through ${MONTHS[monthIndex]} · nowcast is not added · tonnes`} query={tracker} isEmpty={!visibleAnnualYears.length} emptyMessage="Annual totals are hidden for partial-year scopes; use the monthly charts for the selected months." height={330}>
          {data && <Bar data={{ labels: visibleAnnualYears, datasets: [{ data: visibleAnnualYears.map((year) => data.annual[year]), backgroundColor: visibleAnnualYears.map((year) => year === currentYear ? '#1a7f37' : '#0969da'), borderRadius: 3, maxBarThickness: 42 }] }} options={annualOptions} />}
        </ChartPanel>
        <ChartPanel title="Monthly imports · customs + nowcast" description={`TurkStat customs actuals; hatched bars are ${signalDescription(arrivals.data?.source, arrivals.data?.asOf)} vessel-tracked estimates. ${hasNowcast ? `${nowcastMonths.length} post-customs month(s) supplied.` : 'No months after September 2026 are supplied in the mock pack.'}`} query={tracker.isError ? tracker : arrivals} height={330}>
          {data && <Bar data={{ labels: [...MONTHS], datasets: [
            { label: '2024 · customs', data: visibleMonthly('2024'), backgroundColor: '#8c959f' },
            { label: '2025 · customs', data: visibleMonthly('2025'), backgroundColor: '#0969da' },
            { label: `${currentYear} · customs`, data: visibleMonthly(currentYear), backgroundColor: '#1a7f37' },
            { label: `${currentYear} · vessel-tracked estimate`, data: monthlyNowcast, backgroundColor: hatch, borderColor: '#8250df', borderWidth: 1 },
          ] }} options={{ ...annualOptions, plugins: { ...annualOptions.plugins, legend: { position: 'bottom', labels: { font: chartFont, usePointStyle: true, boxWidth: 9 } } } }} />}
        </ChartPanel>
        <ChartPanel title="Five-year trend band" description={`2020–2024 monthly customs minimum, maximum and average; ${currentYear} customs overlay · tonnes`} query={tracker} height={330}>
          {data && <Line data={{ labels: [...MONTHS], datasets: [
            { label: '5-yr minimum', data: MONTHS.map((_, index) => fiveYearValues(index).length ? Math.min(...fiveYearValues(index)) : null), borderColor: 'rgba(140,149,159,0.35)', pointRadius: 0 },
            { label: '5-yr maximum', data: MONTHS.map((_, index) => fiveYearValues(index).length ? Math.max(...fiveYearValues(index)) : null), borderColor: 'rgba(140,149,159,0.35)', backgroundColor: 'rgba(207,226,250,0.45)', pointRadius: 0, fill: '-1' },
            { label: '5-yr average', data: MONTHS.map((_, index) => fiveYearValues(index).length ? average(fiveYearValues(index)) : null), borderColor: '#8250df', backgroundColor: '#8250df', pointRadius: 2 },
            { label: currentYear, data: visibleMonthly(currentYear), borderColor: '#1a7f37', backgroundColor: '#1a7f37', pointRadius: 3 },
          ] }} options={trackerLineOptions} />}
        </ChartPanel>
      </div>
      <DataPanel title="Seasonal pace indicator" description="Official customs YTD and customs + vessel-tracked nowcast shown separately against their respective same-period seasonal expectations" query={tracker} className="mt-5">
        <PaceRow label="Customs YTD" actual={visibleCurrentYtd} expected={customsYtdInScope ? expectedYtd : null} variance={paceVariance} unavailable={customsYtdInScope ? undefined : 'The customs YTD period is outside the selected date scope.'} />
        <PaceRow label="Customs + nowcast" actual={combinedYtd} expected={combinedExpectedYtd} variance={combinedPaceVariance} unavailable={hasNowcast ? undefined : 'No post-customs vessel-tracked estimate is supplied, so a combined pace is not calculated.'} />
      </DataPanel>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        <ChartPanel title={originMode === 'signal' ? 'Origin volumes · vessel-tracked 90 days' : `${currentYear} origin volumes · customs`} description={originMode === 'signal' ? signalDescription(signalOrigins.data?.source, signalOrigins.data?.asOf) : 'Urea-only TurkStat customs volumes · tonnes'} query={originQuery} isEmpty={!originRows.length} emptyMessage="No vessel-tracked origin observations are supplied for this country and period." height={390}>
          <Bar data={{ labels: originRows.map((origin) => origin.name).reverse(), datasets: [{ data: originRows.map((origin) => origin.volume).reverse(), backgroundColor: originMode === 'signal' ? '#1b7c83' : '#1a7f37', maxBarThickness: 18, borderRadius: 3 }] }} options={{ ...annualOptions, indexAxis: 'y', scales: { x: { grid: chartGrid, ticks: { font: chartFont, callback: (value) => fmtCompact(Number(value)) } }, y: { grid: { display: false }, ticks: { font: chartFont } } } }} />
        </ChartPanel>
        <ChartPanel title={originMode === 'signal' ? 'Origin mix · vessel-tracked 90 days' : `${currentYear} origin mix · customs`} description={originMode === 'signal' ? signalDescription(signalOrigins.data?.source, signalOrigins.data?.asOf) : 'Share of reported customs origin volumes'} query={originQuery} isEmpty={!originRows.length} emptyMessage="No vessel-tracked origin observations are supplied for this country and period." height={390}>
          <Doughnut data={{ labels: originRows.map((origin) => origin.name), datasets: [{ data: originRows.map((origin) => origin.volume), backgroundColor: originRows.map((_, index) => CHART_COLORS[index % CHART_COLORS.length]), borderColor: '#ffffff', borderWidth: 2 }] }} options={{ responsive: true, maintainAspectRatio: false, cutout: '58%', plugins: { legend: { position: 'right', labels: { font: { ...chartFont, size: 10 }, boxWidth: 9, usePointStyle: true } }, tooltip: { callbacks: { label: (context) => ` ${fmtInteger(context.parsed)} t` } } } }} />
        </ChartPanel>
      </div>
      <DataPanel title={originMode === 'signal' ? 'Origin table · vessel-tracked last 90 days' : `Origin table · ${currentYear} customs YTD`} description={originMode === 'signal' ? `${signalDescription(signalOrigins.data?.source, signalOrigins.data?.asOf)} · sorted by observed tonnes` : 'Urea-only TurkStat customs origins, sorted by reported volume'} query={originQuery} isEmpty={!originRows.length} emptyMessage="No origin observations are supplied for this source and period." className="mt-5">
        <div className="overflow-x-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[620px]"><thead><tr><th>Origin</th><th>ISO3</th><th className="text-right">Volume · t</th><th className="text-right">Share</th>{originMode === 'signal' && <th className="text-right">Estimated</th>}</tr></thead><tbody>{originRows.map((origin) => <tr key={origin.name}><td className="font-medium">{origin.name}</td><td className="numeric text-[var(--text2)]">{origin.iso3 ?? 'Aggregate'}</td><td className="numeric text-right">{fmtInteger(origin.volume)}</td><td className="numeric text-right">{fmtPct(originTotal ? origin.volume / originTotal * 100 : null)}</td>{originMode === 'signal' && <td className="numeric text-right">{'estimatedTonnes' in origin && typeof origin.estimatedTonnes === 'number' ? fmtPct(origin.volume ? origin.estimatedTonnes / origin.volume * 100 : 0) : '—'}</td>}</tr>)}</tbody></table></div>
      </DataPanel>
    </>
  )
}
