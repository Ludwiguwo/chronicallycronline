import { creatorChannel } from '../../lib/channels.mjs'
export { creatorChannel }
import { z } from 'zod'

export const activities = {
  pve: 'Grinding',
  life: 'Life skills',
  scrolls: 'Scrolls',
  dungeon: 'Dungeons',
  bosses: 'Bosses',
} as const
export type Activity = keyof typeof activities
// Saved sessions, exports and companion records continue to support all activities.
export const activeActivity = (mode: string) => mode === 'pve' || mode === 'life'
export const trackerChoice = (mode: string) => (entry: { value: string }) =>
  activeActivity(entry.value) || entry.value === mode || entry.value === 'all' || !entry.value
export const skills = [
  'Gathering',
  'Fishing',
  'Hunting',
  'Cooking',
  'Alchemy',
  'Processing',
  'Training',
  'Trading',
  'Farming',
  'Sailing',
  'Bartering',
] as const
export const specializations = ['', 'Succession', 'Awakening', 'Ascension', 'Talent'] as const
export const regions = ['EU', 'NA', 'SEA', 'MENA', 'SA', 'KR', 'JP', 'TW', 'RU', 'TH'] as const
export type Region = (typeof regions)[number]
export const channels = {
  market: 'Market',
  vendor: 'Vendor',
  keep: 'Keep',
  cost: 'Cost',
} as const

const integer = (max: number) => z.number().int().min(0).max(max)
const text = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => !/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(s))
const name = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((s) => !/[\x00-\x1F\x7F]/.test(s))
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
const date = z
  .number()
  .int()
  .min(Date.UTC(2000, 0, 1))
  .max(Date.UTC(2200, 0, 1))
const maxSilver = 100_000_000_000_000
const maxUnit = 10_000_000_000_000
const lootSchema = z
  .object({
    item: name(96),
    id: integer(999_999_999),
    quantity: integer(100_000_000).min(1),
    price: integer(maxUnit),
    channel: z.enum(['market', 'vendor', 'keep', 'cost']),
    // The tracker can have different drops that share a displayed name or market ID.
    dropKey: id.optional(),
    pass: z.boolean().optional(),
    knownZero: z.literal(true).optional(),
    quote: z.object({ asOf: date, source: name(120), region: z.enum(regions) }).optional(),
  })
  .refine((l) => l.quantity * l.price <= maxSilver, 'The item total is too large.')
export type Loot = z.infer<typeof lootSchema>
const taxSchema = z.object({
  valuePack: z.boolean(),
  fame: z.number().min(0).max(5).multipleOf(0.01),
  tradeBonus: z.boolean(),
})
export type Tax = z.infer<typeof taxSchema>
export const defaultTax: Tax = { valuePack: false, fame: 0, tradeBonus: false }

export function videoLink(input: string) {
  try {
    const url = new URL(input)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return undefined
    const domain = url.hostname.replace(/^(www|m|clips)\./, '')
    if (['youtube.com', 'youtu.be', 'twitch.tv'].includes(domain) && url.pathname.length > 1) return url.href
  } catch {
    // Leave incomplete or malformed links out of navigation.
  }
}

export const customBuffSchema = z.object({
  id,
  name: name(70),
  rate: z.number().min(-1000).max(1000),
  amount: z.number().min(-1000).max(1000),
})
export type CustomBuff = z.infer<typeof customBuffSchema>

/** Optional private details keep pre-tracker saves readable. Public reports have their
 * own field list. Never spread a private session or its tracker details into a post. */
