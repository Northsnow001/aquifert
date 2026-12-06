import type { AnalyticsApi, BriefHandlers, BriefRequest, PersonalisationProfile, PriceQuery } from './types'
import { ApiError } from './types'

function authHeaders(): HeadersInit {
  const token = globalThis.localStorage?.getItem('aq_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function queryString(values: Record<string, string | undefined>): string {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value) })
  const text = params.toString()
  return text ? `?${text}` : ''
}

export function createHttpAdapter(baseUrl: string, fetcher: typeof fetch = fetch): AnalyticsApi {
  const request = async <T,>(path: string): Promise<T> => {
    const response = await fetcher(`${baseUrl}${path}`, { headers: authHeaders() })
    if (!response.ok) throw new ApiError(`API request failed (${response.status})`, response.status)
    return response.json() as Promise<T>
  }

  const send = async <T,>(path: string, method: 'PUT' | 'POST', body: unknown): Promise<T> => {
    const response = await fetcher(`${baseUrl}${path}`, {
      method, headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    if (!response.ok) throw new ApiError(`API request failed (${response.status})`, response.status)
    return response.json() as Promise<T>
  }

  const requestBlob = async (path: string): Promise<Blob> => {
    const response = await fetcher(`${baseUrl}${path}`, { headers: authHeaders() })
    if (!response.ok) throw new ApiError(`PDF request failed (${response.status})`, response.status)
    return response.blob()
  }

  const upload = async (file: File): Promise<{ document: import('./types').ArgusDocumentSummary; created: boolean }> => {
    const body = new FormData()
    body.append('file', file, file.name)
    const response = await fetcher(`${baseUrl}/api/v1/admin/argus/documents`, {
      method: 'POST', headers: authHeaders(), body,
    })
    if (!response.ok) throw new ApiError(`Argus upload failed (${response.status})`, response.status)
    return response.json() as Promise<{ document: import('./types').ArgusDocumentSummary; created: boolean }>
  }

  return {
    getMeta: () => request('/api/v1/meta'),
    getPersonalisationOptions: () => request('/api/v1/personalisation/options'),
    getPersonalisationProfile: () => request('/api/v1/personalisation/profile'),
    savePersonalisationProfile: (profile: PersonalisationProfile) => send('/api/v1/personalisation/profile', 'PUT', profile),
    getWorldSummary: (year = '2016') => request(`/api/v1/world/summary${queryString({ year })}`),
    getRegionTrade: (metric = 'exp') => request(`/api/v1/regions/trade${queryString({ metric })}`),
    getRankings: (flow, year = '2016', region, vesselClass) => request(`/api/v1/trade/rankings${queryString({ flow, year, region, vesselClass })}`),
    getBalance: (iso3) => request(`/api/v1/countries/${encodeURIComponent(iso3)}/balance`),
    getImportOrigins: (iso3, year = '2016', units = 'n') => request(`/api/v1/countries/${encodeURIComponent(iso3)}/import-origins${queryString({ year, units })}`),
    getSeasonal: (iso3) => request(`/api/v1/countries/${encodeURIComponent(iso3)}/seasonal`),
    getVesselFlow: (iso3) => request(`/api/v1/countries/${encodeURIComponent(iso3)}/vessel-flow`),
    getTracker: (iso3) => request(`/api/v1/tracker/${encodeURIComponent(iso3)}`),
    getPrices: (query: PriceQuery = {}) => request(`/api/v1/prices${queryString({ series: query.series?.join(','), from: query.from, to: query.to, granularity: query.granularity ?? 'annual' })}`),
    getFreight: (type = 'all', region = 'all') => request(`/api/v1/freight/enquiries${queryString({ type, region })}`),
    getSignalFlows: (query) => request(`/api/v1/signal/flows${queryString({ flow: query.flow, country: query.country, from: query.from, to: query.to, vesselClass: query.vesselClass, horizon: query.horizon ?? 'Historic', level: query.level ?? 'country' })}`),
    getSignalVoyages: (query = {}) => request(`/api/v1/signal/voyages${queryString({ country: query.country, direction: query.direction, horizon: query.horizon, from: query.from, to: query.to, vesselClass: query.vesselClass, limit: query.limit ? String(query.limit) : undefined })}`),
    getSignalArrivals: (iso3, query = {}) => request(`/api/v1/signal/countries/${encodeURIComponent(iso3)}/arrivals${queryString({ from: query.from, to: query.to })}`),
    getFreightItems: (query = {}) => request(`/api/v1/freight/items${queryString({ stage: query.stage ?? 'all', packaging: query.packaging ?? 'all', region: query.region ?? 'all', from: query.from, to: query.to })}`),
    getFixtures: (query = {}) => request(`/api/v1/freight/fixtures${queryString({ from: query.from, to: query.to })}`),
    getVesselClasses: () => request('/api/v1/filters/vessel-classes'),
    getPorts: () => request('/api/v1/ports'),
    getArgusIntelligence: (query = {}) => request(`/api/v1/argus/intelligence${queryString({ kind: query.kind, country: query.country })}`),
    getArgusDocuments: (query = {}) => request(`/api/v1/admin/argus/documents${queryString({ search: query.search, status: query.status })}`),
    getArgusDocument: (id) => request(`/api/v1/admin/argus/documents/${encodeURIComponent(id)}`),
    getArgusDocumentContent: (id, download = false) => requestBlob(`/api/v1/admin/argus/documents/${encodeURIComponent(id)}/content${queryString({ download: download ? 'true' : undefined })}`),
    uploadArgusDocument: (file) => upload(file),
    reprocessArgusDocument: (id) => send(`/api/v1/admin/argus/documents/${encodeURIComponent(id)}/reprocess`, 'POST', {}),
    syncArgusMailbox: () => send('/api/v1/admin/argus/mailbox/sync', 'POST', {}),

    async streamBrief(body: BriefRequest, handlers: BriefHandlers) {
      const response = await fetcher(`${baseUrl}/api/v1/briefs`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify(body), signal: handlers.signal,
      })
      if (!response.ok) throw new ApiError(`Brief request failed (${response.status})`, response.status)
      if (!response.body) throw new ApiError('Brief response has no stream', 500)
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const events = buffer.split(/\r?\n\r?\n/)
        buffer = events.pop() ?? ''
        for (const event of events) {
          const data = event.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trim()).join('\n')
          if (!data) continue
          const payload = JSON.parse(data) as { delta?: string; recommendation?: string; generatedAt?: string; done?: boolean }
          if (payload.delta) handlers.onDelta(payload.delta)
          if (payload.done) handlers.onRecommendation(payload.recommendation ?? '', payload.generatedAt)
        }
      }
    },
  }
}
