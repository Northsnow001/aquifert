import { MONTHS, average, sum } from '@/analytics-workspace/lib/format'
import type {
  AnalyticsApi, BalanceYear, BriefRequest, BriefHandlers, CountryRef,
  FreightEnquiry, FreightItem, FreightItemsResponse, Port,
  PriceQuery, RankingRow, SignalFlowsResponse, VesselClassOption, VesselFlowResponse,
  PersonalisationOption,
} from './types'
import { ApiError } from './types'
import { contextualBrief } from '@/analytics-workspace/lib/personalisation'

interface TradeYear { prod: number; exp: number; imp: number; con?: number }
interface TradeCountry {
  region: string
  prod: Record<string, number>
  exp: Record<string, number>
  imp: Record<string, number>
  con: Record<string, number>
}
interface TradeDataset {
  units: string
  years: string[]
  world: Record<string, TradeYear>
  regions: Record<string, Record<string, TradeYear>>
  countries: Record<string, TradeCountry>
}
interface IsoDataset {
  countries: Record<string, string | null>
  aliases: Record<string, string>
  display_name_overrides: Record<string, string>
}
interface OriginDataset { byCountry: Record<string, Array<{ name: string; vol: number }>> }
interface SeasonalDataset { profiles: Record<string, number[]> }
interface TrackerDataset {
  source: string
  annual: Record<string, number>
  monthly: Record<string, Array<number | null>>
  byYear: Record<string, number[]>
  seasonalPct: number[]
  origins2026: Array<{ name: string; vol: number }>
}
interface PriceDataset {
  source: string
  years: number[]
  series: Record<string, Array<number | null>>
}
interface VesselDataset {
  asOf: string
  byCountry: Record<string, {
    totalVol: string; currentVol: string; ureaShare: string; vesselClass: string
    origins: VesselFlowResponse['origins']; cargo: VesselFlowResponse['cargo']
    vessels: VesselFlowResponse['vessels']; dischargePorts: VesselFlowResponse['dischargePorts']
    loadPorts: VesselFlowResponse['loadPorts']
  }>
}
interface FreightDataset {
  asOf: string
  enquiries: Array<Omit<FreightEnquiry, 'id' | 'laycanFrom' | 'laycanTo' | 'loadPort' | 'dischargePort'> & {
    load: string; disch: string; dischCountry: string; laycanFrom: string; laycanTo: string
  }>
}
interface PortDataset { ports: Record<string, Omit<Port, 'name' | 'approx'> & { approx?: boolean }> }
interface ArgusDataset {
  document: import('./types').ArgusDocumentSummary
  observations: import('./types').ArgusObservation[]
  articles: import('./types').ArgusArticle[]
  lineupTotals: import('./types').ArgusObservation[]
}
type Fetcher = typeof fetch
const wait = (ms: number) => ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()