export const runDetailsSchema = z.object({
  spotId: id.optional(),
  origin: z.enum(['tracker', 'app', 'timer']).optional(),
  season: z.boolean().optional(),
  trashTax: z.boolean().optional(),
  agrisOn: z.boolean().optional(),
  buffs: z.array(id).max(128).optional(),
  baseRate: z.number().min(0).max(1000).optional(),
  crystalRate: z.number().min(0).max(1000).optional(),
  rateOverride: z.boolean().optional(),
  customBuffs: z.array(customBuffSchema).max(32).optional(),
  ecology: z.number().min(0).max(1000).optional(),
  fame: z.boolean().optional(),
  node: integer(20).optional(),
  additionalRate: z.number().min(-1000).max(10000).optional(),
  additionalAmount: z.number().min(-1000).max(10000).optional(),
  amount: z.number().min(-1000).max(10000).optional(),
  gearId: id.optional(),
  gearName: text(96).optional(),
  gearScore: integer(99999).optional(),
  crystalId: id.optional(),
  crystalName: text(96).optional(),
  crystals: z.array(z.int().min(-999).max(999999999)).max(32).optional(),
  video: text(1024)
    .refine((value) => !value || !!videoLink(value), 'Use an HTTPS YouTube or Twitch video link.')
    .optional(),
  encounter: z
    .object({ damage: integer(Number.MAX_SAFE_INTEGER), duration: integer(604800), target: text(96) })
    .optional(),
  repetitions: integer(10000000).optional(),
  partySize: integer(100).optional(),
  weight: integer(10000000).optional(),
  killsPerHour: z.number().min(0).max(1000000000).optional(),
})
export type RunDetails = z.infer<typeof runDetailsSchema>

const sampleShape = {
  mode: z.enum(['pve', 'life', 'scrolls', 'dungeon', 'bosses']),
  spot: name(90),
  seconds: integer(7 * 86400).min(1),
  className: text(32),
  spec: z.enum(specializations),
  trash: integer(100_000_000),
  kills: integer(100_000_000),
  level: integer(75).min(1),
  exp: z.number().min(0).max(100),
  expBonus: z.number().min(0).max(10_000),
}
export const sessionSchema = z
  .object({
    ...sampleShape,
    id,
    date,
    region: z.enum(regions),
    character: text(40),
    skill: z.enum(skills),
    ap: integer(9999),
    dp: integer(9999),
    mastery: integer(9999),
    energy: integer(100_000),
    agris: integer(10_000_000),
    scroll: integer(2),
    dropRate: z.number().min(0).max(10_000),
    price: integer(maxUnit),
    silver: integer(maxSilver),
    costs: integer(maxSilver),
    tax: taxSchema,
    loot: z.array(lootSchema).max(80),
    notes: text(2000),
    tracker: runDetailsSchema.optional(),
  })
  .refine((s) => {
    const magnitude = s.loot.reduce((sum, l) => sum + l.quantity * l.price, 0) + s.trash * s.price + s.silver + s.costs
    return magnitude <= maxSilver
  }, 'The session total is too large.')
export type Session = z.infer<typeof sessionSchema>

export function newSession(region: Region, mode: Activity = 'pve', now = Date.now()): Session {
  return {
    id: crypto.randomUUID(),
    date: now,
    region,
    mode,
    spot: '',
    seconds: 3600,
    character: '',
    className: '',
    spec: '',
    skill: 'Gathering',
    ap: 0,
    dp: 0,
    mastery: 0,
    energy: 0,
    level: 62,
    exp: 0,
    expBonus: 0,
    kills: 0,
    agris: 0,
    scroll: 0,
    dropRate: 0,
    trash: 0,
    price: 0,
    silver: 0,
    costs: 0,
    tax: { ...defaultTax },
    loot: [],
    notes: '',
  }
}

/** Bonuses multiply the initial 65% after commission. A pass and a ring do not stack. */
function payoutUnits(tax: Tax) {
  return 65 * (10000 + (tax.valuePack ? 3000 : 0) + Math.round(tax.fame * 100) + (tax.tradeBonus ? 500 : 0))
}
export function payoutPercent(tax: Tax) {
  return payoutUnits(tax) / 10000
}
export function collect(price: number, tax: Tax) {
  // Avoid losing one silver to floating-point rounding on large stacks.
  const units = payoutUnits(tax)
  return Math.trunc(price / 1_000_000) * units + Math.floor(((price % 1_000_000) * units) / 1_000_000)
}
export function itemProceeds(item: Loot, tax: Tax) {
  const full = item.price * item.quantity
  switch (item.channel) {
    case 'market':
      return collect(full, item.pass ? { ...tax, tradeBonus: true } : tax)
    case 'cost':
      return -full
    case 'keep':
      return 0
    case 'vendor':
      return full
  }
}
export function totals(s: Session) {
  const trashSilver = s.trash * s.price
  let vendor = 0,
    market = 0,
    costs = s.costs,
    fees = s.tracker?.trashTax ? trashSilver - collect(trashSilver, s.tax) : 0,
    kept = 0
  let unpriced = s.trash > 0 && s.price === 0 ? 1 : 0
  for (const l of s.loot) {
    const full = l.quantity * l.price
    if (l.channel !== 'keep' && l.price === 0 && l.quantity > 0 && !l.knownZero) unpriced++
    switch (l.channel) {
      case 'vendor':
        vendor += full
        break
      case 'market':
        market += full
        fees += full - itemProceeds(l, s.tax)
        break
      case 'cost':
        costs += full
        break
      case 'keep':
        kept += full
        break
    }
  }
  const gross = trashSilver + s.silver + vendor + market
  const net = gross - fees - costs
  return {
    gross,
    vendor,
    market,
    costs,
    fees,
    kept,
    trashSilver,
    net,
    unpriced,
    hourly: perHour(net, s.seconds),
    trashHourly: perHour(s.trash, s.seconds),
  }
}
export function perHour(total: number, seconds: number) {
  return seconds > 0 ? (total * 3600) / seconds : 0
}

