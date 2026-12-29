// Named world bosses only. See docs/boss.md for the regional Pearl Abyss tables.
const names = {
  Ut: 'Uturi',
  Sa: 'Sangoon',
  Pi: 'Golden Pig King',
  Bu: 'Bulgasal',
  Kz: 'Kzarka',
  Ka: 'Karanda',
  Ku: 'Kutum',
  No: 'Nouver',
  Of: 'Offin',
  Qu: 'Quint',
  Mu: 'Muraka',
  Ga: 'Garmoth',
  Ve: 'Vell',
  Ra: 'Rawr-Rawr',
} as const

type Code = keyof typeof names
export type Boss = (typeof names)[Code]
export const bossNames: Boss[] = Object.values(names).sort()
type Slot = Code | `${Code}+${Code}` | '-'
// Each row corresponds to a clock time on the official timetable. Days run Monday to Sunday.
type Grid = [time: string, mon: Slot, tue: Slot, wed: Slot, thu: Slot, fri: Slot, sat: Slot, sun: Slot][]

// prettier-ignore
const europe: Grid = [
  ['00:15', 'Ut+Ku', 'Sa+Ka', 'Pi+Kz', 'Ut+No', 'Pi+Ka', 'Bu+Kz', 'Bu+No'],
  ['02:00', 'Sa+Ka', '-',     '-',     'Pi+Kz', 'Bu+No', 'Ut+Of', 'Pi+Ku'],
  ['12:00', 'Sa+No', 'Bu+Ku', 'Sa+Ka', '-',     'Ut+Ku', 'Pi+No', 'Ut+Kz'],
  ['14:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga'],
  ['16:00', 'Ut+Ku', 'Pi+No', 'Bu+Of', 'Sa+Ka', 'Bu+Kz', '-',     'Ve'],
  ['18:00', 'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra'],
  ['19:00', 'Pi+No', 'Ut+Kz', 'Ve',    'Bu+Ku', 'Sa+Of', 'Sa+Ka', '-'],
  ['19:15', '-',     '-',     '-',     '-',     '-',     '-',     'Ga'],
  ['22:15', 'Bu+Kz', 'Qu+Mu', 'Ut+No', 'Qu+Mu', 'Pi+Ku', '-',     'Sa+Ka'],
  ['23:15', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    '-',     'Ga'],
]

// prettier-ignore
const northAmerica: Grid = [
  ['00:00', 'Pi+Kz', 'Sa+No', 'Pi+Ku', 'Bu+Ka', 'Ut+Kz', 'Bu+No', 'Sa+Of'],
  ['10:00', 'Ut+No', 'Pi+Ku', 'Bu+No', 'Sa+Kz', 'Bu+Ka', 'Ut+Kz', 'Pi+Ku'],
  ['12:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga'],
  ['14:00', '-',     '-',     '-',     'Qu+Mu', 'Sa+Ku', '-',     'Ve'],
  ['16:00', 'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra'],
  ['17:00', 'Sa+Ka', 'Bu+Kz', 'Ve',    'Ut+Of', 'Pi+No', 'Qu+Mu', 'Ga'],
  ['20:15', 'Pi+Ku', 'Sa+No', 'Sa+Ka', 'Bu+Ku', 'Ut+Kz', '-',     'Ut+Ka'],
  ['21:15', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    '-',     'Ga'],
  ['22:15', 'Bu+Of', 'Ut+Ka', 'Ut+Kz', 'Pi+No', 'Sa+Ka', 'Pi+Ku', 'Bu+No'],
]

