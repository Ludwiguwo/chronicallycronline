import { killCap, timeToLevel, type Sample } from './insights'

/** PC guide examples, not a fitted level curve. See docs/grind.md for the dated sources. */
export const levelRequirements = new Map([[64, 12_462_690_150]])
export const partyRates = [
  { size: 1, total: 100, share: 100 },
  { size: 2, total: 120, share: 60 },
  { size: 3, total: 150, share: 50 },
  { size: 4, total: 200, share: 50 },
  { size: 5, total: 250, share: 50 },
] as const

export type LevelInput = { total?: number; exact?: number }
export type LevelInfo = ReturnType<typeof levelInfo>
export type Observation = Pick<Sample, 'seconds' | 'exp' | 'expBonus' | 'kills'>
export type TimedPlan = { label: string; readings: Observation[]; killsHourly?: number }
export type MonsterPlan = { label: string; base: number; killsHourly: number }
export type ExpPlan = TimedPlan | MonsterPlan
export const validBonus = (n: number) => Number.isFinite(n) && n >= 0 && n <= 10_000
export const validAmount = (n: number) => Number.isSafeInteger(n) && n > 0
export const validRate = (n: number) => Number.isFinite(n) && n > 0 && n <= Number.MAX_SAFE_INTEGER

/** An explicit zero clears the guide value. Restoring it requires removing the override. */
export function levelInfo(level: number, input: LevelInput = {}) {
  const approximate = killCap(level)
  const total = input.total ?? levelRequirements.get(level) ?? 0
  const exact = input.exact ?? 0
  const valid =
    !!approximate &&
    (!total || validAmount(total)) &&
    (!exact || validAmount(exact)) &&
    (!total || exact <= total) &&
    Number.isFinite(total + exact)
  const limit = valid && total && exact ? (exact / total) * 100 : valid ? approximate : 0
  const rawCap = valid ? exact || (total * approximate) / 100 : 0
  return {
    level,
    total,
    exact,
    valid,
    limit,
    rawCap,
    approximate,
    published: !('total' in input) && levelRequirements.has(level),
  }
}

export function remaining(info: LevelInfo, progress: number, pace = 0) {
  if (!info.valid || !Number.isFinite(progress) || progress < 0 || progress > 100) return null
  const left = 100 - progress
  const seconds = timeToLevel(info.level, progress, pace)
  // Avoid a phantom extra kill at a decimal boundary such as 99.99%.
  const unitsLeft = (total: number) => {
    if (left === 0) return 0
    const raw = (total * left) / 100
    const nearest = Math.round(raw)
    const units = Math.abs(raw - nearest) < Number.EPSILON * total * 2 ? nearest : Math.ceil(raw)
    return Math.max(1, units)
  }
  return {
    seconds: seconds !== null && Number.isSafeInteger(seconds) ? Math.max(left ? 1 : 0, seconds) : null,
    exp: info.total ? unitsLeft(info.total) : null,
    minimumKills: unitsLeft(100 / info.limit),
  }
}

function usefulBonus(limit: number, base: number) {
  const n = (limit / base - 1) * 100
  return limit > 0 && base > 0 && Number.isFinite(n) ? Math.max(0, n) : null
}

/** Base is the unbuffed solo value. Party share must never be applied to a measured run. */
export function monsterPace(info: LevelInfo, base: number, killsHourly: number, bonus: number, party: number) {
  const rate = partyRates.find((p) => p.size === party)
  if (!info.valid || !rate || !validRate(base) || !validBonus(bonus)) return null
  const share = (base * rate.share) / 100
  const raw = share * (1 + bonus / 100)
  const perKill = info.rawCap ? Math.min(raw, info.rawCap) : null
  const hourly = perKill !== null && validRate(killsHourly) ? perKill * killsHourly : null
  const percent = hourly !== null && info.total ? (hourly / info.total) * 100 : null
  return {
    share,
    raw,
    perKill,
    hourly,
    percent,
    capped: perKill !== null && raw >= info.rawCap,
    useful: usefulBonus(info.rawCap, share),
  }
}

