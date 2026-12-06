import { useMemo } from 'react'
import { Settings } from 'lucide-react'
import { useNavigate, useParams } from '@/analytics-workspace/router'
import type { ChartOptions } from 'chart.js'
import { useArgusIntelligence, useBalance, useImportOrigins, useMeta, usePorts, useRankings, useSeasonal, useSignalFlows, useSignalVoyages, useVesselFlow } from '@/analytics-workspace/api/hooks'
import { ApiError, type ShareItem } from '@/analytics-workspace/api/types'
import { ChartPanel } from '@/analytics-workspace/components/ChartPanel'
import { CountrySearch } from '@/analytics-workspace/components/CountrySearch'
import { DataPanel, FilterChip, KpiTile, PageIntro } from '@/analytics-workspace/components/DataPanel'
import { Bar, chartFont, chartGrid, Line } from '@/analytics-workspace/components/charts'
import { TradeGlobe } from '@/analytics-workspace/components/globe/TradeGlobe'
import type { GlobeCountryDatum, GlobePoint } from '@/analytics-workspace/components/globe/types'
import { originArcs, rankingsToGlobe, signalFlowArcs, trackerPoints } from '@/analytics-workspace/lib/globe'
import { displayDateShort, fmt, fmtInteger, fmtPct, MONTHS } from '@/analytics-workspace/lib/format'
import { useUrlState } from '@/analytics-workspace/lib/url'
import { useUiStore } from '@/analytics-workspace/store'
import { dateInRange, useAnalyticsFilters, usePageBriefSnapshot, yearInRange } from '@/analytics-workspace/lib/filters'

const historyOptions: ChartOptions<'line'> = {
  responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
  plugins: { legend: { position: 'bottom', labels: { font: chartFont, usePointStyle: true, boxWidth: 9 } } },
  scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, title: { display: true, text: '000 t product', font: chartFont }, ticks: { font: chartFont } } },
}