// prettier-ignore
const asia: Grid = [
  ['00:00', '-',     '-',     '-',     'Ve',    '-',     '-',     '-'],
  ['01:30', 'Bu+Ka', 'Sa+No', 'Pi+Of', 'Ut+Ku', 'Sa+No', '-',     'Pi+Kz'],
  ['11:00', 'Ut+Kz', 'Pi+Ku', 'Bu+No', 'Sa+Kz', 'Bu+Ku', 'Pi+Ka', 'Sa+No'],
  ['14:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga'],
  ['15:00', 'Pi+Ku', 'Sa+Kz', 'Ut+Ka', 'Pi+No', 'Ut+Ka', 'Sa+Ku', 'Bu+Ku'],
  ['16:00', '-',     '-',     '-',     '-',     '-',     '-',     'Ve'],
  ['17:00', 'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra'],
  ['18:00', '-',     '-',     '-',     '-',     '-',     'Ga',    '-'],
  ['19:00', '-',     'Qu+Mu', '-',     '-',     '-',     'Qu+Mu', '-'],
  ['20:00', 'Sa+Ka', 'Ut+Kz', 'Bu+Ku', 'Sa+Kz', 'Pi+No', 'Bu+Ka', '-'],
  ['20:15', '-',     '-',     '-',     '-',     '-',     '-',     'Ut+Kz'],
  ['23:15', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    '-',     'Ga'],
  ['23:30', 'Ut+Of', 'Bu+No', '-',     'Ut+Ka', 'Bu+Of', '-',     'Pi+No'],
]

// prettier-ignore
const japan: Grid = [
  ['00:15', 'Ga',    '-',     'Ga',    '-',     'Ga',    '-',     'Ga'],
  ['01:30', 'Bu+Kz', 'Ut+No', 'Pi+Of', 'Pi+Ka', 'Sa+Ku', 'Bu+Ku', 'Sa+No'],
  ['11:00', 'Ut+No', 'Pi+Ku', 'Sa+Kz', '-',     'Bu+Ka', 'Ut+Ka', 'Bu+Ku'],
  ['14:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ve'],
  ['16:00', 'Pi+Ku', 'Sa+No', 'Sa+Ka', 'Bu+No', 'Ut+Kz', 'Pi+Kz', 'Ut+Ka'],
  ['19:00', 'Sa+Ka', 'Bu+Kz', 'Qu+Mu', 'Ut+No', 'Pi+No', 'Qu+Mu', 'Sa+Kz'],
  ['19:30', 'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra'],
  ['20:00', 'Ga',    'Ga',    'Ga',    'Ut+Kz', 'Ga',    '-',     'Bu+Ku'],
  ['23:15', 'Bu+Of', 'Ut+Ka', 'Ve',    'Pi+Ku', 'Sa+Of', '-',     'Pi+No'],
]

// prettier-ignore
const taiwan: Grid = [
  ['00:15', '-',     '-',     '-',     '-',     '-',     'Qu+Mu', 'Ga'],
  ['02:00', 'Bu+Kz', 'Ut+No', 'Pi+Of', 'Pi+Ka', 'Sa+Ku', 'Bu+Ku', 'Sa+No'],
  ['11:00', 'Ut+No', 'Pi+Ku', 'Sa+Kz', '-',     'Bu+Ka', 'Ut+Ka', 'Bu+Ku'],
  ['14:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga'],
  ['15:00', 'Pi+Of', 'Sa+No', 'Sa+Ka', 'Bu+No', 'Ut+Kz', 'Pi+Kz', 'Ut+Ka'],
  ['15:30', 'Ra',    'Ra',    '-',     '-',     '-',     'Ra',    'Ra'],
  ['16:00', '-',     '-',     '-',     '-',     '-',     '-',     'Ve'],
  ['19:00', 'Qu+Mu', 'Ve',    'Ra',    'Ra',    'Ra',    '-',     '-'],
  ['20:00', 'Sa+Ka', 'Bu+Kz', 'Bu+Ku', 'Ut+No', 'Pi+No', '-',     'Sa+Kz'],
  ['20:30', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    '-',     'Ga'],
  ['23:30', 'Bu+Ku', 'Ut+Ka', 'Ut+Kz', 'Pi+Ku', 'Sa+Of', '-',     'Pi+No'],
]