export const reportSchema = z.object({
  ...sampleShape,
  v: z.literal(1),
  key: id,
  creator: z
    .string()
    .max(200)
    .transform((raw) => creatorChannel(raw)?.url)
    .optional()
    .catch(undefined),
  net: z.number().int().min(-maxSilver).max(maxSilver),
  // Only an explicitly reviewed competitive snapshot can add these fields.
  // Drop codes and totals never contain private labels, dates or manual prices.
  league: z
    .object({
      silver: integer(maxSilver),
      priorWeek: z.literal(true).optional(),
      bonuses: z
        .strictObject({
          rate: z.number().min(0).max(10_000),
          amount: z.number().min(-1000).max(10_000).optional(),
          agris: integer(10_000_000),
          agrisOn: z.boolean(),
          buffs: z
            .array(id)
            .max(64)
            .refine((ids) => new Set(ids).size === ids.length),
        })
        .optional(),
      drops: z
        .array(
          z.object({
            key: z.string().regex(/^[a-f0-9]{12}(?:_\d+)?$/),
            quantity: integer(100_000_000).min(1),
            value: integer(maxSilver),
          }),
        )
        .max(81)
        .optional(),
    })
    .optional(),
})
export type Report = z.infer<typeof reportSchema>
export function toReport(session: Session): Report {
  // Internal samples use the private session key. Publishing must replace it.
  const { id: key, mode, spot, seconds, className, spec, trash, kills, level, exp, expBonus } = session
  return {
    v: 1,
    key,
    mode,
    spot,
    seconds,
    className,
    spec,
    trash,
    kills,
    level,
    exp,
    expBonus,
    net: totals(session).net,
  }
}
export function reportSnapshot(session: Session, key: string, link = ''): Report {
  const channel = creatorChannel(link)
  if (link.trim() && !channel) throw Error('Use a supported creator channel.')
  if (key === session.id || !id.safeParse(key).success) throw Error('Use a separate public report ID.')
  if (totals(session).unpriced) throw Error('Price all revenue and costs before publishing.')
  return { ...toReport(session), key, ...(channel ? { creator: channel.url } : {}) }
}
const entrySchema = z.object({
  id,
  author: name(100),
  userId: id,
  region: z.enum(regions),
  data: reportSchema.extend({ unranked: z.literal(true).optional() }),
  createdAt: date,
  likes: integer(1_000_000_000),
  liked: z.boolean(),
  mine: z.boolean(),
})
export type BoardEntry = z.infer<typeof entrySchema>
export function readBoard(payload: unknown, region: Region, classes: string[]) {
  const envelope = z.object({ entries: z.array(z.unknown()).max(1000) }).parse(payload)
  const rows: BoardEntry[] = []
  for (const entry of envelope.entries) {
    const result = entrySchema.safeParse(entry)
    if (!result.success || result.data.region !== region) continue
    const c = result.data.data.className
    if (c && !classes.includes(c)) continue
    rows.push(result.data)
  }
  // A repeated post of a run contributes at most once to statistics.
  const seen = new Set<string>()
  const entries = rows
    .sort((a, b) => b.createdAt - a.createdAt)
    .filter((row) => {
      const key = row.userId + '/' + row.data.key
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  return { entries, omitted: envelope.entries.length - entries.length }
}

/** Human-readable, lossless CSV with one session per record and an inline JSON loot array. */
const columns = [
  'id',
  'date',
  'region',
  'mode',
  'spot',
  'seconds',
  'character',
  'className',
  'spec',
  'skill',
  'ap',
  'dp',
  'mastery',
  'energy',
  'level',
  'exp',
  'expBonus',
  'kills',
  'agris',
  'scroll',
  'dropRate',
  'trash',
  'price',
  'silver',
  'costs',
  'valuePack',
  'fame',
  'tradeBonus',
  'loot',
  'notes',
  'tracker',
  'netSilver',
  'silverPerHour',
] as const
const numeric = [
  'seconds',
  'ap',
  'dp',
  'mastery',
  'energy',
  'level',
  'exp',
  'expBonus',
  'kills',
  'agris',
  'scroll',
  'dropRate',
  'trash',
  'price',
  'silver',
  'costs',
  'fame',
] as const
const plainFields = ['spot', 'character', 'className', 'notes'] as const
function escapeCell(v: boolean | number | string) {
  const s = typeof v === 'string' && (/^\s*[=+\-@']/u.test(v) || /^[\t\r\n]/.test(v)) ? "'" + v : String(v)
  return '"' + s.replaceAll('"', '""') + '"'
}
export function exportCSV(rows: Session[]) {
  const lines = rows.map((s) => {
    const t = totals(s)
    const record = {
      ...s,
      ...s.tax,
      date: new Date(s.date).toISOString(),
      loot: JSON.stringify(s.loot),
      tracker: s.tracker ? JSON.stringify(s.tracker) : '',
      netSilver: t.net,
      silverPerHour: Math.round(t.hourly),
    }
    return columns.map((k) => escapeCell(record[k])).join(',')
  })
  return '\ufeff' + [columns.join(','), ...lines].join('\r\n') + '\r\n'
}
function parseRows(csv: string) {
  const rows: string[][] = []
  let row: string[] = [],
    cell = '',
    quoted = false,
    closed = false
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (csv[i + 1] === '"') {
        cell += '"'
        i++
      } else {
        quoted = false
        closed = true
      }
    } else if (c === ',' || c === '\r' || c === '\n') {
      row.push(cell)
      if (row.length > 80) throw Error('A row has too many columns.')
      cell = ''
      closed = false
      if (c !== ',') {
        if (row.length > 1 || row[0] !== '') rows.push(row)
        if (rows.length > 10001) throw Error('Import up to 10,000 rows at once.')
        row = []
        if (c === '\r' && csv[i + 1] === '\n') i++
      }
    } else if (c === '"' && !closed && cell === '') quoted = true
    else if (c === '"' || closed) throw Error('Unexpected quote in CSV record ' + (rows.length + 1) + '.')
    else cell += c
  }
  if (quoted) throw Error('A quoted field has no closing quote.')
  if (row.length || cell !== '' || closed) rows.push([...row, cell])
  if (rows.length > 10001) throw Error('Import up to 10,000 rows at once.')
  return rows
}
function readBoolean(value: string | undefined) {
  if (!value || value === '0' || value.toLowerCase() === 'false') return false
  if (value === '1' || value.toLowerCase() === 'true') return true
  throw Error('Use true or false for tax settings.')
}
function readNumber(value: string, key: string) {
  if (!/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value.trim())) throw Error('Invalid ' + key + '.')
  return Number(value)
}
export function importCSV(input: string, region: Region, existing: Session[], classes?: string[]) {
  if (input.length > 6_000_000) throw Error('Choose a CSV smaller than 6 MB.')
  const [head, ...rows] = parseRows(input.replace(/^\ufeff/, ''))
  const keys = head?.map((c) => c.trim())
  if (!keys?.includes('spot') || !keys.includes('date') || (!keys.includes('seconds') && !keys.includes('minutes'))) {
    throw Error('CSV needs date, spot and either seconds or minutes in its header.')
  }
  if (new Set(keys).size !== keys.length) throw Error('Remove duplicate column names.')
  if (rows.length === 0) throw Error('No records found after the header.')
  const result: Session[] = []
  const seen = new Set(existing.map((s) => s.id))
  const errors: string[] = []
  let duplicates = 0
  for (const [index, row] of rows.entries()) {
    try {
      if (row.length !== keys.length) throw Error('Column count differs from the header.')
      const record = Object.fromEntries(keys.map((k, i) => [k, row[i]]))
      if (record.id?.startsWith('\u0027-')) record.id = record.id.slice(1)
      const data: Record<string, unknown> = { ...newSession(region) }
      for (const field of ['id', 'mode', 'region', 'spec', 'skill']) if (record[field]) data[field] = record[field]
      for (const field of plainFields) {
        const val = record[field] ?? ''
        data[field] = /^'(?:\s*[=+\-@']|[\r\n\t])/u.test(val) ? val.slice(1) : val
      }
      if (!/^\d{4}-\d{2}-\d{2}(?:$|[T ])/u.test(record.date)) throw Error('Use an ISO date (YYYY-MM-DD).')
      const day = record.date.slice(0, 10)
      if (new Date(day).toISOString().slice(0, 10) !== day) throw Error('Invalid date.')
      data.date = Date.parse(record.date.length === 10 ? day + 'T12:00' : record.date)
      if (!record.seconds && !record.minutes) throw Error('Duration is missing.')
      if (!record.seconds) data.seconds = Math.round(readNumber(record.minutes, 'minutes') * 60)
      for (const field of numeric) if (record[field]) data[field] = readNumber(record[field], field)
      data.tax = {
        valuePack: readBoolean(record.valuePack),
        fame: data.fame ?? 0,
        tradeBonus: readBoolean(record.tradeBonus),
      }
      if (record.loot) {
        try {
          data.loot = JSON.parse(record.loot)
        } catch {
          throw Error('Invalid loot JSON.')
        }
      }
      if (record.tracker) {
        try {
          data.tracker = JSON.parse(record.tracker)
        } catch {
          throw Error('Invalid tracker JSON.')
        }
      }
      const validated = sessionSchema.safeParse(data)
      if (!validated.success) {
        const problem = validated.error.issues[0]
        throw Error((problem.path.join('.') || 'Session') + ' — ' + problem.message)
      }
      const session = validated.data
      if (classes && session.className && !classes.includes(session.className)) throw Error('Unknown class name.')
      if (seen.has(session.id)) {
        duplicates++
        continue
      }
      seen.add(session.id)
      result.push(session)
    } catch (error) {
      errors.push('Record ' + (index + 2) + ': ' + (error instanceof Error ? error.message : 'Invalid record.'))
    }
  }
  return { sessions: result, duplicates, errors }
}

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length
const sizeLimit = 445 * 1024

