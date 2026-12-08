import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChartOptions } from 'chart.js'
import { useMeta, useExportDestinations, useImportOrigins, useRankings, useSignalFlows, useVesselClasses } from '@/analytics-workspace/api/hooks'
import { ChartPanel } from '@/analytics-workspace/components/ChartPanel'
import { CountryDrawer } from '@/analytics-workspace/components/CountryDrawer'
import { DataPanel, PageIntro } from '@/analytics-workspace/components/DataPanel'
import { Bubble, chartFont, chartGrid } from '@/analytics-workspace/components/charts'
import { TradeGlobe } from '@/analytics-workspace/components/globe/TradeGlobe'
import { rankingsToGlobe, destinationArcs, originArcs, signalFlowArcs } from '@/analytics-workspace/lib/globe'
import { fmt, fmtPct } from '@/analytics-workspace/lib/format'
import { useUrlState } from '@/analytics-workspace/lib/url'
import { useUiStore } from '@/analytics-workspace/store'
import { useActiveSections } from '@/analytics-workspace/cms-headings'
import { useAnalyticsFilters, usePageBriefSnapshot } from '@/analytics-workspace/lib/filters'

export default function RankingsPage({ flow }: { flow: 'exp' | 'imp' }) {
  const panels = useActiveSections().panels ?? {}
  const isExport = flow === 'exp'
  const { searchParams, setParam, setParams } = useUrlState()
  const { filters, setRange, setRegion, setCountries } = useAnalyticsFilters()
  const range = filters.range
  const rankingsInScope = range === 'all' || /^201[0-6]$/.test(range) || ['last12', '2024', '2025', '2026'].includes(range)
  const year = ['last12', '2024', '2025', '2026'].includes(range) ? range : /^201[0-6]$/.test(range) ? range : '2016'
  const isSignal = ['last12', '2024', '2025', '2026'].includes(range)
  const vesselClass = searchParams.get('vesselClass') ?? undefined
  const classes = useVesselClasses()
  const region = filters.region
  const selectedIso = searchParams.get('country') ?? filters.countries[0]
  const meta = useMeta()
  const allRows = useRankings(flow, year, region, isSignal ? vesselClass : undefined)
  const tableRows = allRows
  const originUnits = useUiStore((state) => state.preferences.originUnits)
  const origins = useImportOrigins(!isExport && !isSignal ? selectedIso : undefined, '2016', originUnits, !isExport && !isSignal && Boolean(selectedIso))
  const destinations = useExportDestinations(isExport && !isSignal ? selectedIso : undefined, '2016', isExport && !isSignal && Boolean(selectedIso))
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const period = year === 'last12' ? { from: new Date(new Date(`${today}T00:00:00Z`).getTime() - 365 * 86400000).toISOString().slice(0, 10), to: today } : { from: `${year}-01-01`, to: `${year}-12-31` }
  const signalRoutes = useSignalFlows({ flow, country: selectedIso, ...period, vesselClass, horizon: 'Historic', level: 'country' }, isSignal && Boolean(selectedIso))
  const selectedRowRef = useRef<HTMLTableRowElement>(null)
  const selectedRow = allRows.data?.rows.find((row) => row.iso3 === selectedIso)
  const selectedName = selectedRow?.displayName ?? selectedIso ?? ''
  const rows = rankingsInScope ? (tableRows.data?.rows ?? []).filter((row) => !filters.countries.length || Boolean(row.iso3 && filters.countries.includes(row.iso3))) : []
  const bubbleRows = rows.filter((row) => row.avg3y !== null && (row.value > 0 || row.avg3y > 0)).slice(0, 35)

  useEffect(() => { if (selectedIso && selectedRowRef.current) selectedRowRef.current.scrollIntoView({ block: 'nearest' }) }, [selectedIso, tableRows.data])
  const arcs = useMemo(() => {
    if (!selectedIso || !meta.data) return []
    if (isSignal) return signalFlowArcs(signalRoutes.data?.flows.slice(0, 10) ?? [])
    if (isExport) return destinationArcs(destinations.data ?? [], selectedIso, meta.data.countries)
    return originArcs(origins.data?.origins ?? [], selectedIso, meta.data.countries)
  }, [selectedIso, meta.data, isSignal, signalRoutes.data, isExport, destinations.data, origins.data])
  const selectCountry = (iso3: string) => setParams({ country: iso3, countries: iso3 })
  const clearSelection = () => { setParams({ country: null, enquiry: null }); setCountries([]); setRegion(undefined) }
  const bubbleOptions: ChartOptions<'bubble'> = {
    responsive: true, maintainAspectRatio: false,
    onClick: (_event, elements) => { const index = elements[0]?.index; const row = index !== undefined ? bubbleRows[index] : undefined; if (row?.iso3) selectCountry(row.iso3) },
    plugins: { legend: { display: false }, tooltip: { callbacks: {
      title: (items) => bubbleRows[items[0]?.dataIndex ?? 0]?.displayName ?? '',
      label: (context) => [`Current ${fmt(context.parsed.y)} 000 t`, `3-yr avg ${fmt(context.parsed.x)} 000 t`],
    } } },
    scales: {
      x: { title: { display: true, text: 'Previous 3-year average · 000 t', font: chartFont }, grid: chartGrid, ticks: { font: chartFont } },
      y: { title: { display: true, text: `${year} volume · 000 t`, font: chartFont }, grid: chartGrid, ticks: { font: chartFont } },
    },
  }

  usePageBriefSnapshot({
    pageTitle: isExport ? 'Exporters' : 'Importers',
    country: selectedIso,
    metrics: [
      { label: 'Visible ranking rows', value: String(rows.length), source: isSignal ? 'Signal Ocean' : 'IFA' },
      { label: 'Visible volume', value: `${fmt(rows.reduce((total, row) => total + row.value, 0))} 000 t`, source: isSignal ? 'Signal Ocean' : 'IFA' },
      { label: 'Leading visible country', value: rows[0]?.displayName ?? 'Not supplied', detail: rows[0] ? `${fmt(rows[0].value)} 000 t` : undefined },
    ],
    series: [{ name: `${year} volume vs previous three-year average`, labels: bubbleRows.map((row) => row.displayName), values: bubbleRows.map((row) => row.value), unit: '000 t product', source: isSignal ? 'Signal Ocean' : 'IFA' }],
    tables: [{ name: `${isExport ? 'Exporter' : 'Importer'} rankings`, columns: ['Rank', 'Country', 'Region', 'Volume 000 t', 'Three-year average', 'Delta %'], source: isSignal ? 'Signal Ocean' : 'IFA', rows: rows.slice(0, 15).map((row) => [row.rank, row.displayName, row.region, row.value, row.avg3y, row.deltaVsAvg]) }],
    notes: [rankingsInScope ? 'Ranking rows reflect the selected region and countries.' : 'This ranking endpoint has no compatible aggregate for the selected custom or short rolling period, so no ranking rows are shown.', 'Signal rankings and IFA official statistics are not blended.'],
  })

  return (
    <>
      <PageIntro title={isExport ? 'Exporters' : 'Importers'} description={`${isExport ? 'Export supply' : 'Import demand'} rankings, three-year comparisons and country trade flows. Select a country from the globe, bubble or table to synchronise the view.`}
        actions={<><label className="text-xs font-medium text-[var(--text2)]">Ranking period<select className="form-control ml-2 inline-flex w-40" value={rankingsInScope ? year : 'unsupported'} onChange={(event) => { if (event.target.value !== 'unsupported') { setRange(event.target.value); setParams({ country: null }) } }}><option value="all">Default IFA 2016</option>{!rankingsInScope && <option value="unsupported" disabled>Custom range · no aggregate</option>}<optgroup label="IFA official statistics">{Array.from({ length: 7 }, (_, index) => 2010 + index).map((item) => <option key={item}>{item}</option>)}</optgroup><optgroup label="Signal Ocean · vessel-tracked"><option value="last12">Last 12 months</option><option value="2024">2024</option><option value="2025">2025</option><option value="2026">2026 YTD</option></optgroup></select></label>{isSignal && <label className="text-xs font-medium text-[var(--text2)]">Vessel class<select className="form-control ml-2 inline-flex w-36" value={vesselClass ?? ''} onChange={(event) => setParams({ vesselClass: event.target.value || null, country: null })}><option value="">All dry classes</option>{classes.data?.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>}</>} />
      <DataPanel title={`${panels.globe || (isExport ? 'Export globe' : 'Import globe')} · ${year === 'last12' ? 'Last 12 months' : year}`} description={`${isSignal ? 'SIG · vessel-tracked urea. Select a country for its top 10 routes.' : 'IFA · official 2010–2016 statistics and supplied bilateral origins.'}${region ? ` ${region} selected.` : ''}`} query={allRows} isEmpty={!rows.length} emptyMessage={rankingsInScope ? 'No ranking observations match the selected filters.' : 'No pre-aggregated ranking is available for this custom or short rolling period. Choose Last 12 months, a supported year, or reset the date filter.'} className="mb-5" contentClassName="relative">
        <TradeGlobe data={rankingsToGlobe(rows)} mode={isExport ? 'export' : 'import'} selection={{ iso3: selectedIso, region }} arcs={arcs} units={isSignal ? '000 t vessel-tracked product' : isExport || originUnits === 'product' ? '000 t product' : '000 t N (arc volumes)'} period={isSignal ? 'Signal Ocean' : 'IFA'} onCountrySelect={(iso3) => selectCountry(iso3)} onClearSelection={clearSelection} />
      </DataPanel>
      <ChartPanel title={`${year} ${panels.bubble || 'volume vs previous 3-year average'}`} description="Bubble size follows current volume. Click a labelled point through its tooltip or select it in the table." query={tableRows} isEmpty={!bubbleRows.length} height={350} className="mb-5">
        <Bubble data={{ datasets: [{ data: bubbleRows.map((row) => ({ x: row.avg3y!, y: row.value, r: Math.max(4, Math.min(19, Math.sqrt(row.value) / 2.8)) })), backgroundColor: bubbleRows.map((row) => row.iso3 === selectedIso ? '#f0b429' : isExport ? 'rgba(9,105,218,0.62)' : 'rgba(26,127,55,0.62)'), borderColor: bubbleRows.map((row) => row.iso3 === selectedIso ? '#9a6700' : isExport ? '#0969da' : '#1a7f37'), borderWidth: 1 }] }} options={bubbleOptions} />
      </ChartPanel>
      <DataPanel title={panels.table || (isExport ? 'Exporter rankings' : 'Importer rankings')} description={`${isSignal ? `SIG · ${tableRows.data?.source === 'mock' ? 'mock contract' : 'Signal Ocean'} · as of ${tableRows.data?.asOf ? new Date(tableRows.data.asOf).toLocaleString('en-GB') : '—'}` : 'IFA · official statistics'} · ${rows.length} rows · values in 000 t product`} query={tableRows} isEmpty={!rows.length} emptyMessage={isSignal ? 'No global Signal ranking observations are included in the supplied mock pack. Connect the AQ API to populate this period.' : (panels.empty || 'No ranking rows match these filters.')}>
        <div className="max-h-[500px] overflow-auto rounded-md border border-[var(--border)]">
          <table className={`data-table ${isSignal ? 'min-w-[1080px]' : 'min-w-[760px]'}`}><thead><tr><th className="text-right">Rank</th><th>Country</th><th>Region</th><th className="text-right">{year === 'last12' ? 'Last 12m' : year}</th><th className="text-right">3-yr avg</th><th className="text-right">Δ avg</th>{isSignal && <><th className="text-right">Voyages</th><th className="text-right">Avg cargo · t</th><th>Main class</th></>}<th className="text-right">Global share</th></tr></thead><tbody>
            {rows.map((row) => <tr key={row.name} ref={row.iso3 === selectedIso ? selectedRowRef : undefined} className={row.iso3 === selectedIso ? 'row-selected' : ''} onClick={() => row.iso3 && selectCountry(row.iso3)}>
              <td className="numeric text-right text-[var(--text2)]">{row.rank}</td><td>{row.iso3 ? <button type="button" className="font-medium text-[var(--accent)] hover:underline" onClick={(event) => { event.stopPropagation(); selectCountry(row.iso3!) }}>{row.displayName}</button> : row.displayName}<span className="ml-2 text-[10px] text-[var(--text2)]">{row.iso3 ?? 'AGGREGATE'}</span></td><td className="text-[var(--text2)]">{row.region}</td><td className="numeric text-right font-medium">{fmt(row.value)}</td><td className="numeric text-right">{row.avg3y === null ? '—' : fmt(row.avg3y)}</td><td className={`numeric text-right ${(row.deltaVsAvg ?? 0) > 0 ? 'text-[var(--green)]' : (row.deltaVsAvg ?? 0) < 0 ? 'text-[var(--red)]' : ''}`}>{row.deltaVsAvg === null ? '—' : fmtPct(row.deltaVsAvg, 1, true)}</td>{isSignal && <><td className="numeric text-right">{row.voyages ?? '—'}</td><td className="numeric text-right">{row.avgCargoT == null ? '—' : fmt(row.avgCargoT, 0)}</td><td>{row.topVesselClass ?? '—'}</td></>}<td className="numeric text-right">{fmtPct(row.sharePct)}</td></tr>)}
          </tbody></table>
        </div>
      </DataPanel>
      {selectedIso && <CountryDrawer iso3={selectedIso} displayName={selectedName} onClose={() => setParam('country', null)} />}
    </>
  )
}
