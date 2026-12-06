import type { PageBriefSnapshot, PersonalisationProfile, VisibleSeries } from '@/analytics-workspace/api/types'

export const MARKET_OPTIONS = [
  'Dry Bulk', 'Tankers', 'LNG', 'LPG', 'Containers', 'Offshore', 'Bunkering',
  'Commodities', 'Freight Derivatives (FFA)', 'Port Operations', 'Shipping Finance',
  'Shipbroking', 'Vessel Asset Values', 'Newbuilding Market', 'Demolition Market',
] as const

export const ROLE_OPTIONS = [
  'Ship Owner', 'Charterer', 'Trader', 'Broker', 'Analyst', 'Operations Manager',
  'Risk Manager', 'Portfolio Manager', 'Investor', 'Research Team',
  'Market Intelligence Team', 'Executive Leadership', 'Commercial Team', 'Procurement Team', 'Other',
] as const

export const OBJECTIVE_OPTIONS = [
  'Monitor Market Developments', 'Identify Trading Opportunities', 'Analyse Freight Trends',
  'Track Commodity Flows', 'Monitor Vessel Activity', 'Track Competitors',
  'Support Commercial Decisions', 'Support Investment Decisions', 'Risk Monitoring', 'Research & Reporting',
] as const

export const EMPTY_PROFILE: PersonalisationProfile = {
  markets: [], roles: [], primaryObjective: '', countries: [], telexTags: [], newsCategories: [], completed: false, skipped: false,
}

export function isOnboardingResolved(profile: PersonalisationProfile): boolean {
  return profile.completed || profile.skipped
}

export function isProfileComplete(profile: PersonalisationProfile): boolean {
  return Boolean(
    profile.markets.length && profile.roles.length && profile.primaryObjective &&
    profile.countries.length && profile.telexTags.length && profile.newsCategories.length,
  )
}

export function profileSummary(profile: PersonalisationProfile): string {
  return `${profile.primaryObjective} · ${profile.roles.join(', ')}`
}

function latestObservations(series: VisibleSeries): string | null {
  const observations = series.values.flatMap((value, index) => typeof value === 'number' && Number.isFinite(value)
    ? [{ value, label: series.labels[index] ?? String(index + 1) }]
    : [])
  if (!observations.length) return null
  const first = observations[0]
  const latest = observations.at(-1)!
  const unit = series.unit ? ` ${series.unit}` : ''
  const source = series.source ? ` (${series.source})` : ''
  if (observations.length === 1) return `${series.name} has one visible observation: ${latest.value.toLocaleString('en-GB')}${unit} at ${latest.label}${source}.`
  const direction = latest.value > first.value ? 'above' : latest.value < first.value ? 'below' : 'unchanged from'
  return `${series.name} ends at ${latest.value.toLocaleString('en-GB')}${unit} at ${latest.label}, ${direction} the first visible value of ${first.value.toLocaleString('en-GB')}${unit} at ${first.label}${source}.`
}

export function contextualBrief(request: {
  page?: PageBriefSnapshot | Omit<PageBriefSnapshot, 'filters'>
  filters?: PageBriefSnapshot['filters']
  profile?: PersonalisationProfile
}): { text: string; recommendation: string } {
  const page = request.page
  const filters = request.filters ?? ('filters' in (page ?? {}) ? (page as PageBriefSnapshot).filters : undefined)
  const metrics = page?.metrics ?? []
  const series = page?.series ?? []
  const tables = page?.tables ?? []
  const paragraphs: string[] = []
  const dateScope = filters?.range === 'all' || !filters?.range
    ? 'all available dates'
    : filters.range === 'custom'
      ? `${filters.from ?? 'the earliest available date'} to ${filters.to ?? 'the latest available date'}`
      : filters.range
  const regionScope = filters?.region ?? 'all regions'
  const countryScope = filters?.countries.length ? filters.countries.join(', ') : 'all countries'

  paragraphs.push(
    `Scope check: ${page?.pageTitle ?? 'AQ Analytics'} at the selected capture point, covering ${dateScope}, ${regionScope} and ${countryScope}. ` +
    `The visible workspace contains ${metrics.length} KPI${metrics.length === 1 ? '' : 's'}, ${series.length} chart series and ${tables.reduce((total, table) => total + table.rows.length, 0)} captured table rows. ` +
    'This brief interprets only that captured workspace; unavailable observations are not treated as zero.',
  )

  if (metrics.length) {
    paragraphs.push(`Visible position: ${metrics.slice(0, 7).map((metric) => `${metric.label} is ${metric.value}${metric.detail ? ` (${metric.detail})` : ''}${metric.source ? ` [${metric.source}]` : ''}`).join('; ')}.`)
  }

  const observations = series.map(latestObservations).filter((value): value is string => Boolean(value))
  if (observations.length) paragraphs.push(`Chart reading: ${observations.slice(0, 4).join(' ')}`)

  const table = tables.find((item) => item.rows.length)
  if (table) {
    const row = table.rows[0]
    const pairs = table.columns.map((column, index) => `${column}: ${row[index] ?? 'not supplied'}`).slice(0, 6)
    paragraphs.push(`Table focus: the first visible row in ${table.name} is ${pairs.join(', ')}${table.source ? ` [${table.source}]` : ''}. The captured order is preserved; no rank or coverage beyond the visible rows is inferred.`)
  }

  if (!metrics.length && !observations.length && !tables.some((item) => item.rows.length)) {
    paragraphs.push('No numeric observations were visible at capture time. Aquibot cannot draw a market conclusion from this filtered view. Change the filters or wait for the page data to load, then regenerate the brief.')
  }

  if (page?.notes.length) paragraphs.push(`Method and coverage: ${page.notes.slice(0, 4).join(' ')}`)

  const profile = request.profile
  const focusMetric = metrics[0]
  const focusSeries = series[0]
  const recommendation = focusMetric || focusSeries
    ? profile?.completed
      ? `For your ${profile.primaryObjective} objective${profile.roles.length ? ` as ${profile.roles.join(' / ')}` : ''}, use ${focusMetric?.label ?? focusSeries?.name} as the first review point on this page. ` +
        `Check it against ${focusSeries?.name ?? 'the captured chart series'} before changing a commercial, operational or risk position. ` +
        `Keep the current ${dateScope} scope attached to any alert or report, and regenerate after changing filters. This is a review priority derived from visible data, not a recommendation to trade.`
      : `Personalisation was skipped, so this is a non-personalised review priority. Use ${focusMetric?.label ?? focusSeries?.name} as the first review point on this page and check it against ${focusSeries?.name ?? 'the captured chart series'} before changing a commercial, operational or risk position. ` +
        `Keep the current ${dateScope} scope attached to any alert or report, and regenerate after changing filters. This is not a prediction or a recommendation to trade.`
    : 'No action threshold can be supported from the current empty view. Adjust the page scope to reveal supplied observations, and regenerate before setting an alert or making a decision. Complete Settings → Personalisation for a tailored review priority.'

  return { text: paragraphs.join('\n\n'), recommendation }
}
