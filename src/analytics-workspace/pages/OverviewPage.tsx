import { useMemo } from 'react'
import { useNavigate } from '@/analytics-workspace/router'
import type { ChartOptions } from 'chart.js'
import { useArgusIntelligence, useRankings, useRegionTrade, useSignalVoyages, useWorldSummary } from '@/analytics-workspace/api/hooks'
import { ChartPanel } from '@/analytics-workspace/components/ChartPanel'
import { DataPanel, KpiTile, PageIntro, PanelSkeleton } from '@/analytics-workspace/components/DataPanel'
import { Bar, chartFont, chartGrid, Line } from '@/analytics-workspace/components/charts'
import { TradeGlobe } from '@/analytics-workspace/components/globe/TradeGlobe'
import type { GlobeCountryDatum } from '@/analytics-workspace/components/globe/types'
import { CHART_COLORS } from '@/analytics-workspace/lib/colors'
import { fmt, fmtCompact, fmtPct, pctChange } from '@/analytics-workspace/lib/format'
import { useActiveSections } from '@/analytics-workspace/cms-headings'
import { dateInRange, useAnalyticsFilters, usePageBriefSnapshot, yearInRange } from '@/analytics-workspace/lib/filters'

const lineOptions: ChartOptions<'line'> = {
  responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
  plugins: { legend: { position: 'bottom', labels: { font: chartFont, boxWidth: 10, usePointStyle: true } } },
  scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, ticks: { font: chartFont, callback: (value) => fmtCompact(Number(value)) } } },
}

