export interface CountryRef {
  name: string
  displayName: string
  iso3: string | null
  region: string
}

export interface MetaResponse {
  years: string[]
  regions: string[]
  countries: CountryRef[]
}

export interface PersonalisationProfile {
  markets: string[]
  roles: string[]
  primaryObjective: string
  countries: string[]
  telexTags: string[]
  newsCategories: string[]
  completed: boolean
  skipped: boolean
  updatedAt?: string
}

export interface PersonalisationOption {
  id: string
  label: string
  description: string
}

export interface PersonalisationOptions {
  countries: CountryRef[]
  telexTags: PersonalisationOption[]
  newsCategories: PersonalisationOption[]
}

export interface PersonalisationProfileResponse {
  profile: PersonalisationProfile | null
  persistence: 'server' | 'browser'
}

export interface PageFilters {
  range: string
  from?: string
  to?: string
  region?: string
  countries: string[]
}

export interface VisibleMetric {
  label: string
  value: string
  detail?: string
  source?: string
}

export interface VisibleSeries {
  name: string
  labels: string[]
  values: Array<number | null>
  unit?: string
  source?: string
}

export interface VisibleTable {
  name: string
  columns: string[]
  rows: Array<Array<string | number | null>>
  source?: string
}

export interface PageBriefSnapshot {
  route: string
  pageTitle: string
  country?: string
  filters: PageFilters
  metrics: VisibleMetric[]
  series: VisibleSeries[]
  tables: VisibleTable[]
  notes: string[]
}

export interface WorldYear {
  year: string
  production: number
  exports: number
  imports: number
}

export interface WorldSummary {
  year: string
  production: number
  exports: number
  imports: number
  exportsPrevYear: number
  importsPrevYear: number
  seaborneBenchmark: number
  countriesTracked: number
  series: WorldYear[]
}

export interface RegionTrade {
  region: string
  values: Record<string, number>
}

export interface RankingRow {
  rank: number
  name: string
  displayName: string
  iso3: string | null
  region: string
  value: number
  avg3y: number | null
  deltaVsAvg: number | null
  sharePct: number
  voyages?: number | null
  avgCargoT?: number | null
  topVesselClass?: string | null
}

export interface RankingsResponse {
  flow: 'exp' | 'imp'
  year: string
  total: number
  max: number
  rows: RankingRow[]
  source?: string
  asOf?: string
}

export interface BalanceYear {
  year: string
  production: number
  exports: number
  imports: number
  consumption: number
  net: number
}

export interface BalanceResponse {
  country: CountryRef
  years: BalanceYear[]
  netStatus: 'net_exporter' | 'net_importer' | 'balanced'
  vs5yr: { importsPct: number | null; exportsPct: number | null }
}

export interface ImportOrigin {
  name: string
  iso3: string | null
  volume: number
  sharePct: number
}

export interface ImportOriginsResponse {
  units: '000 t N' | '000 t product'
  total: number
  origins: ImportOrigin[]
}

export interface SeasonalResponse {
  profilePct: number[]
  isDefaultProfile: boolean
  annualImports: Record<string, number>
}

export interface ShareItem { label: string; pct: number; amber?: boolean }

export interface VesselFlowResponse {
  source?: string
  asOf: string
  totalVolume: string
  currentVolume: string
  ureaShare: string
  vesselClass: string
  origins: ShareItem[]
  cargo: ShareItem[]
  vessels: ShareItem[]
  dischargePorts: ShareItem[]
  loadPorts: ShareItem[]
}

export interface TrackerResponse {
  source: string
  annual: Record<string, number>
  monthly: Record<string, Array<number | null>>
  seasonalPct: number[]
  latestMonth: string
  origins: Array<{ name: string; iso3: string | null; volume: number }>
}

export interface PriceSeries {
  name: string
  basis: 'fob' | 'cfr'
  values: Array<number | null>
}

export interface PricesResponse {
  source: string
  licence: string
  periods: string[]
  series: PriceSeries[]
}

export interface FreightEnquiry {
  id: string
  loadPort: string
  loadCountry: string
  dischargePort: string
  dischargeCountry: string
  qty: number
  qtyMin: number
  type: 'bulk' | 'bagged'
  vessel: string
  laycanFrom: string
  laycanTo: string
  account: string
}

export interface FreightResponse { asOf: string; enquiries: FreightEnquiry[] }

export interface Port {
  name: string
  country: string
  lat: number
  lng: number
  approx: boolean
}

export type SignalHorizon = 'Historic' | 'Current' | 'Future'
export type SignalHorizonFilter = SignalHorizon | 'all'
export type VesselClassName = string