// prettier-ignore
const korea: Grid = [
  ['00:15', '-',     '-',     '-',     'Ve',    '-',     '-',     'Ga'],
  ['02:00', 'Bu+Kz', 'Ut+No', 'Pi+Of', 'Pi+Ka', 'Sa+Ku', 'Bu+Ku', 'Sa+No'],
  ['11:00', 'Ut+No', 'Pi+Ku', '-',     'Sa+Kz', 'Bu+Ka', 'Ut+Ka', 'Bu+Ku'],
  ['14:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga'],
  ['16:00', 'Pi+Ku', 'Sa+No', 'Sa+Ka', 'Bu+No', 'Ut+Kz', 'Pi+Kz', 'Ut+Ka'],
  ['17:00', '-',     '-',     '-',     '-',     '-',     '-',     'Ve'],
  ['19:00', '-',     '-',     'Qu+Mu', '-',     '-',     'Qu+Mu', '-'],
  ['19:30', 'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra'],
  ['20:00', 'Sa+Ka', 'Bu+Kz', 'Bu+Ku', 'Ut+No', 'Pi+No', '-',     'Sa+Kz'],
  ['23:15', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    '-',     'Ga'],
  ['23:30', 'Bu+Of', 'Ut+Ka', 'Ut+Kz', 'Pi+Ku', 'Sa+Of', '-',     'Pi+No'],
]

// prettier-ignore
const turkey: Grid = [
  ['00:15', '-',     '-',     '-',     'Ve',    '-',     '-',     'Ga'],
  ['01:00', '-',     'Sa+Ku', 'Pi+Of', 'Ut+Kz', 'Sa+No', 'Bu+Ka', 'Ut+No'],
  ['11:00', 'Ut+No', 'Pi+Kz', 'Bu+No', 'Sa+Ku', 'Bu+Kz', 'Pi+Ku', 'Sa+Ka'],
  ['14:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga'],
  ['15:00', '-',     '-',     '-',     '-',     '-',     '-',     'Ra'],
  ['16:00', 'Pi+Ku', 'Bu+Ka', 'Sa+Kz', 'Ut+Ka', 'Ut+No', 'Sa+Kz', 'Pi+No'],
  ['17:00', 'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ve'],
  ['19:00', '-',     'Qu+Mu', '-',     '-',     '-',     'Qu+Mu', '-'],
  ['20:00', 'Sa+Ka', 'Ut+Kz', 'Ut+Ka', 'Pi+No', 'Bu+Ku', '-',     '-'],
  ['20:15', '-',     '-',     '-',     '-',     '-',     '-',     'Bu+Ku'],
  ['23:15', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    '-',     'Ga'],
  ['23:30', 'Pi+Of', 'Sa+No', 'Bu+Ku', 'Bu+Ka', 'Ut+Of', '-',     'Pi+Kz'],
]

