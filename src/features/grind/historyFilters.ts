import { spotIndex } from './catalog'
import { normalizedItem } from './dropModel'
import { channels, totals, type Session } from './session'

export const historyFilterKeys = [
  'netMin',
  'netMax',
  'minutesMin',
  'minutesMax',
  'loot',
  'channel',
  'quantityMin',
  'quantityMax',
] as const
const powers: Record<string, number> = { k: 3, m: 6, b: 9, t: 12 }

/** Accept compact silver sums exactly, including losses. Reject fractional silver,
 * exponential notation and malformed thousands separators. */
export function silverBound(raw: string) {
  const clean = raw.trim().toLowerCase().replace(/^−/, '-')
  if (!clean) return undefined
  if (clean.length > 32) return null
  const match = clean.match(/^([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*([kmbt]?)$/)
  if (!match) return null
  const [, sign, whole, frac = '', suffix] = match
  const digits = powers[suffix] ?? 0
  if (/[1-9]/.test(frac.slice(digits))) return null
  const n = Number(sign + whole.replaceAll(',', '') + frac.slice(0, digits).padEnd(digits, '0'))
  return Number.isSafeInteger(n) && Math.abs(n) <= 100_000_000_000_000 ? n : null
}

function positiveBound(raw: string, duration = false) {
  const value = raw.trim()
  if (!value) return undefined
  const n = Number(value)
  if (value.length > 20 || !(duration ? /^(?:\d+(?:\.\d*)?|\.\d+)$/ : /^\d+$/).test(value)) return null
  if (duration) {
    if (n > 10080) return null
    const seconds = n * 60
    // Decimal minute inputs like 2.05 can fall just short of an exact second.
    return Math.abs(Math.round(seconds) - seconds) < 1e-8 ? Math.round(seconds) : seconds
  }
  return Number.isSafeInteger(n) && n <= 8_100_000_000 ? n : null
}

export function historyFilters(query: URLSearchParams) {
  const get = (k: string) => query.get(k)?.trim() ?? ''
  const netMin = silverBound(get('netMin')),
    netMax = silverBound(get('netMax'))
  const secondsMin = positiveBound(get('minutesMin'), true),
    secondsMax = positiveBound(get('minutesMax'), true)
  const quantityMin = positiveBound(get('quantityMin')),
    quantityMax = positiveBound(get('quantityMax'))
  const loot = normalizedItem(get('loot')),
    channel = get('channel')
  const catalogId = /^[1-9]\d{0,8}$/.test(loot) ? Number(loot) : 0
  const count = historyFilterKeys.filter((k) => get(k)).length
  function problem() {
    if (netMin === null || netMax === null) return 'Enter whole silver, such as −5000000 or 1.5B.'
    if (secondsMin === null || secondsMax === null) return 'Enter minutes between 0 and 10,080.'
    if (quantityMin === null || quantityMax === null) return 'Use whole quantities from 0 to 8,100,000,000.'
    if (loot.length > 96) return 'Use an item name with up to 96 characters.'
    if (channel && channel !== 'trash' && !Object.hasOwn(channels, channel)) return 'Choose a valid item treatment.'
    if (netMin !== undefined && netMax !== undefined && netMin > netMax)
      return 'Minimum net silver exceeds the maximum.'
    if (secondsMin !== undefined && secondsMax !== undefined && secondsMin > secondsMax)
      return 'Minimum minutes exceed the maximum.'
    if (quantityMin !== undefined && quantityMax !== undefined && quantityMin > quantityMax)
      return 'Minimum quantity exceeds the maximum.'
    return ''
  }
  const error = problem()
  function matches(session: Session) {
    if (!count) return true
    if (error) return false
    if (netMin != null || netMax != null) {
      const net = totals(session).net
      if ((netMin != null && net < netMin) || (netMax != null && net > netMax)) return false
    }
    if ((secondsMin != null && session.seconds < secondsMin) || (secondsMax != null && session.seconds > secondsMax))
      return false
    if (!loot && !channel && quantityMin == null && quantityMax == null) return true
    let amount = 0
    if (channel !== 'trash') {
      for (const row of session.loot) {
        if (channel && row.channel !== channel) continue
        if (loot && (catalogId ? row.id !== catalogId : !normalizedItem(row.item).includes(loot))) continue
        amount += row.quantity
      }
    }
    if (session.trash && (!channel || channel === 'vendor' || channel === 'trash')) {
      const known = session.mode === 'pve' ? spotIndex.get(session.spot)?.trash?.name : undefined
      if (!loot || loot === 'vendor loot' || loot === 'trash' || (known && normalizedItem(known).includes(loot)))
        amount += session.trash
    }
    // A name or treatment requests actual matching loot. A quantity-only search
    // can still find empty sessions using a zero upper limit.
    if (!amount && (loot || channel)) return false
    return (quantityMin == null || amount >= quantityMin) && (quantityMax == null || amount <= quantityMax)
  }
  return { count, error, matches }
}
