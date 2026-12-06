export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

export function fmt(value: number | null | undefined, maximumFractionDigits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('en-GB', { maximumFractionDigits }).format(value)
}

export function fmtInteger(value: number | null | undefined): string {
  return fmt(value, 0)
}

export function fmtCompact(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const absolute = Math.abs(value)
  if (absolute >= 1_000_000_000) return `${fmt(value / 1_000_000_000, digits)}bn`
  if (absolute >= 1_000_000) return `${fmt(value / 1_000_000, digits)}M`
  if (absolute >= 1_000) return `${fmt(value / 1_000, digits)}K`
  return fmt(value, digits)
}

export function fmtPct(value: number | null | undefined, digits = 1, signed = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const sign = signed && value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}

export function fmtProductFromThousands(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return `${fmt(value * 1000, 0)} t`
}

export function pctChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null
  return ((current - previous) / Math.abs(previous)) * 100
}

export function sum(values: Array<number | null | undefined>): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0)
}

export function average(values: number[]): number {
  return values.length ? sum(values) / values.length : 0
}

export function cumulative(values: Array<number | null>): Array<number | null> {
  let running = 0
  return values.map((value) => {
    if (value === null) return null
    running += value
    return running
  })
}

export function displayDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date)
}

export function displayDateShort(value: string): string {
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
}