// prettier-ignore
const southAmerica: Grid = [
  ['02:00', 'Bu+Kz', 'Ut+No', 'Pi+Of', '-',     'Sa+Ka', 'Bu+Ku', 'Sa+No'],
  ['11:00', 'Sa+No', 'Pi+Ku', 'Ut+No', 'Sa+Kz', 'Bu+Of', 'Ut+Ka', 'Bu+Ku'],
  ['14:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga'],
  ['16:00', 'Pi+Ku', 'Sa+No', 'Sa+Ka', 'Bu+No', 'Ut+Kz', 'Pi+Kz', 'Ut+Ka'],
  ['17:00', '-',     '-',     '-',     '-',     '-',     '-',     'Ve'],
  ['17:30', '-',     '-',     '-',     '-',     '-',     '-',     'Ga'],
  ['19:00', '-',     '-',     'Qu+Mu', '-',     'Ve',    'Qu+Mu', '-'],
  ['19:30', 'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    'Ra'],
  ['20:00', 'Ut+Ka', 'Bu+Kz', 'Pi+Ku', 'Ut+Ka', 'Pi+Ku', '-',     'Sa+Kz'],
  ['23:15', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    '-',     'Ga'],
  ['23:30', 'Bu+Of', 'Ut+Ka', 'Bu+Kz', 'Pi+Ku', 'Sa+No', '-',     'Pi+No'],
]

// prettier-ignore
const russia: Grid = [
  ['00:00', 'Ut+Ka', 'Sa+Kz', 'Pi+Ku', '-',     'Sa+No', 'Bu+Kz', 'Ga'],
  ['01:00', '-',     '-',     '-',     '-',     '-',     '-',     'Bu+Kz'],
  ['10:00', '-',     '-',     '-',     '-',     '-',     'Ut+No', 'Pi+Ku'],
  ['12:00', '-',     '-',     'Bu+No', '-',     'Pi+Ka', 'Pi+Ku', 'Sa+No'],
  ['13:00', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    'Ga'],
  ['14:00', 'Pi+No', '-',     'Ut+Ka', '-',     'Ut+Ku', 'Qu+Mu', '-'],
  ['15:00', '-',     '-',     '-',     '-',     '-',     'Ra',    'Ra'],
  ['16:00', '-',     'Pi+Ku', '-',     'Ut+No', '-',     'Sa+Ka', 'Ve'],
  ['18:00', 'Sa+Ku', 'Bu+Ka', 'Sa+Of', 'Bu+Kz', '-',     'Bu+Ku', '-'],
  ['18:30', 'Ra',    'Ra',    'Ra',    'Ra',    'Ra',    '-',     '-'],
  ['19:00', 'Bu+Kz', 'Ut+No', '-',     'Pi+Ka', 'Bu+Kz', '-',     'Ut+Ka'],
  ['22:15', 'Ga',    'Ga',    'Ga',    'Ga',    'Ga',    '-',     'Ga'],
  ['23:00', 'Pi+No', 'Qu+Mu', 'Ve',    'Sa+Kz', 'Ut+Of', '-',     'Sa+Of'],
]

export const minute = 60_000
export const hour = 60 * minute
export const day = 24 * hour
export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const naeu = 'https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=482'
const guide = (locale: string) => 'https://blackdesert.pearlabyss.com/' + locale + '/Game/Wiki?_masterWikiNo=66'

function calendar(grid: Grid, zone: string, source: string, resetZone = zone, timetableZone = zone) {
  const days = Array.from({ length: 7 }, (): { minutes: number; bosses: Boss[] }[] => [])
  for (const [time, ...slots] of grid) {
    const [h, m] = time.split(':').map(Number)
    slots.forEach((slot, i) => {
      if (slot !== '-') days[i].push({ minutes: h * 60 + m, bosses: slot.split('+').map((key) => names[key as Code]) })
    })
  }
  return { zone, resetZone, timetableZone, source, days }
}

const asiaClock = 'Asia/Singapore'
export const calendars = {
  EU: calendar(europe, 'Europe/Berlin', naeu, 'UTC'),
  NA: calendar(northAmerica, 'America/Los_Angeles', naeu, 'UTC'),
  SEA: calendar(asia, asiaClock, guide('Asia/en-US')),
  TH: calendar(asia, 'Asia/Bangkok', guide('Asia/th-TH'), asiaClock, asiaClock),
  MENA: calendar(turkey, 'Europe/Istanbul', guide('TR/en-US')),
  KR: calendar(korea, 'Asia/Seoul', 'https://www.kr.playblackdesert.com/ko-KR/Wiki?wikiNo=167'),
  TW: calendar(taiwan, 'Asia/Taipei', guide('TW/zh-tw')),
  JP: calendar(japan, 'Asia/Tokyo', guide('JP/ja-jp')),
  SA: calendar(southAmerica, 'America/Sao_Paulo', 'https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=83'),
  RU: calendar(russia, 'Europe/Moscow', 'https://www.ru.playblackdesert.com/Wiki/Default?wikiNo=172'),
}

export function calendarFor(region: string) {
  const key = region.toUpperCase()
  return Object.hasOwn(calendars, key) ? calendars[key as keyof typeof calendars] : calendars.EU
}

const zoneFormatters = new Map<string, Intl.DateTimeFormat>()
export function utcOffset(zone: string, time: number) {
  if (zone === 'UTC') return 0
  let formatter = zoneFormatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      timeZoneName: 'longOffset',
      year: 'numeric',
    })
    zoneFormatters.set(zone, formatter)
  }
  const label = formatter.formatToParts(time).find((part) => part.type === 'timeZoneName')?.value
  const match = label?.match(/^GMT([+-])(\d+):(\d+)/)
  return match ? (match[1] === '+' ? 1 : -1) * (Number(match[2]) * hour + Number(match[3]) * minute) : 0
}

