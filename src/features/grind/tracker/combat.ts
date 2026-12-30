import exp from './data/experience.json'
import roster from './data/monsters.json'
import { bySpotId } from './locations'
import { levelFigures } from './journey'
import { abbreviated, number } from './stats'

type Enemy = [name: string, level: number, amount: number, portrait: string, rank: number]
type Sample = [low: number, high: number, sessions: number, monsters: Enemy[]]
const samples = roster as unknown as Record<string, Sample>
export const experienceZones = exp.observations.map((row) => {
  const id = String(row[0]),
    spot = bySpotId.get(id)!
  const [low, high, sessions, enemies] = samples[id]
  const monsters = enemies.map(([name, level, base, image, rank]) => ({ name, level, base, image, rank }))
  const normal = monsters.filter((m) => m.rank === 0)
  // Zephyros Castle has no common-grade portrait. The Shadow Priest
  // is the only member whose reward reproduces the observed session rate.
  const counted = normal.length ? normal : monsters.filter((m) => m.name === 'Zephyros Shadow Priest')
  return {
    id,
    spot,
    level: Number(row[1]),
    median: Number(row[2]),
    low,
    high,
    sessions,
    monsters,
    counted,
    largest: counted.reduce((a, b) => (a.base >= b.base ? a : b)),
  }
})
export type ExperienceZone = (typeof experienceZones)[number]
export type ExpSettings = {
  level: number
  progress: number
  bonus: number
  ap: number
  dp: number
  kills: Record<string, number>
}
export const defaultExp: ExpSettings = { level: 62, progress: 0, bonus: 0, ap: 0, dp: 0, kills: {} }
export type ExpColumn = 'spot' | 'ap' | 'kills' | 'hourly' | 'pct' | 'minutes'
export type ExpSort = { key: ExpColumn; ascending: boolean }
export function expLeft({ level, progress }: ExpSettings) {
  const requirement = levelFigures.get(level)?.required
  return requirement === undefined ? undefined : (requirement * (100 - Math.max(0, Math.min(progress, 100)))) / 100
}
export function forecastZone(zone: ExperienceZone, settings: ExpSettings) {
  const figures = levelFigures.get(settings.level)
  const cap = figures ? (figures.required * figures.cap) / 100 : undefined
  const bonus = 1 + Math.min(1e8, Math.max(0, settings.bonus)) / 100
  const reward = (base: number) => Math.min(base * bonus, cap ?? Number.MAX_SAFE_INTEGER)
  // Apply the cap individually. Averaging the base rewards first would
  // overstate the return between the first and last monster hitting the cap.
  const average = zone.counted.reduce((sum, m) => sum + reward(m.base), 0) / zone.counted.length
  const custom = settings.kills[zone.id] > 0
  const kills = custom ? Math.min(settings.kills[zone.id], 1e8) : zone.median
  const hourly = kills * average
  const pct = figures ? (hourly * 100) / figures.required : 0
  const remaining = expLeft(settings)
  const minutes = remaining !== undefined && hourly > 0 ? (60 * remaining) / hourly : 0
  const maxBuff = cap === undefined ? undefined : Math.max(0, Math.floor((cap / zone.largest.base - 1) * 100))
  return { ...zone, ap: zone.spot.ap, custom, kills, average, hourly, pct, minutes, cap, maxBuff, reward }
}
export type ExpRow = ReturnType<typeof forecastZone>
export function combatTable(settings: ExpSettings, order: ExpSort = { key: 'hourly', ascending: false }) {
  // Both public ceiling filters include a 50-point margin above the input.
  const rows = experienceZones
    .filter(
      ({ spot }) => (!settings.ap || spot.ap <= settings.ap + 50) && (!settings.dp || spot.dr <= settings.dp + 50),
    )
    .map((zone) => forecastZone(zone, settings))
  const key = !levelFigures.has(settings.level) && ['pct', 'minutes'].includes(order.key) ? 'hourly' : order.key
  const sign = order.ascending ? 1 : -1
  return rows.sort((a, b) => sign * (key === 'spot' ? a.spot.name.localeCompare(b.spot.name, 'en') : a[key] - b[key]))
}
export function expShort(n: number) {
  return abbreviated(Math.round(n), n >= 1e9 ? 2 : 1)
}
export function expTime(value: number) {
  const minutes = Math.round(value)
  return number(Math.floor(minutes / 60)) + 'h ' + (minutes % 60) + 'm'
}
