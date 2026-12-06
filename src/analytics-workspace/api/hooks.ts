import { useQuery } from '@tanstack/react-query'
import { api, useMock } from './index'
import type { ArgusStatus, FreightItemQuery, PersonalisationProfile, PriceQuery, SignalFlowQuery, SignalVoyageQuery } from './types'
import { useUiStore } from '@/analytics-workspace/store'

export function useMeta() {
  return useQuery({ queryKey: ['meta'], queryFn: api.getMeta, staleTime: Infinity })
}

export function usePersonalisationOptions() {
  return useQuery({ queryKey: ['personalisation-options'], queryFn: api.getPersonalisationOptions, staleTime: 60 * 60 * 1000 })
}

export function useSavePersonalisation() {
  const setPersonalisation = useUiStore((state) => state.setPersonalisation)
  return async (profile: PersonalisationProfile) => {
    const response = await api.savePersonalisationProfile(profile)
    setPersonalisation(response.profile ?? profile, useMock ? 'browser' : 'server')
  }
}

export function useWorldSummary(year = '2016') {
  return useQuery({ queryKey: ['world', year], queryFn: () => api.getWorldSummary(year) })
}

export function useRegionTrade(metric: 'prod' | 'exp' | 'imp' = 'exp') {
  return useQuery({ queryKey: ['regions', metric], queryFn: () => api.getRegionTrade(metric), staleTime: Infinity })
}

export function useRankings(flow: 'exp' | 'imp', year = '2016', region?: string, vesselClass?: string) {
  return useQuery({ queryKey: ['rankings', flow, year, region ?? 'all', vesselClass ?? 'all'], queryFn: () => api.getRankings(flow, year, region, vesselClass) })
}

export function useBalance(iso3?: string, enabled = true) {
  return useQuery({ queryKey: ['balance', iso3], queryFn: () => api.getBalance(iso3!), enabled: Boolean(iso3) && enabled })
}

export function useImportOrigins(iso3?: string, year = '2016', units: 'n' | 'product' = 'n', enabled = true) {
  return useQuery({
    queryKey: ['origins', iso3, year, units], queryFn: () => api.getImportOrigins(iso3!, year, units),
    enabled: Boolean(iso3) && enabled, retry: false,
  })
}

export function useSeasonal(iso3?: string) {
  return useQuery({ queryKey: ['seasonal', iso3], queryFn: () => api.getSeasonal(iso3!), enabled: Boolean(iso3) })
}

export function useVesselFlow(iso3?: string) {
  return useQuery({ queryKey: ['vessel-flow', iso3], queryFn: () => api.getVesselFlow(iso3!), enabled: Boolean(iso3), retry: false })
}

export function useTracker(iso3?: string) {
  return useQuery({ queryKey: ['tracker', iso3], queryFn: () => api.getTracker(iso3!), enabled: Boolean(iso3), retry: false })
}

export function usePrices(query: PriceQuery = {}) {
  return useQuery({ queryKey: ['prices', query], queryFn: () => api.getPrices(query) })
}

export function useFreight(type: 'all' | 'bulk' | 'bagged' = 'all', region: 'all' | 'med' | 'meg' | 'asia' = 'all') {
  return useQuery({ queryKey: ['freight', type, region], queryFn: () => api.getFreight(type, region) })
}

export function useSignalFlows(query: SignalFlowQuery, enabled = true) {
  return useQuery({ queryKey: ['signal-flows', query], queryFn: () => api.getSignalFlows(query), enabled })
}

export function useSignalVoyages(query: SignalVoyageQuery = {}, enabled = true) {
  return useQuery({ queryKey: ['signal-voyages', query], queryFn: () => api.getSignalVoyages(query), enabled })
}

export function useSignalArrivals(iso3?: string, query: { from?: string; to?: string } = {}, enabled = true) {
  return useQuery({ queryKey: ['signal-arrivals', iso3, query], queryFn: () => api.getSignalArrivals(iso3!, query), enabled: Boolean(iso3) && enabled })
}

export function useFreightItems(query: FreightItemQuery = {}) {
  return useQuery({ queryKey: ['freight-items', query], queryFn: () => api.getFreightItems(query) })
}

export function useFixtures(query: { from?: string; to?: string } = {}) {
  return useQuery({ queryKey: ['fixtures', query], queryFn: () => api.getFixtures(query) })
}

export function useVesselClasses() {
  return useQuery({ queryKey: ['vessel-classes'], queryFn: api.getVesselClasses, staleTime: 60 * 60 * 1000 })
}

export function usePorts() {
  return useQuery({ queryKey: ['ports'], queryFn: api.getPorts, staleTime: Infinity })
}

export function useArgusIntelligence(query: { kind?: 'price' | 'freight' | 'lineup' | 'lineup_total' | 'article'; country?: string } = {}, enabled = true) {
  return useQuery({ queryKey: ['argus-intelligence', query], queryFn: () => api.getArgusIntelligence(query), enabled, staleTime: 5 * 60 * 1000 })
}

export function useArgusDocuments(query: { search?: string; status?: ArgusStatus } = {}, enabled = true) {
  return useQuery({ queryKey: ['argus-documents', query], queryFn: () => api.getArgusDocuments(query), enabled, retry: false })
}

export function useArgusDocument(id?: string) {
  return useQuery({ queryKey: ['argus-document', id], queryFn: () => api.getArgusDocument(id!), enabled: Boolean(id), retry: false })
}

export function useExportDestinations(exporterIso3?: string, year = '2016', enabled = true) {
  const importers = useRankings('imp', year)
  return useQuery({
    queryKey: ['export-destinations', exporterIso3, year],
    enabled: Boolean(exporterIso3) && enabled && Boolean(importers.data),
    queryFn: async () => {
      const targets = importers.data!.rows.filter((row) => row.iso3).slice(0, 50)
      const results = await Promise.allSettled(targets.map((target) => api.getImportOrigins(target.iso3!, year, 'product')))
      return results.flatMap((result, index) => {
        if (result.status !== 'fulfilled') return []
        const origin = result.value.origins.find((item) => item.iso3 === exporterIso3)
        if (!origin) return []
        return [{ iso3: targets[index].iso3!, name: targets[index].displayName, volume: origin.volume }]
      })
    },
  })
}