function ShareBars({ items, colour = '#0969da' }: { items: ShareItem[]; colour?: string }) {
  return <div className="space-y-2.5">{items.map((item) => <div key={item.label}><div className="mb-1 flex justify-between gap-3 text-xs"><span>{item.label}</span><span className="numeric font-medium">{fmtPct(item.pct)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]"><div className="h-full rounded-full" style={{ width: `${Math.min(100, item.pct)}%`, backgroundColor: item.amber ? '#9a6700' : colour }} /></div></div>)}</div>
}

function isoDate(offsetDays: number) {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + offsetDays)
  return date.toISOString().slice(0, 10)
}

function voyageDate(value: string | null) {
  if (!value) return '—'
  return displayDateShort(value.slice(0, 10))
}

function signalDescription(source?: string, asOf?: string) {
  return `Signal Ocean${source === 'mock' ? ' · mock contract' : ''} · as of ${asOf ? new Date(asOf).toLocaleString('en-GB') : '—'}`
}

export default function CountryReportPage() {
  const { name = 'TUR' } = useParams()
  const navigate = useNavigate()
  const { searchParams, setParam, setParams } = useUrlState()
  const { filters, setCountries } = useAnalyticsFilters()
  const originSource = searchParams.get('originSource') === 'signal' ? 'signal' : 'ifa'
  const meta = useMeta()
  const requestedName = filters.countries[0] ?? name
  const countryRef = meta.data?.countries.find((country) => country.iso3?.toUpperCase() === requestedName.toUpperCase() || country.name.toLowerCase() === decodeURIComponent(requestedName).toLowerCase() || country.displayName.toLowerCase() === decodeURIComponent(requestedName).toLowerCase())
  const iso3 = countryRef?.iso3 ?? (/^[A-Za-z]{3}$/.test(requestedName) ? requestedName.toUpperCase() : 'TUR')
  const countryInRegion = !filters.region || countryRef?.region === filters.region
  const ifaInScope = yearInRange('2016', filters)
  const balance = useBalance(iso3)
  const displayName = balance.data?.country.displayName ?? countryRef?.displayName ?? iso3
  const argus = useArgusIntelligence({ kind: 'article', country: displayName })
  const argusArticles = (argus.data?.articles ?? []).filter((article) => dateInRange(article.publicationDate, filters))
  const originUnits = useUiStore((state) => state.preferences.originUnits)
  const setOriginUnits = useUiStore((state) => state.setOriginUnits)
  const setPreferencesOpen = useUiStore((state) => state.setPreferencesOpen)
  const origins = useImportOrigins(iso3, '2016', originUnits, ifaInScope)
  const seasonal = useSeasonal(iso3)
  const vessel = useVesselFlow(iso3)
  const ports = usePorts()
  const importRankings = useRankings('imp', '2016', filters.region)
  const signalOrigins = useSignalFlows({ flow: 'imp', country: iso3, from: filters.from ?? isoDate(-365), to: filters.to ?? isoDate(0), horizon: 'Historic', level: 'country' })
  const historicRoutes = useSignalFlows({ flow: 'imp', country: iso3, from: filters.from ?? isoDate(-90), to: filters.to ?? isoDate(0), horizon: 'Historic', level: 'port' })
  const inbound = useSignalVoyages({ country: iso3, direction: 'inbound', from: filters.from, to: filters.to, limit: 200 })
  const visibleBalanceYears = (balance.data?.years ?? []).filter((year) => yearInRange(year.year, filters))
  const latest = visibleBalanceYears.at(-1)
  const ifaArcs = useMemo(() => meta.data ? originArcs(origins.data?.origins ?? [], iso3, meta.data.countries) : [], [meta.data, origins.data, iso3])
  const signalOriginRows = useMemo(() => {
    const grouped = new Map<string, { iso3: string; name: string; tonnes: number; estimatedTonnes: number }>()
    ;(signalOrigins.data?.flows ?? []).forEach((flow) => {
      if (!flow.originIso3) return
      const current = grouped.get(flow.originIso3) ?? {
        iso3: flow.originIso3,
        name: meta.data?.countries.find((country) => country.iso3 === flow.originIso3)?.displayName ?? flow.originIso3,
        tonnes: 0, estimatedTonnes: 0,
      }
      current.tonnes += flow.tonnes
      current.estimatedTonnes += flow.tonnes * flow.estimatedShare
      grouped.set(flow.originIso3, current)
    })
    const rows = [...grouped.values()].sort((a, b) => b.tonnes - a.tonnes)
    const total = rows.reduce((sum, row) => sum + row.tonnes, 0)
    return { total, rows: rows.map((row) => ({ ...row, sharePct: total ? row.tonnes / total * 100 : 0, estimatedShare: row.tonnes ? row.estimatedTonnes / row.tonnes : 0 })) }
  }, [signalOrigins.data, meta.data])
  const originsNotCovered = origins.error instanceof ApiError && origins.error.status === 404
  const vesselNotCovered = vessel.error instanceof ApiError && vessel.error.status === 404
  const originQuery = originSource === 'ifa' ? { ...origins, isError: origins.isError && !originsNotCovered } : signalOrigins
  const vesselQuery = { ...vessel, isError: vessel.isError && !vesselNotCovered }
  const expectedSeasonal = seasonal.data?.profilePct.map((pct) => (seasonal.data?.annualImports['2016'] ?? 0) * pct / 100) ?? []
  const voyages = (inbound.data?.voyages ?? []).filter((voyage) => voyage.horizon !== 'Historic')
  const globeData = useMemo<GlobeCountryDatum[]>(() => {
    if (originSource === 'ifa') return ifaInScope && countryInRegion ? rankingsToGlobe((importRankings.data?.rows ?? []).filter((row) => !filters.countries.length || row.iso3 === iso3 || Boolean(row.iso3 && filters.countries.includes(row.iso3)))) : []
    const originsData = signalOriginRows.rows.map((row, index) => ({
      iso3: row.iso3, name: row.name, displayName: row.name,
      region: meta.data?.countries.find((country) => country.iso3 === row.iso3)?.region ?? 'Various',
      value: row.tonnes / 1000, rank: index + 1, sharePct: row.sharePct,
    }))
    return [...originsData, { iso3, name: displayName, displayName, region: countryRef?.region ?? 'Various', value: signalOriginRows.total / 1000 }]
  }, [originSource, importRankings.data, signalOriginRows, meta.data, iso3, displayName, countryRef, filters.countries, ifaInScope, countryInRegion])
  const globeArcs = originSource === 'signal' ? signalFlowArcs(historicRoutes.data?.flows ?? []) : ifaArcs
  const dischargePoints: GlobePoint[] = trackerPoints(ports.data ?? [], vessel.data?.dischargePorts ?? [])
  const globeQuery = {
    isLoading: importRankings.isLoading || signalOrigins.isLoading || historicRoutes.isLoading || inbound.isLoading || ports.isLoading,
    isError: importRankings.isError || signalOrigins.isError || historicRoutes.isError || inbound.isError || ports.isError,
    error: importRankings.error ?? signalOrigins.error ?? historicRoutes.error ?? inbound.error ?? ports.error,
    refetch: () => { void importRankings.refetch(); void signalOrigins.refetch(); void historicRoutes.refetch(); void inbound.refetch(); void ports.refetch() },
  }

  usePageBriefSnapshot({
    pageTitle: `${displayName} country report`,
    country: iso3,
    metrics: countryInRegion ? [
      ...(latest ? [
        { label: `${latest.year} production`, value: `${fmt(latest.production)} 000 t`, source: 'IFA' },
        { label: `${latest.year} exports`, value: `${fmt(latest.exports)} 000 t`, source: 'IFA' },
        { label: `${latest.year} imports`, value: `${fmt(latest.imports)} 000 t`, source: 'IFA' },
        { label: 'Net trade', value: `${fmt(latest.net)} 000 t`, source: 'IFA' },
      ] : []),
      { label: 'Total tracked vessel flow', value: vessel.data?.totalVolume ?? 'Not supplied', source: vessel.data?.source ?? 'Signal Ocean' },
      { label: 'Current-period vessel flow', value: vessel.data?.currentVolume ?? 'Not supplied', source: vessel.data?.source ?? 'Signal Ocean' },
      { label: 'Urea share', value: vessel.data?.ureaShare ?? 'Not supplied', source: vessel.data?.source ?? 'Signal Ocean' },
      { label: 'Argus country articles', value: argus.data ? fmtInteger(argusArticles.length) : 'Not supplied', detail: argusArticles[0] ? `Issue ${argusArticles[0].issue} · ${argusArticles[0].publicationDate}` : 'No matching published editorial', source: 'Argus Nitrogen' },
    ] : [],
    series: [
      { name: 'Production', labels: visibleBalanceYears.map((item) => item.year), values: visibleBalanceYears.map((item) => item.production), unit: '000 t product', source: 'IFA' },
      { name: 'Exports', labels: visibleBalanceYears.map((item) => item.year), values: visibleBalanceYears.map((item) => item.exports), unit: '000 t product', source: 'IFA' },
      { name: 'Imports', labels: visibleBalanceYears.map((item) => item.year), values: visibleBalanceYears.map((item) => item.imports), unit: '000 t product', source: 'IFA' },
      { name: 'Expected seasonal imports', labels: [...MONTHS], values: expectedSeasonal, unit: '000 t product', source: 'IFA 2016 reference' },
    ],
    tables: [
      { name: originSource === 'ifa' ? 'Import origins · IFA 2016' : 'Import origins · vessel-tracked', columns: ['Origin', 'Volume', 'Share'], source: originSource === 'ifa' ? 'IFA' : signalOrigins.data?.source ?? 'Signal Ocean', rows: originSource === 'ifa' ? (origins.data?.origins ?? []).slice(0, 12).map((origin) => [origin.name, origin.volume, `${origin.sharePct.toFixed(1)}%`]) : signalOriginRows.rows.slice(0, 12).map((origin) => [origin.name, origin.tonnes, `${origin.sharePct.toFixed(1)}%`]) },
      { name: 'Inbound vessels · Current and Future', columns: ['Vessel', 'Class', 'Origin port', 'ETA', 'Quantity t'], source: inbound.data?.source ?? 'Signal Ocean', rows: voyages.slice(0, 12).map((voyage) => [voyage.vesselName ?? null, voyage.vesselClass ?? null, voyage.loadPort?.name ?? null, voyage.dischargeArrivalDate ?? null, voyage.quantityT]) },
      { name: 'Argus country market articles', columns: ['Section', 'Heading', 'Report text', 'Issue', 'Published', 'Page'], source: 'Argus Nitrogen', rows: argusArticles.map((article) => [article.section, article.title, article.body, article.issue, article.publicationDate, article.page]) },
    ],
    notes: [countryInRegion ? 'Country supply/demand years and Signal routes use the shared date scope.' : 'The selected country is outside the selected region, so no KPI interpretation is made.', 'Official IFA origins and vessel-tracked origins are separate views.', 'Argus country editorial is matched only to its own heading and remains licensed for internal use.', 'Current and Future pipeline quantities are not added to customs actuals.'],
  })

  return (
    <>
      <PageIntro title={displayName} description="Country supply and demand balance, seasonal import profile, bilateral origins and vessel-flow intelligence." actions={<><CountrySearch currentIso3={iso3} onSelect={(nextIso) => { setCountries([nextIso]); setParams({ countries: nextIso }); navigate(`/country/${nextIso}?countries=${nextIso}`) }} /><button type="button" className="button-secondary" onClick={() => setPreferencesOpen(true)}><Settings className="h-4 w-4" /> Personalisation</button></>} />
      {!countryInRegion && <div className="mb-4 rounded-md border border-[var(--yellow-soft-text)] bg-[var(--yellow-soft)] px-4 py-3 text-sm text-[var(--yellow-soft-text)]" role="note">This country is outside the selected region. Change the shared region filter to include it.</div>}
      <DataPanel title={`Supply + demand · ${latest?.year ?? 'selected scope'}`} description="000 tonnes of product. Net trade equals exports less imports." query={balance} isEmpty={!latest || !countryInRegion} emptyMessage="No IFA supply/demand observations match the selected scope." className="mt-5">
        {latest && <><div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <KpiTile label="Production" value={fmt(latest.production)} /><KpiTile label="Exports" value={fmt(latest.exports)} tone="blue" /><KpiTile label="Imports" value={fmt(latest.imports)} tone="green" />
          <KpiTile label="Net trade" value={`${latest.net > 0 ? '+' : ''}${fmt(latest.net)}`} tone={latest.net >= 0 ? 'blue' : 'green'} /><KpiTile label="Apparent consumption" value={fmt(latest.consumption)} />
        </div><div className="mt-4 flex flex-wrap gap-2"><span className="trend-pill">{balance.data?.netStatus.replaceAll('_', ' ')}</span><span className="trend-pill">Imports vs 5-yr {fmtPct(balance.data?.vs5yr.importsPct, 1, true)}</span><span className="trend-pill">Exports vs 5-yr {fmtPct(balance.data?.vs5yr.exportsPct, 1, true)}</span></div></>}
      </DataPanel>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <ChartPanel title="Supply and demand history" description="Selected IFA years · 000 t product" query={balance} isEmpty={!visibleBalanceYears.length} height={320}>
          {balance.data && <Line data={{ labels: visibleBalanceYears.map((item) => item.year), datasets: [
            { label: 'Production', data: visibleBalanceYears.map((item) => item.production), borderColor: '#59636e', backgroundColor: '#59636e', pointRadius: 2, tension: 0.25 },
            { label: 'Exports', data: visibleBalanceYears.map((item) => item.exports), borderColor: '#0969da', backgroundColor: '#0969da', pointRadius: 2, tension: 0.25 },
            { label: 'Imports', data: visibleBalanceYears.map((item) => item.imports), borderColor: '#1a7f37', backgroundColor: '#1a7f37', pointRadius: 2, tension: 0.25 },
            { label: 'Consumption', data: visibleBalanceYears.map((item) => item.consumption), borderColor: '#8250df', backgroundColor: '#8250df', pointRadius: 2, tension: 0.25 },
          ] }} options={historyOptions} />}
        </ChartPanel>
        <ChartPanel title="Expected seasonal imports" description={`2016 modelled monthly distribution${seasonal.data?.isDefaultProfile ? ' · default profile' : ''} · 000 t`} query={seasonal} height={320}>
          {seasonal.data && <Bar data={{ labels: [...MONTHS], datasets: [{ label: 'Expected imports', data: expectedSeasonal, backgroundColor: '#1a7f37', borderRadius: 3, maxBarThickness: 26 }] }} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, ticks: { font: chartFont } } } }} />}
        </ChartPanel>
      </div>
      <DataPanel title="Import origins and trade-flow globe" description={originSource === 'signal' ? `${signalDescription(historicRoutes.data?.source, historicRoutes.data?.asOf)} · Historic routes cover the last 90 days; Current and Future voyage layers remain separate.` : 'IFA 2016 origin arcs with Signal Current/Future voyage overlays. Select the vessel-tracked origin tab for Historic Signal routes.'} query={globeQuery} className="mt-5">
        <TradeGlobe data={globeData} mode="import" selection={{ iso3 }} arcs={globeArcs} points={dischargePoints} voyageFlows={voyages} vesselPositions={voyages.filter((voyage) => voyage.horizon === 'Current')} showHorizonControls units={originSource === 'signal' ? '000 t vessel-tracked product' : origins.data?.units ?? '000 t N'} period={originSource === 'signal' ? 'Last 90 days · vessel-tracked' : 'IFA 2016 + Signal voyages'} onCountrySelect={(nextIso) => { if (nextIso !== iso3) { setCountries([nextIso]); navigate(`/country/${nextIso}?countries=${nextIso}`) } }} />
        <p className="mt-3 text-xs leading-5 text-[var(--text2)]">Vessel diamonds are interpolated positions, not live AIS observations. Future voyages are expected arrivals and never count as actual imports.</p>
      </DataPanel>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        <DataPanel title={originSource === 'ifa' ? 'Import origins · IFA 2016' : 'Import origins · last 12 months'} description={originSource === 'ifa' ? 'Bilateral volumes are originally reported in nitrogen equivalent. Product tonnes are calculated as N ÷ 0.46.' : `${signalDescription(signalOrigins.data?.source, signalOrigins.data?.asOf)} · vessel-tracked urea in product tonnes.`} query={originQuery} isEmpty={originSource === 'ifa' ? originsNotCovered || !origins.data?.origins.length : !signalOriginRows.rows.length} emptyMessage={originSource === 'ifa' ? 'No bilateral import-origin data is supplied for this country.' : 'No last-12-month vessel-tracked origin observations are supplied for this country.'} actions={<div className="flex flex-wrap gap-1"><FilterChip active={originSource === 'ifa'} onClick={() => setParam('originSource', null)}>IFA 2016</FilterChip><FilterChip active={originSource === 'signal'} onClick={() => setParam('originSource', 'signal')}>Last 12 months (vessel-tracked)</FilterChip>{originSource === 'ifa' && <><FilterChip active={originUnits === 'n'} onClick={() => setOriginUnits('n')}>000 t N</FilterChip><FilterChip active={originUnits === 'product'} onClick={() => setOriginUnits('product')}>Product tonnes</FilterChip></>}</div>}>
          {originSource === 'ifa' && origins.data && <div className="overflow-x-auto"><table className="data-table min-w-[420px]"><thead><tr><th>Origin</th><th className="text-right">{origins.data.units}</th><th className="text-right">Share</th></tr></thead><tbody>{origins.data.origins.map((origin) => <tr key={origin.name}><td>{origin.name}<div className="mt-1.5 h-1 w-32 overflow-hidden rounded-full bg-[var(--surface2)]"><div className="h-full bg-[var(--green)]" style={{ width: `${origin.sharePct}%` }} /></div></td><td className="numeric text-right">{fmt(origin.volume)}</td><td className="numeric text-right">{fmtPct(origin.sharePct)}</td></tr>)}</tbody><tfoot><tr><td>Total</td><td className="numeric text-right">{fmt(origins.data.total)}</td><td className="numeric text-right">100.0%</td></tr></tfoot></table></div>}
          {originSource === 'signal' && <div className="overflow-x-auto"><table className="data-table min-w-[520px]"><thead><tr><th>Origin</th><th className="text-right">Volume · t</th><th className="text-right">Share</th><th className="text-right">Estimated</th></tr></thead><tbody>{signalOriginRows.rows.map((origin) => <tr key={origin.iso3}><td>{origin.name}<div className="mt-1 text-[10px] text-[var(--text2)]">{origin.iso3}</div><div className="mt-1.5 h-1 w-32 overflow-hidden rounded-full bg-[var(--surface2)]"><div className="h-full bg-[#1b7c83]" style={{ width: `${origin.sharePct}%` }} /></div></td><td className="numeric text-right">{fmtInteger(origin.tonnes)}</td><td className="numeric text-right">{fmtPct(origin.sharePct)}</td><td className="numeric text-right">{fmtPct(origin.estimatedShare * 100)}</td></tr>)}</tbody><tfoot><tr><td>Total</td><td className="numeric text-right">{fmtInteger(signalOriginRows.total)}</td><td className="numeric text-right">100.0%</td><td /></tr></tfoot></table><p className="mt-3 text-xs leading-5 text-[var(--text2)]">Voyage counts are not supplied in this mock response and are therefore not inferred.</p></div>}
        </DataPanel>
        <DataPanel title="AQ Vessel Flow Intelligence" description={vessel.data ? `${signalDescription(vessel.data.source, vessel.data.asOf)} · all fertiliser categories` : 'Vessel-flow coverage is supplied for selected countries only.'} query={vesselQuery} isEmpty={vesselNotCovered} emptyMessage="No vessel-flow intelligence is supplied for this country.">
          {vessel.data && <div><div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4"><KpiTile label="Total tracked" value={vessel.data.totalVolume} /><KpiTile label="Current period" value={vessel.data.currentVolume} /><KpiTile label="Urea share" value={vessel.data.ureaShare} tone="green" /><KpiTile label="Main vessel class" value={vessel.data.vesselClass} /></div><div className="grid gap-x-6 gap-y-5 sm:grid-cols-2"><div><h3 className="mb-3 text-xs font-semibold">Origin countries</h3><ShareBars items={vessel.data.origins} /></div><div><h3 className="mb-3 text-xs font-semibold">Cargo mix</h3><ShareBars items={vessel.data.cargo} colour="#8250df" /></div><div><h3 className="mb-3 text-xs font-semibold">Vessel classes</h3><ShareBars items={vessel.data.vessels} colour="#1b7c83" /></div><div><h3 className="mb-3 text-xs font-semibold">Discharge ports</h3><ShareBars items={vessel.data.dischargePorts} colour="#1a7f37" /></div><div><h3 className="mb-3 text-xs font-semibold">Load ports · top 4</h3><ShareBars items={vessel.data.loadPorts.slice(0, 4)} colour="#9a6700" /></div></div></div>}
        </DataPanel>
      </div>
      <DataPanel title={`Argus Nitrogen · ${displayName} market coverage`} description="Country-attributed editorial from successfully processed Argus reports. Only text beneath the matching country heading is included; unrelated continuation text is not assigned. Licensed data, internal use only." query={argus} isEmpty={!argusArticles.length || !countryInRegion} emptyMessage="No published Argus editorial matches this country and shared date scope." className="mt-5">
        <div className="grid gap-4 xl:grid-cols-2">{argusArticles.map((article) => <article key={`${article.documentId}:${article.key}`} className="rounded-md border border-[var(--border)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text2)]">{article.section || 'Market news'} · page {article.page}</p><span className="numeric text-[10px] text-[var(--text2)]">Issue {article.issue} · {article.publicationDate}</span></div><h3 className="mt-2 text-sm font-semibold">{article.title}</h3><p className="mt-2 text-xs leading-6 text-[var(--text2)]">{article.body}</p></article>)}</div>
      </DataPanel>
      <DataPanel title="Inbound vessels · Current and Future" description={`${signalDescription(inbound.data?.source, inbound.data?.asOf)} · lineup status is shown where matched by IMO.`} query={inbound} isEmpty={!voyages.length} emptyMessage="No inbound voyage mock is supplied. Current vessels, Future arrivals and lineup matches will appear here when the AQ API returns them." className="mt-5">
        <div className="overflow-x-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[980px]"><thead><tr><th>Vessel</th><th>Class</th><th>Origin port</th><th>ETA</th><th className="text-right">Quantity · t</th><th>Charterer</th><th>Status</th></tr></thead><tbody>{voyages.map((voyage) => <tr key={voyage.voyageId}><td className="font-medium">{voyage.vesselName ?? '—'}<div className="mt-1 text-[10px] text-[var(--text2)]">{voyage.imo ? `IMO ${voyage.imo}` : voyage.voyageId}</div></td><td>{voyage.vesselClass ?? '—'}</td><td>{voyage.loadPort?.name ?? '—'}</td><td>{voyageDate(voyage.dischargeArrivalDate)}</td><td className="numeric text-right">{fmtInteger(voyage.quantityT)}{voyage.quantityEstimated && <span className="ml-1 rounded bg-[var(--surface2)] px-1 py-0.5 text-[9px]">est.</span>}</td><td>{voyage.charterer ?? '—'}</td><td><span className="trend-pill">{voyage.status ?? voyage.horizon}</span></td></tr>)}</tbody></table></div>
      </DataPanel>
    </>
  )
}