export function createMockAdapter(fetcher: Fetcher = fetch, delayMs = 90): AnalyticsApi {
  const cache = new Map<string, Promise<unknown>>()
  const load = <T,>(name: string): Promise<T> => {
    if (!cache.has(name)) {
      cache.set(name, fetcher(`/aq-analytics/data/${name}.json`).then(async (response) => {
        if (!response.ok) throw new ApiError(`Unable to load mock data: ${name}`, response.status)
        return response.json() as Promise<T>
      }))
    }
    return cache.get(name) as Promise<T>
  }
  const ready = () => wait(delayMs)
  const isoForName = (name: string, iso: IsoDataset): string | null => {
    if (iso.aliases[name]) return iso.aliases[name]
    if (iso.countries[name] !== undefined) return iso.countries[name]
    const entry = Object.entries(iso.countries).find(([key]) => key.toLowerCase() === name.toLowerCase())
    return entry?.[1] ?? null
  }
  const displayName = (name: string, iso: IsoDataset) => iso.display_name_overrides[name] ?? name
  const countryRef = (name: string, trade: TradeDataset, iso: IsoDataset): CountryRef => ({
    name, displayName: displayName(name, iso), iso3: isoForName(name, iso), region: trade.countries[name]?.region ?? 'Various',
  })
  const refsForIso = async (iso3: string) => {
    const [trade, iso] = await Promise.all([load<TradeDataset>('trade_2010_2016'), load<IsoDataset>('country_iso_map')])
    const refs = Object.keys(trade.countries).filter((name) => isoForName(name, iso) === iso3).map((name) => countryRef(name, trade, iso))
    if (!refs.length) throw new ApiError(`Country not found: ${iso3}`, 404)
    return { trade, iso, refs }
  }
  const countryNameForIso = async (iso3: string) => (await refsForIso(iso3)).refs[0].name
  const percentage = (value: number, previous: number) => previous === 0 ? (value === 0 ? 0 : 100) : ((value - previous) / Math.abs(previous)) * 100

  return {
    async getMeta() {
      const [trade, iso] = await Promise.all([load<TradeDataset>('trade_2010_2016'), load<IsoDataset>('country_iso_map')])
      await ready()
      return {
        years: trade.years,
        regions: Object.keys(trade.regions).filter((region) => region !== 'Various'),
        countries: Object.keys(trade.countries).map((name) => countryRef(name, trade, iso)),
      }
    },

    async getPersonalisationOptions() {
      const [trade, iso] = await Promise.all([load<TradeDataset>('trade_2010_2016'), load<IsoDataset>('country_iso_map')])
      await ready()
      const option = (id: string, label: string, description: string): PersonalisationOption => ({ id, label, description })
      return {
        countries: Object.keys(trade.countries).map((name) => countryRef(name, trade, iso)),
        telexTags: [
          option('urea', 'Urea', 'Urea supply, demand, trade and price coverage.'),
          option('fertiliser-flows', 'Fertiliser cargo flows', 'Vessel-tracked fertiliser cargo observations.'),
          option('vessel-arrivals', 'Vessel arrivals', 'Historic and current arrival coverage.'),
          option('freight-enquiries', 'Freight enquiries', 'Published urea freight requirements and laycans.'),
          option('port-lineups', 'Port lineups', 'Port-call and lineup coverage when supplied.'),
          option('fixtures-rates', 'Fixtures and rates', 'Fixture and rate coverage when supplied.'),
        ],
        newsCategories: [
          option('official-trade', 'Official trade statistics', 'IFA official production and trade datasets.'),
          option('customs-imports', 'Customs imports', 'Published TurkStat customs tracking.'),
          option('vessel-tracked', 'Vessel-tracked flows', 'Signal Ocean voyage and cargo intelligence.'),
          option('freight-market', 'Freight market', 'Signal freight enquiries, lineups and fixtures.'),
          option('benchmark-prices', 'Benchmark prices', 'Licensed CRU annual benchmark series.'),
        ],
      }
    },

    async getPersonalisationProfile() {
      await ready()
      return { profile: null, persistence: 'browser' as const }
    },

    async savePersonalisationProfile(profile) {
      await ready()
      return { profile, persistence: 'browser' as const }
    },

    async getWorldSummary(year = '2016') {
      const trade = await load<TradeDataset>('trade_2010_2016')
      const current = trade.world[year]
      if (!current) throw new ApiError(`No world data for ${year}`, 404)
      const index = trade.years.indexOf(year)
      const previousYear = trade.years[Math.max(0, index - 1)]
      const previous = trade.world[previousYear]
      await ready()
      return {
        year, production: current.prod, exports: current.exp, imports: current.imp,
        exportsPrevYear: previous.exp, importsPrevYear: previous.imp,
        seaborneBenchmark: 60000, countriesTracked: Object.keys(trade.countries).length,
        series: trade.years.map((item) => ({ year: item, production: trade.world[item].prod, exports: trade.world[item].exp, imports: trade.world[item].imp })),
      }
    },

    async getRegionTrade(metric = 'exp') {
      const trade = await load<TradeDataset>('trade_2010_2016')
      await ready()
      return Object.entries(trade.regions).map(([region, years]) => ({
        region,
        values: Object.fromEntries(trade.years.map((year) => [year, years[year][metric]])),
      }))
    },

    async getRankings(flow, year = '2016', region) {
      if (year === 'last12' || ['2024', '2025', '2026'].includes(year)) {
        const signal = await load<SignalFlowsResponse>('signal_mock/flows_imp_TUR')
        await ready()
        return { flow, year, total: 0, max: 0, rows: [], source: signal.source, asOf: signal.asOf }
      }
      const [trade, iso] = await Promise.all([load<TradeDataset>('trade_2010_2016'), load<IsoDataset>('country_iso_map')])
      if (!trade.world[year]) throw new ApiError(`No ranking data for ${year}`, 404)
      const yearIndex = trade.years.indexOf(year)
      const averageYears = trade.years.slice(Math.max(0, yearIndex - 3), yearIndex)
      const allRows = Object.entries(trade.countries).map(([name, country]) => {
        const value = country[flow][year] ?? 0
        const previous = averageYears.length ? averageYears.map((item) => country[flow][item] ?? 0) : [value]
        const avg3y = average(previous)
        return { name, region: country.region, value, avg3y, iso3: isoForName(name, iso) }
      }).filter((row) => !region || row.region === region)
      allRows.sort((a, b) => b.value - a.value)
      const total = trade.world[year][flow]
      const rows: RankingRow[] = allRows.map((row, index) => ({
        rank: index + 1, name: row.name, displayName: displayName(row.name, iso), iso3: row.iso3,
        region: row.region, value: row.value, avg3y: row.avg3y,
        deltaVsAvg: percentage(row.value, row.avg3y), sharePct: total ? row.value / total * 100 : 0,
      }))
      await ready()
      return { flow, year, total, max: rows[0]?.value ?? 0, rows }
    },

    async getBalance(iso3) {
      const { trade, refs } = await refsForIso(iso3)
      const years: BalanceYear[] = trade.years.map((year) => {
        const totals = refs.reduce((acc, ref) => {
          const country = trade.countries[ref.name]
          acc.production += country.prod[year] ?? 0
          acc.exports += country.exp[year] ?? 0
          acc.imports += country.imp[year] ?? 0
          acc.consumption += country.con[year] ?? 0
          return acc
        }, { production: 0, exports: 0, imports: 0, consumption: 0 })
        return { year, ...totals, net: totals.exports - totals.imports }
      })
      const latest = years.at(-1)!
      const previousFive = years.slice(-6, -1)
      const importAverage = average(previousFive.map((item) => item.imports))
      const exportAverage = average(previousFive.map((item) => item.exports))
      const primary = refs[0]
      await ready()
      return {
        country: refs.length > 1 ? { ...primary, displayName: refs.map((ref) => ref.displayName).join(' + ') } : primary,
        years,
        netStatus: latest.net > 0 ? 'net_exporter' : latest.net < 0 ? 'net_importer' : 'balanced',
        vs5yr: {
          importsPct: importAverage ? percentage(latest.imports, importAverage) : null,
          exportsPct: exportAverage ? percentage(latest.exports, exportAverage) : null,
        },
      }
    },

    async getImportOrigins(iso3, year = '2016', units = 'n') {
      if (year !== '2016') throw new ApiError('Bilateral origins are available for 2016 only', 404)
      const [{ refs, iso }, dataset] = await Promise.all([refsForIso(iso3), load<OriginDataset>('import_origins_2016')])
      const match = Object.entries(dataset.byCountry).find(([name]) => isoForName(name, iso) === iso3 || refs.some((ref) => ref.name === name))
      if (!match) throw new ApiError(`No import-origin coverage for ${iso3}`, 404)
      const divisor = units === 'product' ? 0.46 : 1
      const origins = match[1].map((origin) => ({
        name: displayName(origin.name, iso), iso3: isoForName(origin.name, iso), volume: origin.vol / divisor, sharePct: 0,
      }))
      const total = sum(origins.map((origin) => origin.volume))
      origins.forEach((origin) => { origin.sharePct = total ? origin.volume / total * 100 : 0 })
      await ready()
      return { units: units === 'product' ? '000 t product' : '000 t N', total, origins }
    },

    async getSeasonal(iso3) {
      const [{ refs }, seasonal] = await Promise.all([refsForIso(iso3), load<SeasonalDataset>('seasonal_profiles')])
      const profileName = refs.map((ref) => ref.name).find((name) => seasonal.profiles[name])
      const annualImports: Record<string, number> = {}
      const trade = await load<TradeDataset>('trade_2010_2016')
      trade.years.forEach((year) => {
        annualImports[year] = sum(refs.map((ref) => trade.countries[ref.name].imp[year]))
      })
      await ready()
      return { profilePct: seasonal.profiles[profileName ?? 'default'], isDefaultProfile: !profileName, annualImports }
    },

    async getVesselFlow(iso3) {
      const [name, dataset] = await Promise.all([countryNameForIso(iso3), load<VesselDataset>('vessel_flow')])
      const entry = Object.entries(dataset.byCountry).find(([country]) => country === name || (iso3 === 'TUR' && country === 'Turkey'))?.[1]
      if (!entry) throw new ApiError(`No vessel-flow coverage for ${iso3}`, 404)
      await ready()
      return {
        asOf: dataset.asOf, source: 'Signal Ocean', totalVolume: entry.totalVol, currentVolume: entry.currentVol,
        ureaShare: entry.ureaShare, vesselClass: entry.vesselClass, origins: entry.origins,
        cargo: entry.cargo, vessels: entry.vessels, dischargePorts: entry.dischargePorts, loadPorts: entry.loadPorts,
      }
    },

    async getTracker(iso3) {
      if (iso3 !== 'TUR') throw new ApiError(`No monthly customs tracker for ${iso3}`, 404)
      const [dataset, iso] = await Promise.all([load<TrackerDataset>('market_tracker_turkey'), load<IsoDataset>('country_iso_map')])
      await ready()
      return {
        source: dataset.source, annual: dataset.annual,
        monthly: { ...dataset.byYear, ...dataset.monthly }, seasonalPct: dataset.seasonalPct,
        latestMonth: '2026-09',
        origins: dataset.origins2026.map((origin) => ({ name: origin.name, iso3: isoForName(origin.name, iso), volume: origin.vol })),
      }
    },

    async getPrices(query: PriceQuery = {}) {
      if (query.granularity && query.granularity !== 'annual') throw new ApiError('The supplied mock prices support annual granularity only', 400)
      const dataset = await load<PriceDataset>('prices_annual')
      const from = query.from?.length === 4 ? `${query.from}-01-01` : query.from
      const to = query.to?.length === 4 ? `${query.to}-12-31` : query.to
      const indexes = dataset.years.map((year, index) => ({ year: String(year), index })).filter(({ year }) => (!from || `${year}-12-31` >= from) && (!to || `${year}-01-01` <= to))
      const names = query.series?.length ? query.series : Object.keys(dataset.series)
      await ready()
      return {
        source: dataset.source, licence: 'Licensed data, internal use only', periods: indexes.map(({ year }) => year),
        series: names.filter((name) => dataset.series[name]).map((name) => ({
          name, basis: name.endsWith('fob') ? 'fob' : 'cfr', values: indexes.map(({ index }) => dataset.series[name][index]),
        })),
      }
    },

    async getFreight(type = 'all', region = 'all') {
      const dataset = await load<FreightDataset>('freight_enquiries')
      const year = dataset.asOf.slice(0, 4)
      const regionCountries = {
        med: ['Egypt', 'Algeria', 'Georgia', 'Italy', 'Turkey', 'Sudan', 'Lithuania', 'Poland'],
        meg: ['Oman', 'Qatar', 'Saudi Arabia', 'UAE', 'Bahrain', 'Kuwait'],
        asia: ['India', 'China', 'Indonesia', 'Philippines', 'Malaysia', 'Vietnam', 'Thailand'],
      }
      const enquiries = dataset.enquiries.map((item, index): FreightEnquiry => ({
        id: `FRQ-${String(index + 1).padStart(3, '0')}`, loadPort: item.load, loadCountry: item.loadCountry,
        dischargePort: item.disch, dischargeCountry: item.dischCountry, qty: item.qty, qtyMin: item.qtyMin,
        type: item.type, vessel: item.vessel, account: item.account,
        laycanFrom: `${year}-${String(MONTHS.findIndex((month) => month.toLowerCase() === item.laycanFrom.split(' ')[1].toLowerCase()) + 1).padStart(2, '0')}-${item.laycanFrom.split(' ')[0].padStart(2, '0')}`,
        laycanTo: `${year}-${String(MONTHS.findIndex((month) => month.toLowerCase() === item.laycanTo.split(' ')[1].toLowerCase()) + 1).padStart(2, '0')}-${item.laycanTo.split(' ')[0].padStart(2, '0')}`,
      })).filter((item) => {
        if (type !== 'all' && item.type !== type) return false
        if (region === 'all') return true
        return [item.loadCountry, item.dischargeCountry].some((country) => regionCountries[region].includes(country))
      })
      await ready()
      return { asOf: dataset.asOf, enquiries }
    },

    async getSignalFlows(query) {
      const dataset = await load<SignalFlowsResponse>('signal_mock/flows_imp_TUR')
      await ready()
      const covered = query.flow === 'imp' && query.country?.toUpperCase() === 'TUR' &&
        (!query.horizon || query.horizon === 'Historic' || query.horizon === 'all') && !query.vesselClass
      return { source: dataset.source, asOf: dataset.asOf, flows: covered ? dataset.flows : [], byCountry: covered ? dataset.byCountry : [] }
    },

    async getSignalVoyages() {
      const dataset = await load<SignalFlowsResponse>('signal_mock/flows_imp_TUR')
      await ready()
      return { source: dataset.source, asOf: dataset.asOf, voyages: [] }
    },

    async getSignalArrivals(iso3, query = {}) {
      const dataset = await load<SignalFlowsResponse>('signal_mock/flows_imp_TUR')
      if (iso3.toUpperCase() !== 'TUR') {
        await ready()
        return { source: dataset.source, asOf: dataset.asOf, months: [], pipelineNext30dT: null }
      }
      const arrivals = await load<import('./types').SignalArrivalsResponse>('signal_mock/arrivals_TUR')
      await ready()
      return {
        source: arrivals.source, asOf: arrivals.asOf, pipelineNext30dT: arrivals.pipelineNext30dT,
        months: arrivals.months.filter((item) => (!query.from || item.month >= query.from.slice(0, 7)) && (!query.to || item.month <= query.to.slice(0, 7))),
      }
    },

    async getFreightItems(query = {}) {
      const dataset = await load<Omit<FreightItemsResponse, 'kpis'>>('signal_mock/freight_items')
      const regions: Record<string, string[]> = {
        med: ['EGY', 'DZA', 'GEO', 'ITA', 'TUR', 'SDN', 'LTU', 'POL'],
        meg: ['OMN', 'QAT', 'SAU', 'ARE', 'BHR', 'KWT'],
        asia: ['IND', 'CHN', 'IDN', 'PHL', 'MYS', 'VNM', 'THA'],
      }
      const items = dataset.items.filter((item) => {
        if (query.stage && query.stage !== 'all' && item.stage !== query.stage) return false
        if (query.packaging && query.packaging !== 'all' && item.packaging !== query.packaging) return false
        if (query.from && (!item.laycanFrom || item.laycanFrom < query.from)) return false
        if (query.to && (!item.laycanFrom || item.laycanFrom > query.to)) return false
        if (query.region && query.region !== 'all') {
          const countries = [item.loadPort?.iso3, item.dischargePort?.iso3]
          if (!countries.some((iso3) => iso3 && regions[query.region!].includes(iso3))) return false
        }
        return true
      })
      const tonnes = items.reduce((total, item) => total + (item.qtyMin + item.qtyMax) / 2, 0)
      const largest = items.reduce<FreightItem | null>((current, item) => !current || item.qtyMax > current.qtyMax ? item : current, null)
      const weeks = new Map<string, number>()
      items.forEach((item) => {
        if (!item.laycanFrom) return
        const date = new Date(`${item.laycanFrom}T00:00:00Z`)
        const day = date.getUTCDay()
        date.setUTCDate(date.getUTCDate() + (day === 0 ? -6 : 1 - day))
        const week = date.toISOString().slice(0, 10)
        weeks.set(week, (weeks.get(week) ?? 0) + 1)
      })
      const peakLaycanWeek = [...weeks.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null
      await ready()
      return { source: dataset.source, asOf: dataset.asOf, items, kpis: { count: items.length, tonnes, largest, peakLaycanWeek } }
    },

    async getFixtures() {
      const dataset = await load<Omit<FreightItemsResponse, 'kpis'>>('signal_mock/freight_items')
      await ready()
      return { source: dataset.source, asOf: dataset.asOf, fixtures: [] }
    },

    async getVesselClasses() {
      const dataset = await load<{ vesselClasses: VesselClassOption[] }>('signal_mock/vessel_classes')
      await ready()
      return dataset.vesselClasses
    },

    async getPorts() {
      const dataset = await load<PortDataset>('ports')
      await ready()
      return Object.entries(dataset.ports).map(([name, port]) => ({ name, country: port.country, lat: port.lat, lng: port.lng, approx: port.approx ?? false }))
    },

    async getArgusIntelligence(query = {}) {
      const dataset = await load<ArgusDataset>('argus')
      await ready()
      const matches = (kind: string, country: string | null | undefined) => (!query.kind || query.kind === kind) && (!query.country || country?.toLowerCase() === query.country.toLowerCase())
      return {
        source: 'Argus Nitrogen' as const, asOf: dataset.document.publicationDate,
        licence: dataset.document.licence, documents: [dataset.document],
        observations: dataset.observations.filter((item) => matches(item.kind, item.country)),
        articles: dataset.articles.filter((item) => matches('article', item.country)),
        lineupTotals: dataset.lineupTotals.filter((item) => matches('lineup_total', item.country)),
      }
    },

    async getArgusDocuments(query = {}) {
      const dataset = await load<ArgusDataset>('argus')
      await ready()
      const needle = query.search?.toLowerCase()
      const documents = [dataset.document].filter((document) => (!query.status || document.status === query.status) && (!needle || [document.filename, document.issue, document.title].some((value) => value?.toLowerCase().includes(needle))))
      return { documents, count: documents.length, mailbox: { enabled: false, configured: false, folder: 'INBOX' } }
    },

    async getArgusDocument(id) {
      const dataset = await load<ArgusDataset>('argus')
      if (id !== dataset.document.id) throw new ApiError('Argus document not found', 404)
      await ready()
      return { ...dataset.document, observations: [...dataset.observations, ...dataset.lineupTotals], articles: dataset.articles, audit: [] }
    },

    async getArgusDocumentContent(id) {
      const dataset = await load<ArgusDataset>('argus')
      if (id !== dataset.document.id) throw new ApiError('Argus document not found', 404)
      const response = await fetcher('/argus/argus-nitrogen-26-239.pdf')
      if (!response.ok) throw new ApiError('Unable to load the supplied Argus PDF', response.status)
      return response.blob()
    },

    async uploadArgusDocument() {
      throw new ApiError('PDF upload requires the live FastAPI backend; mock mode does not claim to parse new files', 501)
    },

    async reprocessArgusDocument() {
      throw new ApiError('Reprocessing requires the live FastAPI backend', 501)
    },

    async syncArgusMailbox() {
      throw new ApiError('Mailbox sync requires server-side IMAP credentials and the live FastAPI backend', 503)
    },

    async streamBrief(request: BriefRequest, handlers: BriefHandlers) {
      const generated = contextualBrief(request)
      const words = generated.text.split(/(\s+)/)
      for (const word of words) {
        if (handlers.signal?.aborted) return
        handlers.onDelta(word)
        await wait(delayMs ? 8 : 0)
      }
      if (!handlers.signal?.aborted) handlers.onRecommendation(generated.recommendation, new Date().toISOString())
    },
  }
}
