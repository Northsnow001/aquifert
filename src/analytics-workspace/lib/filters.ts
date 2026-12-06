import { useEffect, useMemo, useRef } from 'react'
import { useLocation } from '@/analytics-workspace/router'
import { useMeta } from '@/analytics-workspace/api/hooks'
import type { CountryRef, PageBriefSnapshot, PageFilters } from '@/analytics-workspace/api/types'
import { useUiStore } from '@/analytics-workspace/store'
import { useUrlState } from './url'

export const DATE_RANGE_OPTIONS = [
  { value: 'all', label: 'All available dates' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'last90', label: 'Last 90 days' },
  { value: 'last12', label: 'Last 12 months' },
  ...['2026', '2025', '2024', '2016', '2015', '2014', '2013', '2012', '2011', '2010'].map((year) => ({ value: year, label: year === '2026' ? '2026 YTD' : year })),
  { value: 'custom', label: 'Custom date range' },
]

export function resolveDateRange(filters: Pick<PageFilters, 'range' | 'from' | 'to'>, now = new Date()): { from?: string; to?: string } {
  const today = now.toISOString().slice(0, 10)
  if (filters.range === 'custom') return { from: filters.from, to: filters.to }
  if (/^\d{4}$/.test(filters.range)) return { from: `${filters.range}-01-01`, to: filters.range === today.slice(0, 4) ? today : `${filters.range}-12-31` }
  const days = filters.range === 'last30' ? 30 : filters.range === 'last90' ? 90 : filters.range === 'last12' ? 365 : 0
  if (!days) return {}
  return { from: new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10), to: today }
}

export function dateInRange(value: string | null | undefined, filters: PageFilters): boolean {
  if (!value || filters.range === 'all') return true
  const { from, to } = resolveDateRange(filters)
  return (!from || value >= from) && (!to || value <= to)
}

export function yearInRange(year: string, filters: PageFilters): boolean {
  if (filters.range === 'all') return true
  const { from, to } = resolveDateRange(filters)
  const start = `${year}-01-01`
  const end = `${year}-12-31`
  return (!from || end >= from) && (!to || start <= to)
}

export function useAnalyticsFilters() {
  const { searchParams, setParam, setParams } = useUrlState()
  const rangeParam = searchParams.get('range') ?? 'all'
  const range = DATE_RANGE_OPTIONS.some((option) => option.value === rangeParam) ? rangeParam : 'all'
  const countriesParam = searchParams.get('countries') ?? ''
  const countries = useMemo(() => [...new Set(countriesParam.split(',').filter((value) => /^[A-Za-z]{3}$/.test(value)).map((value) => value.toUpperCase()))], [countriesParam])
  const region = searchParams.get('region') ?? undefined
  const customFrom = searchParams.get('from') ?? undefined
  const customTo = searchParams.get('to') ?? undefined
  const base = useMemo<PageFilters>(() => ({ range, from: customFrom, to: customTo, region, countries }), [range, customFrom, customTo, region, countries])
  const resolved = useMemo(() => resolveDateRange(base), [base])
  const filters = useMemo<PageFilters>(() => ({ ...base, ...resolved }), [base, resolved])
  const setRange = (value: string) => setParams({ range: value, from: null, to: null })
  const setRegion = (value?: string) => setParam('region', value)
  const setCountries = (values: string[]) => setParam('countries', values.length ? values.join(',') : null)
  const setCustomRange = (from?: string, to?: string) => setParams({ range: 'custom', from, to })
  const reset = () => setParams({ range: null, region: null, countries: null, from: null, to: null })
  const key = `${filters.range}|${filters.from ?? ''}|${filters.to ?? ''}|${filters.region ?? ''}|${filters.countries.join(',')}`
  return { filters, key, setRange, setRegion, setCountries, setCustomRange, reset }
}

export function prioritiseCountries(countries: CountryRef[], preferred: string[]): CountryRef[] {
  const rank = new Map(preferred.map((iso3, index) => [iso3, index]))
  const unique = [...new Map(countries.filter((country) => country.iso3).map((country) => [country.iso3!, country])).values()]
  return unique.sort((a, b) => {
    const aRank = rank.get(a.iso3!) ?? Number.MAX_SAFE_INTEGER
    const bRank = rank.get(b.iso3!) ?? Number.MAX_SAFE_INTEGER
    return aRank - bRank || a.displayName.localeCompare(b.displayName)
  })
}

export function usePageBriefSnapshot(snapshot: Omit<PageBriefSnapshot, 'route' | 'filters'>) {
  const location = useLocation()
  const { filters, key } = useAnalyticsFilters()
  const setPageBrief = useUiStore((state) => state.setPageBrief)
  const contentKey = JSON.stringify(snapshot)
  const snapshotRef = useRef(snapshot)
  const filtersRef = useRef(filters)
  useEffect(() => {
    snapshotRef.current = snapshot
    filtersRef.current = filters
  })
  // Publish only after the page commits. Generate reads this store at click time,
  // so the request contains the same filters and observations the user can see.
  useEffect(() => {
    setPageBrief({ ...snapshotRef.current, route: `${location.pathname}${location.search}`, filters: filtersRef.current })
  }, [contentKey, key, location.pathname, location.search, setPageBrief])
}

export function usePersonalisedCountries() {
  const meta = useMeta()
  const preferred = useUiStore((state) => state.personalisation.countries)
  return useMemo(() => prioritiseCountries(meta.data?.countries ?? [], preferred), [meta.data, preferred])
}
