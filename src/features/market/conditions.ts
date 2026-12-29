import type { Registration, Source, Variant, WatchItem } from './model'

export const conditions = {
  priceBelow: 'Price at or below',
  priceAbove: 'Price at or above',
  stockAbove: 'Stock at or above',
  stockBelow: 'Stock at or below',
  restock: 'Back in stock',
  soldOut: 'Sold out',
  priceChange: 'Price changes',
  stockChange: 'Stock changes',
  sold: 'New sale',
  queue: 'Enters registration queue',
}
export type Condition = keyof typeof conditions
/** MarketSuite owns the poller under these routes. The optional shell
 * monitor only mounts elsewhere, including while reading guides. */
export function marketOwnsAlerts(pathname: string) {
  return (
    /^\/market(?:\/|$)/i.test(pathname) ||
    /^\/(?:market-alerts|pearl-items|imperial-crates|exchanges)\/*$/i.test(pathname)
  )
}
export const thresholdRule = (kind: Condition) =>
  ['priceAbove', 'priceBelow', 'stockAbove', 'stockBelow'].includes(kind)
export const reminderOptions = [5, 15, 60, 240, 1440] as const
export type MarketMatch = {
  at: number
  value: number
  lastSoldTime?: number
}
export type Reminder = MarketMatch & { dueAt: number }
export type Alert = WatchItem & {
  uid: string
  kind: Condition
  target: number
  enabled: boolean
  last?: number
  checkedAt?: number
  firedAt?: number
  firedValue?: number
  lastSoldTime?: number
  saleAtMatch?: number
  reminder?: Reminder
}
export function readCondition(kind: Condition, quote: Variant | undefined, registrations?: number) {
  if (kind === 'queue') return registrations
  if (!quote) return
  if (kind === 'sold') return quote.totalTrades
  return kind.startsWith('price') ? quote.basePrice : quote.currentStock
}
export function shouldNotify({ kind, target, last }: Pick<Alert, 'kind' | 'target' | 'last'>, value: number) {
  switch (kind) {
    case 'priceBelow':
    case 'stockBelow':
      return value <= target && (last === undefined || last > target)
    case 'priceAbove':
    case 'stockAbove':
      return value >= target && (last === undefined || last < target)
    case 'soldOut':
      return value === 0 && last !== undefined && last > 0
    case 'restock':
      return value > 0 && last === 0
    case 'priceChange':
    case 'stockChange':
      return last !== undefined && value !== last
    case 'sold':
      return last !== undefined && value > last
    case 'queue':
      return value > 0 && (last === undefined || value > last)
  }
}
const validTime = (time: unknown): time is number =>
  typeof time === 'number' && Number.isSafeInteger(time) && time > 0 && time < 8640000000000000
const validCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
export function checkAlert(
  alert: Alert,
  value: number | undefined,
  asOf: number,
  stale: boolean,
  lastSale?: number | null,
) {
  if (!alert.enabled || stale !== false || !validCount(value) || !validTime(asOf) || asOf <= (alert.checkedAt ?? 0))
    return alert
  const fire = shouldNotify(alert, value)
  const lastSoldTime = validTime(lastSale) && lastSale <= asOf && alert.kind !== 'queue' ? lastSale : undefined
  return {
    ...alert,
    checkedAt: asOf,
    last: value,
    lastSoldTime,
    ...(fire ? { firedAt: asOf, firedValue: value, saleAtMatch: lastSoldTime } : {}),
  }
}

/** Equality deliberately excludes delivery metadata and paused state. */
export function sameRule(a: Alert, b: Alert) {
  return a.id === b.id && a.sid === b.sid && a.kind === b.kind && (!thresholdRule(a.kind) || a.target === b.target)
}

// Both delivery paths must match the exact enhancement. An absent quote is
// unknown. Only a successful, empty queue can mean zero registrations.
export function marketReadings(variants?: Source<Variant[]>, queue?: Source<Registration[]>, now = Date.now()) {
  const values = new Map(variants?.data.map((v) => [v.id + ':' + v.sid, v]))
  const pending = new Map<string, number>()
  for (const entry of queue?.data ?? []) {
    const key = entry.id + ':' + entry.sid
    if (validTime(entry.liveAt) && entry.liveAt > now) pending.set(key, Math.max(entry.liveAt, pending.get(key) ?? 0))
  }
  return (rule: Alert) => {
    const registration = rule.kind === 'queue'
    const source = registration ? queue : variants
    if (!source || source.stale !== false || !Array.isArray(source.data)) return rule
    const key = rule.id + ':' + rule.sid
    const quote = registration ? undefined : values.get(key)
    const value = readCondition(rule.kind, quote, registration ? (pending.get(key) ?? 0) : undefined)
    return checkAlert(rule, value, source.asOf, source.stale, quote?.lastSoldTime)
  }
}
export function latestMatch(rule: Alert): MarketMatch | undefined {
  if (
    !validTime(rule.firedAt) ||
    !validCount(rule.firedValue) ||
    (rule.kind === 'queue' && !validTime(rule.firedValue))
  )
    return
  const sale = rule.saleAtMatch
  const lastSoldTime = validTime(sale) && sale <= rule.firedAt ? sale : undefined
  return { at: rule.firedAt, value: rule.firedValue, lastSoldTime }
}
export function scheduledReminder(rule: Alert): Reminder | undefined {
  const r = rule.reminder
  if (
    !rule.enabled ||
    !r ||
    !validTime(r.dueAt) ||
    !validTime(r.at) ||
    !validCount(r.value) ||
    !latestMatch(rule) ||
    (rule.kind === 'queue' && !validTime(r.value))
  )
    return
  return r
}
export function scheduleReminder(rule: Alert, minutes: number, now = Date.now()): Alert {
  if (minutes === 0) return rule.reminder ? { ...rule, reminder: undefined } : rule
  const match = latestMatch(rule)
  if (!rule.enabled || !match || !reminderOptions.some((n) => n === minutes) || !validTime(now)) return rule
  const dueAt = now + minutes * 60_000
  return validTime(dueAt) ? { ...rule, reminder: { ...match, dueAt } } : rule
}
export function clearMatch(rule: Alert): Alert {
  const { firedAt, firedValue, saleAtMatch, reminder, ...rest } = rule
  return rest
}
