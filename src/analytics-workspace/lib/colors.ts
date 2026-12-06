export const REGION_COLORS: Record<string, string> = {
  'West Asia': '#0969da',
  'Central Europe': '#8250df',
  Africa: '#bf8700',
  'Latin America': '#1a7f37',
  'E. Europe & C. Asia': '#cf222e',
  Oceania: '#1b7c83',
  'West Europe': '#57606a',
  'South Asia': '#bc4c00',
  'North America': '#0a3069',
  'East Asia': '#953800',
  Various: '#8c959f',
}

export const CHART_COLORS = ['#0969da', '#1a7f37', '#bf8700', '#8250df', '#1b7c83', '#cf222e', '#57606a', '#bc4c00', '#0a3069', '#953800', '#8c959f']

export const EXPORT_RAMP = ['#cfe2fa', '#0969da'] as const
export const IMPORT_RAMP = ['#d2f0d7', '#1a7f37'] as const

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  return [0, 2, 4].map((offset) => Number.parseInt(clean.slice(offset, offset + 2), 16)) as [number, number, number]
}

export function rampColor(value: number, max: number, ramp: readonly [string, string], exponent = 0.45): string {
  if (!Number.isFinite(value) || max <= 0) return ramp[0]
  const ratio = Math.min(1, Math.max(0, Math.pow(Math.abs(value) / max, exponent)))
  const start = hexToRgb(ramp[0])
  const end = hexToRgb(ramp[1])
  const rgb = start.map((channel, index) => Math.round(channel + (end[index] - channel) * ratio))
  return `rgb(${rgb.join(',')})`
}

export function regionColor(region: string): string {
  return REGION_COLORS[region] ?? '#59636e'
}

export const REGION_CENTRES: Record<string, { lat: number; lng: number }> = {
  'West Asia': { lat: 28, lng: 45 },
  'Central Europe': { lat: 50, lng: 18 },
  Africa: { lat: 4, lng: 20 },
  'Latin America': { lat: -15, lng: -65 },
  'E. Europe & C. Asia': { lat: 52, lng: 55 },
  Oceania: { lat: -25, lng: 140 },
  'West Europe': { lat: 49, lng: 4 },
  'South Asia': { lat: 23, lng: 78 },
  'North America': { lat: 42, lng: -100 },
  'East Asia': { lat: 35, lng: 115 },
  Various: { lat: 20, lng: 10 },
}
