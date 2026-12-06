import type { Feature, Geometry } from 'geojson'

export type CountryFeature = Feature<Geometry, Record<string, unknown>>

export function featureIso(feature: CountryFeature): string {
  const properties = feature.properties
  const primary = properties.ISO_A3
  const fallback = properties.ADM0_A3
  return String(primary && primary !== '-99' ? primary : fallback ?? '')
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]!)
}
