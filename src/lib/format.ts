const full = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
export function silver(n: number, compact = false) {
  return Number.isFinite(n) ? (compact ? short : full).format(n) : '—'
}
export function countdown(ms: number, includeHours = true) {
  const sec = Math.max(0, Math.ceil(ms / 1000))
  const parts = [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60]
  if (!includeHours && !parts[0]) parts.shift()
  return parts.map((s) => String(s).padStart(2, '0')).join(':')
}
export function duration(ms: number) {
  if (ms <= 0) return 'Ended'
  const m = Math.ceil(ms / 60000)
  if (m >= 24 * 60) return Math.floor(m / 1440) + 'd ' + Math.floor((m % 1440) / 60) + 'h'
  return (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + (m % 60) + 'm'
}
export function shortDate(value: string | number | Date, withYear = false) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
}