export function validObservation(run: Observation) {
  return (
    run.exp > 0 &&
    run.exp <= 100 &&
    run.seconds >= 0.6 &&
    run.seconds <= 7 * 86400 &&
    validBonus(run.expBonus) &&
    Number.isInteger(run.kills) &&
    run.kills >= 0 &&
    run.kills <= 100_000_000
  )
}

/** Keep actual gains intact. Apply a changed bonus to each run before pooling its time.
 * A different kill speed can only be evaluated from runs that counted monsters. */
export function samplePace(info: LevelInfo, observations: readonly Observation[], target: number | null, speed = 0) {
  let seconds = 0,
    count = 0,
    kills = 0,
    countedSeconds = 0,
    gain = 0,
    countedGain = 0,
    countedRuns = 0
  let low = Infinity,
    high = 0,
    firstLimit = Infinity,
    lastLimit = 0,
    clipped = false,
    uncertain = false,
    inconsistent = false,
    atLimit = false
  if (info.valid && (target === null || validBonus(target)) && (speed === 0 || validRate(speed))) {
    for (const run of observations) {
      if (!validObservation(run) || (speed && !run.kills)) continue
      const observed = run.exp
      const max = info.limit * run.kills
      const changed = target !== null && target !== run.expBonus
      const scaled = changed ? observed * ((100 + target) / (100 + run.expBonus)) : observed
      let projected = scaled
      if (run.kills) {
        countedRuns++
        kills += run.kills
        countedSeconds += run.seconds
        if (observed >= max - Math.abs(max) * 1e-10) atLimit = true
        if (observed > max + Math.abs(max) * 1e-10) inconsistent = true
        // A mixed group can hit its first limit well before all runs have reached theirs.
        const threshold = usefulBonus(max, observed / (1 + run.expBonus / 100))
        if (threshold !== null) {
          firstLimit = Math.min(firstLimit, threshold)
          lastLimit = Math.max(lastLimit, threshold)
        }
        if (changed && scaled > max) {
          projected = max
          clipped = true
        }
        countedGain += projected
      } else if (changed) uncertain = true
      seconds += run.seconds
      count++
      gain += projected
      const perHour = speed ? (projected / run.kills) * speed : (projected * 3600) / run.seconds
      low = Math.min(low, perHour)
      high = Math.max(high, perHour)
    }
  }
  const percentPerKill = kills ? countedGain / kills : null
  const percent = speed && percentPerKill !== null ? percentPerKill * speed : seconds ? (gain * 3600) / seconds : null
  const inferred = !atLimit && countedRuns === count && Number.isFinite(firstLimit)
  return {
    count,
    seconds,
    kills,
    countedRuns,
    countedSeconds,
    clipped,
    uncertain,
    inconsistent,
    atLimit,
    low: count ? low : null,
    high: count ? high : null,
    firstLimit: inferred ? firstLimit : null,
    useful: inferred ? lastLimit : null,
    killsHourly: countedSeconds ? speed || (kills * 3600) / countedSeconds : null,
    perKill: percentPerKill !== null && info.total ? (percentPerKill * info.total) / 100 : null,
    hourly: percent !== null && info.total ? (percent * info.total) / 100 : null,
    percentPerKill,
    percent,
  }
}

export function samplesBySpot(samples: Sample[], level: number, className = '') {
  const groups = new Map<string, Sample[]>()
  for (const s of samples) {
    if (s.mode !== 'pve' || s.level !== level || (className && s.className !== className) || (!s.exp && !s.kills))
      continue
    const list = groups.get(s.spot)
    if (list) list.push(s)
    else groups.set(s.spot, [s])
  }
  return groups
}

/** Zero-gain runs are still useful as a kill count for a monster-based projection. */
export function countPace(runs: readonly Observation[]) {
  let kills = 0,
    seconds = 0
  for (const run of runs) {
    if (!Number.isSafeInteger(run.kills) || run.kills <= 0 || !validRate(run.seconds)) continue
    kills += run.kills
    seconds += run.seconds
  }
  return seconds ? (kills * 3600) / seconds : 0
}