// A local date is represented by its midnight on the UTC calendar. Iterate these
// keys, not 24-hour steps from a real instant (which drift across DST changes).
export const dateKey = (time: number, zone: string) => Math.floor((time + utcOffset(zone, time)) / day) * day
export const weekday = (key: number) => (new Date(key).getUTCDay() + 6) % 7

// Match Temporal's "compatible" policy. Take the earlier instant in a repeated
// hour and advance through a skipped hour. Useful for user-defined reminders.
export function wallInstant(wallTime: number, zone: string) {
  const before = utcOffset(zone, wallTime - day)
  const after = utcOffset(zone, wallTime + day)
  const first = wallTime - before
  if (before === after || utcOffset(zone, first) === before) return first
  const last = wallTime - after
  return utcOffset(zone, last) === after ? last : first
}

// The 2026 announcements specify changes at Thursday maintenance. Using
// civil offsets alone would be up to an hour out for several days each time.
// Boundaries are between the day's last pre- and first post-maintenance slots.
function bossInstant(local: number, zone: string) {
  if (local >= Date.UTC(2026, 0, 1) && local < Date.UTC(2027, 0, 1)) {
    if (zone === 'Europe/Berlin') {
      const summer = local >= Date.UTC(2026, 2, 26, 12) && local < Date.UTC(2026, 9, 29, 12)
      return local - (summer ? 2 : 1) * hour
    }
    if (zone === 'America/Los_Angeles') {
      const summer = local >= Date.UTC(2026, 2, 5, 6) && local < Date.UTC(2026, 9, 29, 6)
      return local + (summer ? 7 : 8) * hour
    }
  }
  return wallInstant(local, zone)
}

export type Spawn = { name: Boss; at: number }
const dailyCache = new Map<string, Spawn[]>()

function daySpawns(region: string, key: number) {
  const { days, timetableZone } = calendarFor(region)
  const id = timetableZone + '/' + key
  const cached = dailyCache.get(id)
  if (cached) return cached
  const rows = days[weekday(key)].flatMap(({ minutes, bosses }) => {
    const at = bossInstant(key + minutes * minute, timetableZone)
    return bosses.map((name) => ({ name, at }))
  })
  if (dailyCache.size >= 128) dailyCache.clear()
  dailyCache.set(id, rows)
  return rows
}

/** Inclusive start, exclusive end. Always sorted by instant. */
export function bossSpawns(region: string, start: number, end: number): Spawn[] {
  if (
    !Number.isFinite(new Date(start - day).valueOf()) ||
    !Number.isFinite(new Date(end + day).valueOf()) ||
    end <= start
  )
    return []
  // A published civil date can roll into an adjacent UTC date or DST window.
  const first = Math.floor(start / day) * day - day
  const rows: Spawn[] = []
  for (let key = first; key < end + day; key += day) {
    for (const spawn of daySpawns(region, key)) {
      if (spawn.at >= start && spawn.at < end) rows.push({ ...spawn })
    }
  }
  return rows.sort((a, b) => a.at - b.at)
}

/** Latest scheduled window at or before now, including simultaneous bosses. */
export function previousSpawn(region: string, now: number) {
  return groupSpawns(bossSpawns(region, now - day, now + 1)).at(-1)
}