export interface PortPoint {
  portId: number | null
  name: string
  unlocode: string | null
  iso3: string | null
  lat: number | null
  lng: number | null
}

export interface SignalFlow {
  originIso3: string | null
  destIso3: string | null
  origin: PortPoint | null
  dest: PortPoint | null
  tonnes: number
  voyages: number | null
  estimatedShare: number
}

export interface SignalCountryAggregate {
  iso3: string
  tonnes: number
  voyages: number
  avgCargoT: number
  topVesselClass: string | null
}

export interface SignalFlowsResponse {
  source: string
  asOf: string
  flows: SignalFlow[]
  byCountry: SignalCountryAggregate[]
}

export interface SignalFlowQuery {
  flow: 'exp' | 'imp'
  country?: string
  from?: string
  to?: string
  vesselClass?: string
  horizon?: SignalHorizonFilter
  level?: 'country' | 'port'
}

export interface Voyage {
  voyageId: string
  imo: number | null
  vesselName: string | null
  vesselClass: string | null
  deadweight: number | null
  horizon: SignalHorizon
  loadPort: PortPoint | null
  dischargePort: PortPoint | null
  loadSailingDate: string | null
  dischargeArrivalDate: string | null
  cargoType: string | null
  cargoGroup: string | null
  quantityT: number | null
  quantityEstimated: boolean
  charterer: string | null
  estimatedPosition: { lat: number; lng: number; progress: number } | null
  status?: string | null
}

export interface SignalVoyageQuery {
  country?: string
  direction?: 'inbound' | 'outbound'
  horizon?: SignalHorizon
  from?: string
  to?: string
  vesselClass?: string
  limit?: number
}

export interface SignalVoyagesResponse { source: string; asOf: string; voyages: Voyage[] }
export interface ArrivalMonth { month: string; tonnes: number; voyages: number | null; estimatedShare: number }
export interface SignalArrivalsResponse { source: string; asOf: string; months: ArrivalMonth[]; pipelineNext30dT: number | null }
export type FreightStage = 'enquiry' | 'lineup' | 'confirmed'
export type FreightPackaging = 'bulk' | 'bagged' | 'unknown'
export type FreightRegion = 'all' | 'med' | 'meg' | 'asia'

export interface FreightItem {
  id: string
  stage: FreightStage
  loadPort: PortPoint | null
  dischargePort: PortPoint | null
  qtyMin: number
  qtyMax: number
  packaging: FreightPackaging
  vesselClass: string | null
  vesselName: string | null
  laycanFrom: string | null
  laycanTo: string | null
  eta: string | null
  charterer: string | null
  rate: number | null
  rateType: string | null
  receivedAt: string | null
}

export interface FreightItemQuery { stage?: FreightStage | 'all'; packaging?: 'all' | 'bulk' | 'bagged'; region?: FreightRegion; from?: string; to?: string }
export interface FreightItemsResponse {
  source: string
  asOf: string
  items: FreightItem[]
  kpis: { count: number; tonnes: number; largest: FreightItem | null; peakLaycanWeek: string | null }
}
export interface FixturesResponse { source: string; asOf: string; fixtures: FreightItem[] }
export interface VesselClassOption { id: number | null; name: string }

export interface BriefRequest {
  country: string
  role?: 'trader' | 'buyer' | 'producer' | 'analyst' | 'default'
  markets?: string[]
  focus?: string[]
  profile?: PersonalisationProfile
  filters?: PageFilters
  page?: Omit<PageBriefSnapshot, 'filters'>
  capturedAt?: string
}

export interface BriefHandlers {
  onDelta: (delta: string) => void
  onRecommendation: (recommendation: string, generatedAt?: string) => void
  signal?: AbortSignal
}

export interface PriceQuery {
  series?: string[]
  from?: string
  to?: string
  granularity?: 'annual' | 'monthly' | 'weekly'
}

export type ArgusStatus = 'received' | 'processing' | 'processed' | 'needs_review' | 'failed'

export interface ArgusDocumentSummary {
  id: string
  filename: string
  byteSize: number
  messageId: string | null
  sender: string | null
  subject: string | null
  issue: string | null
  publicationDate: string | null
  title: string | null
  pageCount: number | null
  status: ArgusStatus
  published: boolean
  observationCount: number
  articleCount: number
  warnings: string[]
  validationNotes: string[]
  error: string | null
  receivedAt: string | null
  processedAt: string | null
  licence: string
}

