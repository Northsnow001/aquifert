import type { FreightItem, FreightStage, SignalHorizon, Voyage } from '@/analytics-workspace/api/types'

export interface GlobeCountryDatum {
  iso3: string
  name: string
  displayName: string
  region: string
  value: number
  rank?: number
  sharePct?: number
  deltaVsAvg?: number | null
}

export interface GlobeSelection {
  iso3?: string
  region?: string
  enquiryId?: string
}

export interface TradeArc {
  id: string
  fromIso3?: string
  toIso3?: string
  startLat?: number
  startLng?: number
  endLat?: number
  endLng?: number
  value: number
  color: string
  label: string
  horizon?: SignalHorizon
  vesselClass?: string | null
  stage?: FreightStage
}

export interface GlobePoint {
  id: string
  name: string
  lat: number
  lng: number
  value: number
  color: string
  label: string
  kind?: 'port' | 'vessel'
  progress?: number
}

export type GlobeMode = 'export' | 'import' | 'net' | 'freight' | 'tracker'

export interface TradeGlobeProps {
  data: GlobeCountryDatum[]
  mode: GlobeMode
  selection?: GlobeSelection
  arcs?: TradeArc[]
  points?: GlobePoint[]
  units?: string
  height?: number
  onCountrySelect?: (iso3: string, displayName: string) => void
  onArcSelect?: (id: string) => void
  onClearSelection?: () => void
  className?: string
  voyageFlows?: Voyage[]
  vesselPositions?: Voyage[]
  freightItems?: FreightItem[]
  period?: string
  vesselClass?: string
  stage?: FreightStage | 'all'
  showHorizonControls?: boolean
}
