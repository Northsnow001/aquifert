import { useState } from 'react'
import type { ChartOptions } from 'chart.js'
import { useArgusIntelligence, useMeta, usePrices } from '@/analytics-workspace/api/hooks'
import { ChartPanel } from '@/analytics-workspace/components/ChartPanel'
import { DataPanel, PageIntro } from '@/analytics-workspace/components/DataPanel'
import { Bar, chartFont, chartGrid, Line } from '@/analytics-workspace/components/charts'
import { CHART_COLORS } from '@/analytics-workspace/lib/colors'
import { useActiveSections } from '@/analytics-workspace/cms-headings'
import { dateInRange, useAnalyticsFilters, usePageBriefSnapshot } from '@/analytics-workspace/lib/filters'
import { fmt, fmtInteger } from '@/analytics-workspace/lib/format'

const priceLineOptions: ChartOptions<'line'> = {
  responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, spanGaps: false,
  plugins: { legend: { position: 'bottom', labels: { font: chartFont, usePointStyle: true, boxWidth: 9 } }, tooltip: { callbacks: { label: (context) => `${context.dataset.label}: ${fmt(context.parsed.y, 0)} USD/t` } } },
  scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, title: { display: true, text: 'USD/t annual average', font: chartFont }, ticks: { font: chartFont } } },
}

// These lists describe benchmark market coverage only. They never turn a benchmark
// into a national price or add a price observation that is absent from CRU.
const BENCHMARK_COUNTRIES: Record<string, string[]> = {
  'Black Sea fob': ['RUS', 'UKR'],
  'Baltic fob': ['EST', 'LVA', 'LTU'],
  'Middle East fob': ['SAU', 'QAT', 'ARE', 'OMN', 'KWT', 'BHR'],
  'China fob': ['CHN'],
  'Med cfr': ['DZA', 'EGY', 'GRC', 'ITA', 'MAR', 'ESP', 'TUN', 'TUR'],
  'India cfr': ['IND'],
  'Brazil cfr': ['BRA'],
}