export interface ArgusObservation {
  key: string
  kind: 'price' | 'freight' | 'lineup' | 'lineup_total'
  documentId: string
  issue: string
  publicationDate: string
  source: 'Argus Nitrogen'
  page: number
  product?: string | null
  country?: string | null
  frequency?: 'daily' | 'weekly'
  market?: string
  basis?: string | null
  unit?: string
  current?: string
  currentLow?: number
  currentHigh?: number
  previous?: string
  previousLow?: number
  previousHigh?: number
  change?: string | null
  loading?: string
  destination?: string
  tonnageKt?: number
  rateLow?: number
  rateHigh?: number
  vessel?: string
  quantityKt?: number
  origin?: string
  dischargePort?: string
  status?: string
  etb?: string
  period?: string
}

export interface ArgusArticle {
  key: string
  kind: 'article'
  title: string
  section: string
  body: string
  page: number
  country: string | null
  source: 'Argus Nitrogen'
  documentId: string
  issue: string
  publicationDate: string
}

export interface ArgusIntelligenceResponse {
  source: 'Argus Nitrogen'
  asOf: string | null
  licence: string
  documents: ArgusDocumentSummary[]
  observations: ArgusObservation[]
  articles: ArgusArticle[]
  lineupTotals: ArgusObservation[]
}

export interface ArgusAuditEvent {
  id: number
  action: string
  actor: string
  detail: Record<string, unknown>
  createdAt: string
}

export interface ArgusDocumentDetail extends ArgusDocumentSummary {
  observations: ArgusObservation[]
  articles: ArgusArticle[]
  audit: ArgusAuditEvent[]
}

export interface ArgusDocumentListResponse {
  documents: ArgusDocumentSummary[]
  count: number
  mailbox: { enabled: boolean; configured: boolean; folder: string }
}

export interface ArgusMailboxResult {
  messages: number
  imported: number
  duplicates: number
  rejected: number
  errors: string[]
}

export interface AnalyticsApi {
  getMeta(): Promise<MetaResponse>
  getPersonalisationOptions(): Promise<PersonalisationOptions>
  getPersonalisationProfile(): Promise<PersonalisationProfileResponse>
  savePersonalisationProfile(profile: PersonalisationProfile): Promise<PersonalisationProfileResponse>
  getWorldSummary(year?: string): Promise<WorldSummary>
  getRegionTrade(metric?: 'prod' | 'exp' | 'imp'): Promise<RegionTrade[]>
  getRankings(flow: 'exp' | 'imp', year?: string, region?: string, vesselClass?: string): Promise<RankingsResponse>
  getBalance(iso3: string): Promise<BalanceResponse>
  getImportOrigins(iso3: string, year?: string, units?: 'n' | 'product'): Promise<ImportOriginsResponse>
  getSeasonal(iso3: string): Promise<SeasonalResponse>
  getVesselFlow(iso3: string): Promise<VesselFlowResponse>
  getTracker(iso3: string): Promise<TrackerResponse>
  getPrices(query?: PriceQuery): Promise<PricesResponse>
  getFreight(type?: 'all' | 'bulk' | 'bagged', region?: FreightRegion): Promise<FreightResponse>
  getSignalFlows(query: SignalFlowQuery): Promise<SignalFlowsResponse>
  getSignalVoyages(query?: SignalVoyageQuery): Promise<SignalVoyagesResponse>
  getSignalArrivals(iso3: string, query?: { from?: string; to?: string }): Promise<SignalArrivalsResponse>
  getFreightItems(query?: FreightItemQuery): Promise<FreightItemsResponse>
  getFixtures(query?: { from?: string; to?: string }): Promise<FixturesResponse>
  getVesselClasses(): Promise<VesselClassOption[]>
  getPorts(): Promise<Port[]>
  getArgusIntelligence(query?: { kind?: 'price' | 'freight' | 'lineup' | 'lineup_total' | 'article'; country?: string }): Promise<ArgusIntelligenceResponse>
  getArgusDocuments(query?: { search?: string; status?: ArgusStatus }): Promise<ArgusDocumentListResponse>
  getArgusDocument(id: string): Promise<ArgusDocumentDetail>
  getArgusDocumentContent(id: string, download?: boolean): Promise<Blob>
  uploadArgusDocument(file: File): Promise<{ document: ArgusDocumentSummary; created: boolean }>
  reprocessArgusDocument(id: string): Promise<{ document: ArgusDocumentSummary }>
  syncArgusMailbox(): Promise<{ result: ArgusMailboxResult; documents: ArgusDocumentSummary[] }>
  streamBrief(request: BriefRequest, handlers: BriefHandlers): Promise<void>
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}