/** The next `count` individual bosses strictly after now. Ties stay together. */
export function nextBosses(region: string, now: number, count: number): Spawn[] {
  if (!Number.isFinite(count) || count < 1 || !Number.isFinite(new Date(now).valueOf())) return []
  const rows: Spawn[] = []
  const limit = Math.trunc(count)
  let start = Math.floor(now) + 1
  while (rows.length < limit) {
    const end = start + (limit < 12 ? 2 : 7) * day
    if (!Number.isFinite(new Date(end + day).valueOf())) break
    rows.push(...bossSpawns(region, start, end))
    start = end
  }
  return rows.slice(0, limit)
}

export const pad = (n: number) => String(n).padStart(2, '0')

/** Estimated PC world time. One 4-hour cycle has 200 minutes of day and 40 of night. */
export function gameClock(now: number) {
  const cycle = 4 * hour
  const dawn = Math.floor((now - 20 * minute) / cycle) * cycle + 20 * minute
  const dusk = dawn + 200 * minute
  const night = now >= dusk
  const minutes = night
    ? 22 * 60 + Math.floor(((now - dusk) * 540) / (40 * minute))
    : 7 * 60 + Math.floor(((now - dawn) * 900) / (200 * minute))
  return {
    night,
    next: night ? dawn + cycle : dusk,
    time: pad(Math.floor(minutes / 60) % 24) + ':' + pad(minutes % 60),
  }
}

export const weeklyResets = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
export type Reset = 'daily' | (typeof weeklyResets)[number]

export function resetWindow(region: string, now: number, reset: Reset) {
  const { resetZone } = calendarFor(region)
  const today = dateKey(now, resetZone)
  const target = reset === 'daily' ? weekday(today) : weeklyResets.indexOf(reset)
  const first = today - ((weekday(today) - target + 7) % 7) * day
  return {
    start: wallInstant(first, resetZone),
    next: wallInstant(first + (reset === 'daily' ? 1 : 7) * day, resetZone),
  }
}

export type TimerSlot = { time: string; days: number[] }
export type CustomTimer = {
  id: string
  name: string
  zone: string
  active: boolean
  slots: TimerSlot[]
}

export type Reminder = { name: string; at: number; timerId?: string }

// One timer can have multiple rows for different weekdays. Coalesce overlaps,
// including when a DST gap moves a reminder onto a second configured time.
export function reminderSpawns(timer: CustomTimer, start: number, end: number): Reminder[] {
  const unique = new Set<number>()
  if (
    !Number.isFinite(new Date(start - day).valueOf()) ||
    !Number.isFinite(new Date(end + day).valueOf()) ||
    start >= end
  )
    return []
  const last = dateKey(end - 1, timer.zone)
  for (let key = dateKey(start, timer.zone); key <= last; key += day) {
    for (const { time, days } of timer.slots) {
      if (!days.includes(weekday(key)) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) continue
      const [h, m] = time.split(':').map(Number)
      const at = wallInstant(key + h * hour + m * minute, timer.zone)
      if (at >= start && at < end) unique.add(at)
    }
  }
  return [...unique].sort((a, b) => a - b).map((at) => ({ name: timer.name, at, timerId: timer.id }))
}

export function groupSpawns<T extends Reminder>(spawns: T[]) {
  const groups = new Map<number, T[]>()
  for (const item of spawns) {
    const group = groups.get(item.at)
    if (group) group.push(item)
    else groups.set(item.at, [item])
  }
  return [...groups].sort(([a], [b]) => a - b).map(([at, items]) => ({ at, items }))
}

export const alarmMinutes = [0, 1, 3, 5, 10, 15, 30] as const

/** Return one alert per lead/instant, including all bosses at that instant. */
export function dueAlerts(events: Reminder[], leads: number[], last: number, now: number) {
  const due: { at: number; names: string[]; lead: number; trigger: number }[] = []
  for (const { at, items } of groupSpawns(events)) {
    for (const lead of new Set(leads)) {
      const trigger = at - lead * minute
      if (trigger <= last || trigger > now || now - trigger >= 90_000 || (lead > 0 && at <= now)) continue
      due.push({ at, names: items.map((x) => x.name), lead, trigger })
    }
  }
  return due.sort((a, b) => a.trigger - b.trigger)
}