/** Journal edits and external companion batches share a validation and capacity check.
 * Never mutate or partially write the previous records on a failed import. */
export function planJournal(
  parts: Session[][],
  incoming: Session[],
  remove?: string | readonly string[],
): { ok: true; parts: Session[][] } | { ok: false; error: string } {
  const validated = z.array(sessionSchema).safeParse(incoming)
  if (!validated.success) {
    const issue = validated.error.issues[0]
    const location = issue.path.slice(1).join(' · ') || 'session'
    return {
      ok: false,
      error: 'Check ' + location + ' in record ' + (Number(issue.path[0] ?? 0) + 1) + '. ' + issue.message,
    }
  }
  if (!parts.length) return { ok: false, error: 'No session storage is available.' }
  const byId = new Map<string, number>()
  const removed = new Set(typeof remove === 'string' ? [remove] : remove)
  const next = parts.map((bucket, i) => {
    const copy = bucket.filter((r) => !removed.has(r.id))
    for (const row of copy) byId.set(row.id, i)
    return copy
  })
  const used = next.map(bytes)
  for (const s of validated.data) {
    const existing = byId.get(s.id)
    const ix = existing ?? used.indexOf(Math.min(...used))
    if (existing === undefined) {
      next[ix].push(s)
      byId.set(s.id, ix)
      used[ix] += bytes(s) + 1
    } else {
      const at = next[ix].findIndex((x) => x.id === s.id)
      used[ix] += bytes(s) - bytes(next[ix][at])
      next[ix][at] = s
    }
  }
  if (next.some((bucket) => bytes(bucket) > sizeLimit))
    return {
      ok: false,
      error: 'The journal is full. Export older sessions before adding more. No changes were made.',
    }
  return { ok: true, parts: next }
}
