import { useState } from 'react'
import type { ChartOptions } from 'chart.js'
import { useMeta, useSeasonal, useSignalArrivals } from '@/analytics-workspace/api/hooks'
import { ChartPanel } from '@/analytics-workspace/components/ChartPanel'
import { DataPanel, KpiTile, PageIntro } from '@/analytics-workspace/components/DataPanel'
import { Bar, chartFont, chartGrid, Line } from '@/analytics-workspace/components/charts'
import { average, cumulative, fmt, fmtPct, MONTHS, sum } from '@/analytics-workspace/lib/format'
import { useUrlState } from '@/analytics-workspace/lib/url'
import { useAnalyticsFilters, usePageBriefSnapshot, usePersonalisedCountries } from '@/analytics-workspace/lib/filters'
import { useUiStore } from '@/analytics-workspace/store'

const trendOptions: ChartOptions<'line'> = {
  responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, spanGaps: false,
  plugins: { legend: { position: 'bottom', labels: { font: chartFont, usePointStyle: true, boxWidth: 9 } } },
  scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, title: { display: true, text: '000 t product', font: chartFont }, ticks: { font: chartFont } } },
}

export default function SeasonalPage() {
  const { searchParams, setParams } = useUrlState()
  const { filters, key: filterKey, setCountries } = useAnalyticsFilters()
  const preferredCountry = useUiStore((state) => state.personalisation.countries[0])
  const country = filters.countries[0] ?? searchParams.get('country') ?? preferredCountry ?? 'IND'
  const meta = useMeta()
  const seasonal = useSeasonal(country)
  const arrivals = useSignalArrivals(country, { from: filters.from, to: filters.to })
  const [editedInputs, setEditedInputs] = useState<Record<string, Record<number, string>>>({})
  const currentYear = arrivals.data?.months.at(-1)?.month.slice(0, 4) ?? '2026'
  const priorYear = String(Number(currentYear) - 1)
  const inputScope = `${country}|${currentYear}|${filterKey}`
  const months = arrivals.data?.months.filter((item) => item.month.startsWith(currentYear)) ?? []
  const actualInputs = MONTHS.map((_, index) => {
    const observation = months.find((item) => Number(item.month.slice(5, 7)) === index + 1)
    return editedInputs[inputScope]?.[index] ?? (observation ? String(observation.tonnes / 1000) : '')
  })
  const personalisedCountries = usePersonalisedCountries()
  const countries = personalisedCountries.map((item) => [item.iso3!, item.displayName] as const)
  const countryRef = meta.data?.countries.find((item) => item.iso3 === country)
  const countryInRegion = !filters.region || countryRef?.region === filters.region
  const data = seasonal.data
  const profile = data?.profilePct ?? []
  const annual2016 = data?.annualImports['2016'] ?? 0
  const expected = profile.map((pct) => annual2016 * pct / 100)
  const actual = actualInputs.map((value) => value === '' ? null : Number(value))
  let lastActual = -1
  actual.forEach((value, index) => { if (value !== null && Number.isFinite(value)) lastActual = index })
  const actualYtd = lastActual >= 0 ? sum(actual.slice(0, lastActual + 1)) : null
  const expectedYtd = lastActual >= 0 ? sum(expected.slice(0, lastActual + 1)) : null
  const fiveYears = ['2011', '2012', '2013', '2014', '2015']
  const yearlyExpected = fiveYears.map((year) => profile.map((pct) => (data?.annualImports[year] ?? 0) * pct / 100))
  const priorActual = MONTHS.map((_, index) => arrivals.data?.months.find((item) => item.month === `${priorYear}-${String(index + 1).padStart(2, '0')}`)?.tonnes ?? null).map((value) => value === null ? null : value / 1000)
  const priorYtd = lastActual >= 0 ? sum(priorActual.slice(0, lastActual + 1)) : null
  const signalYears = [...new Set(arrivals.data?.months.map((item) => item.month.slice(0, 4)) ?? [])].filter((year) => year !== currentYear).sort()
  const bandYears = signalYears.length >= 5 ? signalYears.slice(-5) : fiveYears
  const usesSignalBand = signalYears.length >= 5
  const bandValues = usesSignalBand ? bandYears.map((year) => MONTHS.map((_, index) => (arrivals.data?.months.find((item) => item.month === `${year}-${String(index + 1).padStart(2, '0')}`)?.tonnes ?? 0) / 1000)) : yearlyExpected
  const signalMinBand = MONTHS.map((_, index) => Math.min(...bandValues.map((values) => values[index] ?? 0)))
  const signalMaxBand = MONTHS.map((_, index) => Math.max(...bandValues.map((values) => values[index] ?? 0)))
  const signalAvgBand = MONTHS.map((_, index) => average(bandValues.map((values) => values[index] ?? 0)))
  usePageBriefSnapshot({
    pageTitle: `Seasonal trends · ${countryRef?.displayName ?? country}`,
    country,
    metrics: countryInRegion ? [
      { label: '2016 expected imports', value: `${fmt(annual2016)} 000 t`, source: 'IFA' },
      { label: `${currentYear} actual YTD`, value: actualYtd === null ? 'Not supplied' : `${fmt(actualYtd)} 000 t`, source: arrivals.data?.source ?? 'Signal Ocean' },
      { label: `${priorYear} same-period YTD`, value: priorYtd === null ? 'Not supplied' : `${fmt(priorYtd)} 000 t`, source: arrivals.data?.source ?? 'Signal Ocean' },
      { label: 'YTD vs expected', value: actualYtd !== null && expectedYtd ? fmtPct((actualYtd - expectedYtd) / expectedYtd * 100, 1, true) : 'Not available' },
    ] : [],
    series: [
      { name: 'Expected monthly import share', labels: [...MONTHS], values: profile, unit: '% of annual imports', source: data?.isDefaultProfile ? 'IFA default profile' : 'IFA country profile' },
      { name: `${currentYear} actual monthly imports`, labels: [...MONTHS], values: actual, unit: '000 t product', source: arrivals.data?.source ?? 'Signal Ocean' },
    ],
    tables: [{ name: 'Actual vs expected input grid', columns: ['Month', 'Expected 000 t', 'Actual 000 t'], source: 'IFA expected + editable Signal prefill', rows: MONTHS.map((month, index) => [month, expected[index] ?? null, actual[index]]) }],
    notes: [countryInRegion ? 'The 2016 IFA expected pattern is a fixed reference; shared date filters scope vessel-tracked actuals.' : 'The selected country is outside the selected region, so no country KPI interpretation is made.', 'Editable actual inputs are visible user inputs and do not overwrite source data.'],
  })
  return (
    <>
      <PageIntro title="Seasonal trends" description="IFA expected monthly patterns remain unchanged. Signal Historic arrivals pre-fill editable actuals where supplied; running YTD compares the current and prior observed years."
        actions={<label className="text-xs font-medium text-[var(--text2)]">Country<select className="form-control ml-2 mt-1 min-w-44 sm:mt-0" value={country} onChange={(event) => { setParams({ country: event.target.value, countries: event.target.value }); setCountries([event.target.value]) }}>{countries.map(([iso3, name]) => <option key={iso3} value={iso3}>{name}</option>)}</select></label>} />
      {!countryInRegion && <div className="mb-4 rounded-md border border-[var(--yellow-soft-text)] bg-[var(--yellow-soft)] px-4 py-3 text-sm text-[var(--yellow-soft-text)]" role="note">The selected country is outside the selected region. Change the region or country filter to include this seasonal view.</div>}
      {data?.isDefaultProfile && <div className="mb-4 rounded-md border border-[var(--yellow-soft-text)] bg-[var(--yellow-soft)] px-4 py-3 text-sm text-[var(--yellow-soft-text)]" role="note">No country-specific profile is supplied. The default monthly profile is being used and is labelled accordingly.</div>}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile label="2016 expected imports" value={fmt(annual2016)} note="000 t product · annual import total" tone="green" />
        <KpiTile label={`${currentYear} actual YTD`} value={actualYtd === null ? '—' : fmt(actualYtd)} note={lastActual >= 0 ? `Editable Signal prefill through ${MONTHS[lastActual]} · 000 t` : 'No current-year Signal arrivals supplied'} />
        <KpiTile label={`${priorYear} same-period YTD`} value={priorYtd === null ? '—' : fmt(priorYtd)} note={arrivals.data ? `${usesSignalBand ? 'Signal' : 'IFA'} trend band · ${arrivals.data.source === 'mock' ? 'mock contract' : 'Signal Ocean'}` : 'Loading vessel-tracked arrivals'} tone="blue" />
        <KpiTile label="YTD vs expected" value={actualYtd !== null && expectedYtd ? fmtPct((actualYtd - expectedYtd) / expectedYtd * 100, 1, true) : '—'} note={expectedYtd !== null ? `Expected ${fmt(expectedYtd)} 000 t` : 'Awaiting actual input'} />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <ChartPanel title="Expected monthly pattern" description={`${data?.isDefaultProfile ? 'Default profile' : 'Country profile'} · share of annual imports`} query={seasonal} height={280}>
          {data && <Bar data={{ labels: [...MONTHS], datasets: [{ label: 'Monthly share', data: profile, backgroundColor: '#1a7f37', borderRadius: 3, maxBarThickness: 28 }] }} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (context) => `${fmtPct(context.parsed.y)} · ${fmt(expected[context.dataIndex])} 000 t` } } }, scales: { x: { grid: { display: false }, ticks: { font: chartFont } }, y: { grid: chartGrid, ticks: { font: chartFont, callback: (value) => `${value}%` } } } }} />}
        </ChartPanel>
        <ChartPanel title="Running YTD" description={`2016 IFA expected, editable ${currentYear} actuals and ${priorYear} Signal actuals · cumulative 000 t`} query={seasonal} height={280}>
          {data && <Line data={{ labels: [...MONTHS], datasets: [
            { label: '2016 expected cumulative', data: cumulative(expected), borderColor: '#1a7f37', backgroundColor: '#1a7f37', pointRadius: 2, tension: 0.25 },
            { label: `${currentYear} actual cumulative`, data: cumulative(actual), borderColor: '#0969da', backgroundColor: '#0969da', pointRadius: 3, tension: 0.25 },
            { label: `${priorYear} actual cumulative`, data: cumulative(priorActual), borderColor: '#8c959f', borderDash: [5, 4], pointRadius: 2, tension: 0.25 },
          ] }} options={trendOptions} />}
        </ChartPanel>
      </div>
      <DataPanel title="Actual vs expected input grid" description={`Expected volumes apply the IFA profile to 2016 annual imports. Actuals are editable local values pre-filled from ${arrivals.data?.source === 'mock' ? 'the supplied Signal mock' : 'Signal Historic arrivals'}; no source data is overwritten.`} query={seasonal} className="mt-5">
        {data && <div className="overflow-x-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[680px]"><thead><tr><th>Month</th><th className="text-right">Profile</th><th className="text-right">Expected · 000 t</th><th className="text-right">Actual input · 000 t</th><th className="text-right">Variance</th></tr></thead><tbody>{MONTHS.map((month, index) => {
          const variance = actual[index] === null ? null : actual[index]! - expected[index]
          return <tr key={month}><td className="font-medium">{month}</td><td className="numeric text-right">{fmtPct(profile[index])}</td><td className="numeric text-right">{fmt(expected[index])}</td><td className="text-right"><input type="number" min="0" step="any" inputMode="decimal" className="form-control ml-auto h-9 w-36 text-right" aria-label={`${month} actual imports in 000 tonnes`} value={actualInputs[index]} onChange={(event) => setEditedInputs((current) => ({ ...current, [inputScope]: { ...current[inputScope], [index]: event.target.value } }))} placeholder="Enter" /></td><td className={`numeric text-right ${variance !== null ? variance >= 0 ? 'text-[var(--green)]' : 'text-[var(--red)]' : ''}`}>{variance === null ? '—' : `${variance > 0 ? '+' : ''}${fmt(variance)}`}</td></tr>
        })}</tbody></table></div>}
      </DataPanel>
      <ChartPanel title="Five-year trend band" description={`${usesSignalBand ? 'Signal monthly arrivals' : 'IFA modelled monthly range'} · ${bandYears.join('–')} · 000 t product`} query={seasonal} className="mt-5" height={330}>
        {data && <Line data={{ labels: [...MONTHS], datasets: [
          { label: '5-yr minimum', data: signalMinBand, borderColor: 'rgba(140,149,159,0.35)', pointRadius: 0, fill: false },
          { label: '5-yr maximum', data: signalMaxBand, borderColor: 'rgba(140,149,159,0.35)', backgroundColor: 'rgba(207,226,250,0.45)', pointRadius: 0, fill: '-1' },
          { label: '5-yr average', data: signalAvgBand, borderColor: '#8250df', backgroundColor: '#8250df', pointRadius: 2, tension: 0.25 },
          { label: '2016 expected', data: expected, borderColor: '#1a7f37', backgroundColor: '#1a7f37', pointRadius: 2, tension: 0.25 },
        ] }} options={trendOptions} />}
      </ChartPanel>
    </>
  )
}