export default function PricesPage() {
  const panels = useActiveSections().panels ?? {}
  const { filters } = useAnalyticsFilters()
  const meta = useMeta()
  const prices = usePrices({ from: filters.from, to: filters.to, granularity: 'annual' })
  const argus = useArgusIntelligence({ kind: 'price' })
  const [argusProduct, setArgusProduct] = useState('all')
  const [argusFrequency, setArgusFrequency] = useState<'all' | 'daily' | 'weekly'>('all')
  const argusProducts = [...new Set((argus.data?.observations ?? []).flatMap((item) => item.product ? [item.product] : []))].sort()
  const argusRows = (argus.data?.observations ?? []).filter((item) => {
    if (item.kind !== 'price' || !dateInRange(item.publicationDate, filters)) return false
    if (argusProduct !== 'all' && item.product !== argusProduct) return false
    if (argusFrequency !== 'all' && item.frequency !== argusFrequency) return false
    const country = meta.data?.countries.find((entry) => entry.displayName === item.country || entry.name === item.country)
    if (filters.countries.length && (!country?.iso3 || !filters.countries.includes(country.iso3))) return false
    if (filters.region && country?.region !== filters.region) return false
    return true
  })
  const data = prices.data
  const visibleSeries = (data?.series ?? []).filter((series) => {
    const coverage = BENCHMARK_COUNTRIES[series.name] ?? []
    if (filters.countries.length && !coverage.some((iso3) => filters.countries.includes(iso3))) return false
    if (filters.region && !coverage.some((iso3) => meta.data?.countries.find((country) => country.iso3 === iso3)?.region === filters.region)) return false
    return true
  })
  const dataset = (basis?: 'fob' | 'cfr') => visibleSeries.filter((series) => !basis || series.basis === basis).map((series, index) => ({
    label: series.name, data: series.values, borderColor: CHART_COLORS[(basis === 'cfr' ? index + 4 : index) % CHART_COLORS.length], backgroundColor: CHART_COLORS[(basis === 'cfr' ? index + 4 : index) % CHART_COLORS.length], pointRadius: 2.5, tension: 0.25,
  }))
  const med = visibleSeries.find((series) => series.name === 'Med cfr')
  const blackSea = visibleSeries.find((series) => series.name === 'Black Sea fob')
  const spread = med && blackSea ? med.values.map((value, index) => value === null || blackSea.values[index] === null || blackSea.values[index] === undefined ? null : value - blackSea.values[index]!) : []
  const hasPeriods = Boolean(data?.periods.length)
  const latestVisible = visibleSeries.flatMap((series) => {
    const observations = series.values.flatMap((value, index) => typeof value === 'number' ? [{ value, year: data?.periods[index] ?? '' }] : [])
    const latest = observations.at(-1)
    return latest ? [{ label: `${series.name} · ${latest.year}`, value: `${fmtInteger(latest.value)} USD/t`, source: data?.source }] : []
  })

  usePageBriefSnapshot({
    pageTitle: 'Urea benchmark prices',
    metrics: [...latestVisible, ...(argus.data ? [{ label: 'Visible Argus assessments', value: fmtInteger(argusRows.length), detail: `${argusFrequency} frequency · ${argusProduct === 'all' ? 'all products' : argusProduct}`, source: 'Argus Nitrogen' }] : [])],
    series: visibleSeries.map((series) => ({ name: series.name, labels: data?.periods ?? [], values: series.values, unit: 'USD/t annual average', source: data?.source })),
    tables: [
      { name: 'Annual price summary', columns: ['Year', ...visibleSeries.map((series) => `${series.name} · USD/t`)], source: data?.source, rows: visibleSeries.length && hasPeriods ? (data?.periods ?? []).map((period, periodIndex) => [period, ...visibleSeries.map((series) => series.values[periodIndex])]) : [] },
      { name: 'Argus daily and weekly assessments', columns: ['Frequency', 'Product', 'Market', 'Current', 'Previous', 'Change', 'Unit', 'Issue', 'Published', 'Page'], source: 'Argus Nitrogen', rows: argusRows.map((item) => [item.frequency ?? null, item.product ?? null, item.market ?? null, item.current ?? null, item.previous ?? null, item.change ?? null, item.unit ?? null, item.issue, item.publicationDate, item.page]) },
    ],
    notes: [
      'Licensed data, internal use only. Missing CRU observations remain gaps; no values are interpolated.',
      'Country and region filters match published benchmark market coverage; they do not convert benchmarks into national prices.',
      'The Med–Black Sea spread is shown only when both component series are visible.',
      'Argus daily and weekly assessments are point-in-time report observations and are never merged into annual CRU series.',
    ],
  })

  const emptyScopeMessage = panels.empty || 'No supplied benchmark series match the selected date, region and country scope.'
  return (
    <>
      <PageIntro title="Urea benchmark prices" description="Annual average FOB and CFR benchmarks from the supplied CRU dataset. Missing observations remain gaps; no values are interpolated." />
      <div className="mb-5 flex items-center justify-between gap-4 rounded-md border border-[var(--yellow-soft-text)] bg-[var(--yellow-soft)] px-4 py-3 text-xs text-[var(--yellow-soft-text)]" role="note"><span><strong>Licensed data, internal use only.</strong> {data?.source ?? 'CRU Fertilizer Week'}</span><span className="numeric hidden sm:inline">USD/t annual average</span></div>
      <ChartPanel title={panels.lines || 'Main benchmark lines'} description="Visible supplied annual benchmark series · USD/t" query={prices} isEmpty={!visibleSeries.length || !hasPeriods} emptyMessage={emptyScopeMessage} height={390}>
        {data && <Line data={{ labels: data.periods, datasets: dataset() }} options={priceLineOptions} />}
      </ChartPanel>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <ChartPanel title={panels.fob || 'FOB comparison'} description="Black Sea, Baltic, Middle East and China · USD/t" query={prices} isEmpty={!dataset('fob').length || !hasPeriods} emptyMessage={emptyScopeMessage} height={330}>
          {data && <Line data={{ labels: data.periods, datasets: dataset('fob') }} options={priceLineOptions} />}
        </ChartPanel>
        <ChartPanel title={panels.cfr || 'CFR comparison'} description="Med, India and Brazil · USD/t" query={prices} isEmpty={!dataset('cfr').length || !hasPeriods} emptyMessage={emptyScopeMessage} height={330}>
          {data && <Line data={{ labels: data.periods, datasets: dataset('cfr') }} options={priceLineOptions} />}
        </ChartPanel>
      </div>
      <ChartPanel title={panels.spread || 'Med–Black Sea spread'} description="Med cfr less Black Sea fob · USD/t. Dashed reference line = 60 USD/t." query={prices} isEmpty={!med || !blackSea || !hasPeriods} emptyMessage="Both Med cfr and Black Sea fob must be visible to calculate this spread." height={320} className="mt-5">
        {data && <Bar data={{ labels: data.periods, datasets: [{ label: 'Med cfr – Black Sea fob', data: spread, backgroundColor: spread.map((value) => value !== null && value > 60 ? '#9a6700' : '#1b7c83'), borderRadius: 3, maxBarThickness: 42 }] }} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, annotation: { annotations: { reference60: { type: 'line', yMin: 60, yMax: 60, borderColor: '#cf222e', borderWidth: 1.5, borderDash: [6, 4], label: { display: true, content: '60 USD/t', position: 'end', backgroundColor: '#ffffff', color: '#cf222e', font: chartFont } } } }, tooltip: { callbacks: { label: (context) => `${fmt(context.parsed.y, 0)} USD/t` } } }, scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, title: { display: true, text: 'USD/t spread', font: chartFont }, ticks: { font: chartFont } } } }} />}
      </ChartPanel>
      <DataPanel title={panels.argus || 'Argus Nitrogen · daily and weekly assessments'} description={argus.data?.asOf ? `Latest published issue ${argusRows[0]?.issue ?? argus.data.documents[0]?.issue ?? '—'} · ${argus.data.asOf}. Source ranges are preserved exactly; licensed data, internal use only.` : 'Successfully processed Argus assessments appear here separately from annual CRU benchmarks.'} query={argus} isEmpty={!argusRows.length} emptyMessage="No published Argus assessments match the selected date, geography, product and frequency." className="mt-5" actions={<><label className="sr-only" htmlFor="argus-frequency">Argus frequency</label><select id="argus-frequency" className="form-control !min-h-9 !w-auto !py-1 text-xs" value={argusFrequency} onChange={(event) => setArgusFrequency(event.target.value as 'all' | 'daily' | 'weekly')}><option value="all">Daily + weekly</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select><label className="sr-only" htmlFor="argus-product">Argus product</label><select id="argus-product" className="form-control !min-h-9 !w-auto max-w-[230px] !py-1 text-xs" value={argusProduct} onChange={(event) => setArgusProduct(event.target.value)}><option value="all">All nitrogen products</option>{argusProducts.map((product) => <option key={product} value={product}>{product}</option>)}</select></>}>
        <div className="max-h-[620px] overflow-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[1080px]"><thead><tr><th>Frequency</th><th>Product</th><th>Market</th><th className="text-right">Current</th><th className="text-right">Previous</th><th className="text-right">Change</th><th>Unit</th><th>Issue / page</th></tr></thead><tbody>{argusRows.map((item) => <tr key={`${item.documentId}:${item.key}`}><td className="capitalize">{item.frequency}</td><td>{item.product}</td><td className="font-medium">{item.market}</td><td className="numeric text-right font-semibold">{item.current}</td><td className="numeric text-right">{item.previous}</td><td className="numeric text-right">{item.change ?? '—'}</td><td>{item.unit}</td><td className="numeric">{item.issue} · p.{item.page}</td></tr>)}</tbody></table></div>
      </DataPanel>
      <DataPanel title={panels.summary || 'Annual price summary'} description="USD/t annual average. A dash indicates a missing supplied observation." query={prices} isEmpty={!visibleSeries.length || !hasPeriods} emptyMessage={emptyScopeMessage} className="mt-5">
        {data && <div className="overflow-x-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[850px]"><thead><tr><th>Year</th>{visibleSeries.map((series) => <th key={series.name} className="text-right">{series.name}</th>)}</tr></thead><tbody>{data.periods.map((period, periodIndex) => <tr key={period}><td className="numeric font-medium">{period}</td>{visibleSeries.map((series) => <td key={series.name} className="numeric text-right">{series.values[periodIndex] === null ? '—' : fmtInteger(series.values[periodIndex])}</td>)}</tr>)}</tbody></table></div>}
      </DataPanel>
    </>
  )
}