export default function OverviewPage() {
  const panels = useActiveSections().panels ?? {}
  const { filters } = useAnalyticsFilters()
  const officialYear = /^201[0-6]$/.test(filters.range) ? filters.range : '2016'
  const officialInScope = yearInRange(officialYear, filters)
  const summary = useWorldSummary(officialYear)
  const exporters = useRankings('exp', officialYear, filters.region)
  const importers = useRankings('imp', officialYear, filters.region)
  const regions = useRegionTrade('exp')
  const argus = useArgusIntelligence({ kind: 'article' })
  const argusArticles = (argus.data?.articles ?? []).filter((article) => dateInRange(article.publicationDate, filters))
  const argusSummary = argusArticles.find((article) => article.section === 'EXECUTIVE SUMMARY')
  const argusHighlights = argusArticles.filter((article) => article.section === 'MARKET HIGHLIGHTS')
  const argusOutlook = argusArticles.find((article) => article.section === '30-60 DAY OUTLOOK')
  const argusIssue = argus.data?.documents.find((document) => document.id === (argusSummary ?? argusArticles[0])?.documentId)
  const currentVoyages = useSignalVoyages({ horizon: 'Current', from: filters.from, to: filters.to, limit: 500 })
  const recentVoyages = useSignalVoyages({ horizon: 'Historic', from: filters.from, to: filters.to, limit: 1000 })
  const signalImp2024 = useRankings('imp', '2024', filters.region)
  const signalImp2025 = useRankings('imp', '2025', filters.region)
  const signalImp2026 = useRankings('imp', '2026', filters.region)
  const signalExp2024 = useRankings('exp', '2024', filters.region)
  const signalExp2025 = useRankings('exp', '2025', filters.region)
  const signalExp2026 = useRankings('exp', '2026', filters.region)
  const navigate = useNavigate()
  const inCountryScope = (iso3: string | null) => !filters.countries.length || Boolean(iso3 && filters.countries.includes(iso3))
  const exportRows = useMemo(() => (exporters.data?.rows ?? []).filter((row) => !filters.countries.length || Boolean(row.iso3 && filters.countries.includes(row.iso3))), [exporters.data, filters.countries])
  const importRows = useMemo(() => (importers.data?.rows ?? []).filter((row) => !filters.countries.length || Boolean(row.iso3 && filters.countries.includes(row.iso3))), [importers.data, filters.countries])
  const globeQuery = {
    isLoading: exporters.isLoading || importers.isLoading,
    isError: exporters.isError || importers.isError,
    error: exporters.error ?? importers.error,
    refetch: () => { if (exporters.isError) exporters.refetch(); if (importers.isError) importers.refetch() },
  }
  const netData = useMemo<GlobeCountryDatum[]>(() => {
    const map = new Map<string, GlobeCountryDatum>()
    exportRows.forEach((row) => { if (row.iso3) map.set(row.iso3, { iso3: row.iso3, name: row.name, displayName: row.displayName, region: row.region, value: row.value }) })
    importRows.forEach((row) => {
      if (!row.iso3) return
      const current = map.get(row.iso3)
      if (current) map.set(row.iso3, { ...current, value: current.value - row.value })
      else map.set(row.iso3, { iso3: row.iso3, name: row.name, displayName: row.displayName, region: row.region, value: -row.value })
    })
    return [...map.values()]
  }, [exportRows, importRows])
  const data = summary.data
  const visibleWorldSeries = (data?.series ?? []).filter((item) => yearInRange(item.year, filters))
  const signalTotal = (response: typeof signalImp2024.data) => (response?.rows ?? []).filter((row) => inCountryScope(row.iso3)).reduce((total, row) => total + row.value, 0)
  const signalImportRows = [signalImp2024.data, signalImp2025.data, signalImp2026.data]
  const signalExportRows = [signalExp2024.data, signalExp2025.data, signalExp2026.data]
  const signalYears = ['2024', '2025', '2026'].filter((year) => yearInRange(year, filters))
  const trendLabels = [...visibleWorldSeries.map((item) => item.year), ...signalYears]
  const recentTonnes = recentVoyages.data?.voyages.reduce((total, voyage) => total + (voyage.quantityT ?? 0), 0) ?? 0
  const mockSignal = currentVoyages.data?.source === 'mock'
  const exportChange = data ? pctChange(data.exports, data.exportsPrevYear) : null
  const importChange = data ? pctChange(data.imports, data.importsPrevYear) : null
  const visibleRegions = (regions.data ?? []).filter((region) => !filters.region || region.region === filters.region).map((region) => ({ ...region, values: Object.fromEntries(Object.entries(region.values).filter(([year]) => yearInRange(year, filters))) }))
  const topChart = (flow: 'exp' | 'imp') => {
    const query = flow === 'exp' ? exporters : importers
    const rows = (flow === 'exp' ? exportRows : importRows).slice(0, 10).reverse()
    return <ChartPanel title={flow === 'exp' ? 'Top 10 exporters' : 'Top 10 importers'} description={`${officialYear} volume · 000 t product`} query={query} isEmpty={!officialInScope || !rows.length} emptyMessage="No official ranking observations match the selected scope." height={360}>
      <Bar data={{ labels: rows.map((row) => row.displayName), datasets: [{ data: rows.map((row) => row.value), backgroundColor: flow === 'exp' ? '#0969da' : '#1a7f37', borderRadius: 3, maxBarThickness: 20 }] }} options={{ responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (context) => `${fmt(context.parsed.x)} 000 t` } } }, scales: { x: { grid: chartGrid, ticks: { font: chartFont, callback: (value) => fmtCompact(Number(value)) } }, y: { grid: { display: false }, ticks: { font: chartFont } } } }} />
    </ChartPanel>
  }

  usePageBriefSnapshot({
    pageTitle: 'Global urea overview',
    metrics: [
      ...(officialInScope && data ? [
        { label: `${officialYear} production`, value: `${fmt(data.production)} 000 t`, source: 'IFA' },
        { label: `${officialYear} world exports`, value: `${fmt(data.exports)} 000 t`, detail: `${fmtPct(exportChange, 1, true)} vs previous year`, source: 'IFA' },
        { label: `${officialYear} world imports`, value: `${fmt(data.imports)} 000 t`, detail: `${fmtPct(importChange, 1, true)} vs previous year`, source: 'IFA' },
        { label: 'Seaborne share', value: fmtPct(data.exports / data.seaborneBenchmark * 100), source: 'API benchmark' },
      ] : []),
      { label: 'Seaborne urea in selected period', value: mockSignal ? 'Not supplied' : `${fmt(recentTonnes, 0)} t`, source: currentVoyages.data?.source ?? 'Signal Ocean' },
      { label: 'Vessels in transit now', value: mockSignal ? 'Not supplied' : fmt(currentVoyages.data?.voyages.length ?? 0, 0), source: currentVoyages.data?.source ?? 'Signal Ocean' },
      ...(argusIssue ? [{ label: 'Latest visible Argus report', value: `Issue ${argusIssue.issue ?? '—'}`, detail: `${argusArticles.length} editorial items · ${argusIssue.publicationDate ?? 'date unavailable'}`, source: 'Argus Nitrogen' }] : []),
    ],
    series: [
      { name: 'World exports', labels: visibleWorldSeries.map((item) => item.year), values: visibleWorldSeries.map((item) => item.exports), unit: '000 t product', source: 'IFA' },
      { name: 'World imports', labels: visibleWorldSeries.map((item) => item.year), values: visibleWorldSeries.map((item) => item.imports), unit: '000 t product', source: 'IFA' },
      { name: 'Vessel-tracked exports', labels: signalYears, values: signalExportRows.filter((_, index) => yearInRange(['2024', '2025', '2026'][index], filters)).map(signalTotal), unit: '000 t product', source: 'Signal Ocean' },
    ],
    tables: [
      { name: 'Top visible exporters', columns: ['Country', 'Region', '000 t product'], source: 'IFA', rows: exportRows.slice(0, 10).map((row) => [row.displayName, row.region, row.value]) },
      { name: 'Argus editorial intelligence', columns: ['Section', 'Heading', 'Report text', 'Issue', 'Publication date', 'Page'], source: 'Argus Nitrogen', rows: argusArticles.map((article) => [article.section, article.title, article.body, article.issue, article.publicationDate, article.page]) },
    ],
    notes: ['IFA official statistics and Signal vessel-tracked estimates remain separate.', 'Argus editorial, price and freight intelligence remains separately labelled and licensed for internal use.', 'Missing mock voyages are unavailable, not zero.', `Visible map countries: ${netData.length}.`],
  })

  return (
    <>
      <PageIntro title="Global urea overview" description="World production, trade and regional supply position. Shared filters apply to compatible official and vessel-tracked views; volumes are in 000 tonnes of product unless stated otherwise." />
      <DataPanel title={`${panels.position || 'World position'} · ${officialYear}`} query={summary} isEmpty={!officialInScope} emptyMessage="The selected date range does not include the displayed IFA reference year. Vessel-tracked panels remain independently scoped." className="mb-5">
        {data && <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <KpiTile label="Production" value={fmt(data.production)} note="000 t product" />
          <KpiTile label={panels.exports || 'World exports'} value={fmt(data.exports)} note={`${fmtPct(exportChange, 1, true)} vs previous year`} tone="blue" />
          <KpiTile label={panels.imports || 'World imports'} value={fmt(data.imports)} note={`${fmtPct(importChange, 1, true)} vs previous year`} tone="green" />
          <KpiTile label={panels.seaborne || 'Seaborne share'} value={fmtPct(data.exports / data.seaborneBenchmark * 100)} note={`API benchmark ${fmt(data.seaborneBenchmark, 0)}`} />
          <KpiTile label={panels.tracked || 'Countries tracked'} value={fmt(data.countriesTracked, 0)} note="Including reported aggregates" />
          <KpiTile label={panels.balance || 'Trade balance'} value={fmt(data.exports - data.imports)} note="Exports less imports · 000 t" />
        </div>}
      </DataPanel>
      <DataPanel title={panels.now || 'Seaborne urea now · vessel-tracked'} description={currentVoyages.data ? `${mockSignal ? 'Mock contract preview' : 'Signal Ocean'} · as of ${new Date(currentVoyages.data.asOf).toLocaleString('en-GB')}` : 'Current voyages and completed discharge quantities remain separate from IFA official statistics.'} query={currentVoyages} className="mb-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><KpiTile label="Seaborne urea · selected period" value={mockSignal ? '—' : `${fmt(recentTonnes, 0)} t`} note={mockSignal ? 'No voyage mock is supplied for this view' : 'Historic voyages by last discharge date'} tone="blue" /><KpiTile label="Vessels in transit now" value={mockSignal ? '—' : fmt(currentVoyages.data?.voyages.length ?? 0, 0)} note={mockSignal ? 'No current-voyage mock is supplied' : 'Current horizon only · predicted voyages excluded'} tone="green" /></div>
      </DataPanel>
      <DataPanel title="Argus Nitrogen · market intelligence" description={argusIssue ? `Issue ${argusIssue.issue} · published ${argusIssue.publicationDate} · executive summary, highlights and 30–60 day outlook. Licensed data, internal use only.` : 'Published Argus editorial appears here when the report date matches the shared date scope.'} query={argus} isEmpty={!argusArticles.length} emptyMessage="No published Argus editorial matches the selected date range." className="mb-5">
        <div className="grid gap-5 xl:grid-cols-2">
          {argusSummary && <article><p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text2)]">Executive summary · page {argusSummary.page}</p><h3 className="mt-1 text-base font-semibold">{argusSummary.title}</h3><p className="mt-2 text-sm leading-6 text-[var(--text2)]">{argusSummary.body}</p></article>}
          {argusOutlook && <article><p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text2)]">30–60 day outlook · page {argusOutlook.page}</p><h3 className="mt-1 text-base font-semibold">{argusOutlook.title}</h3><p className="mt-2 text-sm leading-6 text-[var(--text2)]">{argusOutlook.body}</p></article>}
        </div>
        {argusHighlights.length > 0 && <div className="mt-5 grid gap-4 border-t border-[var(--border)] pt-4 lg:grid-cols-3">{argusHighlights.map((article) => <article key={article.key}><p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text2)]">Market highlight</p><h3 className="mt-1 text-sm font-semibold">{article.title}</h3><p className="mt-2 text-xs leading-5 text-[var(--text2)]">{article.body}</p></article>)}</div>}
      </DataPanel>
      <DataPanel title={panels.globe || 'World net trade globe'} description={`${officialYear} IFA net-trade extrusion with a separate Signal Current voyage overlay. Estimated positions are interpolated, not live AIS fixes.`} query={globeQuery} isEmpty={!officialInScope || !netData.length} emptyMessage="No map observations match the selected date, region and countries." className="mb-5" contentClassName="relative">
        <TradeGlobe data={netData} mode="net" height={470} selection={{ iso3: filters.countries[0], region: filters.region }} onCountrySelect={(iso3) => navigate(`/country/${iso3}`)} voyageFlows={currentVoyages.data?.voyages ?? []} vesselPositions={currentVoyages.data?.voyages ?? []} period={`${officialYear} IFA + Current SIG`} showHorizonControls />
      </DataPanel>
      <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <ChartPanel title="World exports and imports" description="IFA solid; Signal vessel-tracked dashed and methodologically separate · 000 t product" query={summary} isEmpty={!trendLabels.length} height={300}>
          {data && <Line data={{ labels: trendLabels, datasets: [
            { label: 'Exports · IFA', data: [...visibleWorldSeries.map((item) => item.exports), ...signalYears.map(() => null)], borderColor: '#0969da', backgroundColor: '#0969da', tension: 0.28, pointRadius: 3, spanGaps: false },
            { label: 'Imports · IFA', data: [...visibleWorldSeries.map((item) => item.imports), ...signalYears.map(() => null)], borderColor: '#1a7f37', backgroundColor: '#1a7f37', tension: 0.28, pointRadius: 3, spanGaps: false },
            { label: 'Exports · vessel-tracked', data: [...visibleWorldSeries.map(() => null), ...signalExportRows.filter((_, index) => yearInRange(['2024', '2025', '2026'][index], filters)).map(signalTotal)], borderColor: '#0969da', backgroundColor: '#0969da', borderDash: [6, 4], tension: 0.28, pointRadius: 3, spanGaps: false },
            { label: 'Imports · vessel-tracked', data: [...visibleWorldSeries.map(() => null), ...signalImportRows.filter((_, index) => yearInRange(['2024', '2025', '2026'][index], filters)).map(signalTotal)], borderColor: '#1a7f37', backgroundColor: '#1a7f37', borderDash: [6, 4], tension: 0.28, pointRadius: 3, spanGaps: false },
          ] }} options={lineOptions} />}
        </ChartPanel>
        <div className="panel"><h2 className="section-title mb-4">{panels.reading || 'Reading the market'}</h2>{summary.isLoading ? <PanelSkeleton /> : <div className="space-y-4 text-sm leading-6 text-[var(--text2)]"><p>Global trade volumes are shown on a product basis. Export and import totals differ because of reporting coverage, timing and balancing items in the supplied dataset.</p><p>The seaborne indicator divides world exports by the benchmark returned by <span className="numeric font-medium text-[var(--text)]">/world/summary</span>; it is not hard-coded in the interface.</p><p>Select a country on the globe to open its full supply, demand, seasonal and origin report.</p></div>}</div>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">{topChart('exp')}{topChart('imp')}</div>
      <ChartPanel title="Regional exports" description="Stacked annual exports by visible region and period · 000 t product" query={regions} isEmpty={!visibleRegions.length} className="mt-5" height={360}>
        {regions.data && <Bar data={{ labels: visibleWorldSeries.map((item) => item.year), datasets: visibleRegions.map((region, index) => ({ label: region.region, data: visibleWorldSeries.map((item) => region.values[item.year] ?? null), backgroundColor: CHART_COLORS[index % CHART_COLORS.length], borderWidth: 0, maxBarThickness: 52 })) }} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { font: { ...chartFont, size: 10 }, boxWidth: 9, usePointStyle: true } } }, scales: { x: { stacked: true, grid: { display: false }, ticks: { font: chartFont } }, y: { stacked: true, grid: chartGrid, ticks: { font: chartFont, callback: (value) => fmtCompact(Number(value)) } } } }} />}
      </ChartPanel>
    </>
  )
}
