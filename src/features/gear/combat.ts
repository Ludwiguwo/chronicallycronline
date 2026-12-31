import { advantage, combatProfile, type Spec } from './character'
import { type Build, type Summary, calculate } from './build'
import { matches } from './stats'
import { bandByName, comparisonBands, softcapRank, type ZoneBand } from './comparisonZones'

import { magicDrAdjustment } from './railBase'
import { weaponTotals } from './railCaps'
import { spots, source } from '@/features/grind/catalog'

export interface Zone {
  name: string
  region: string
  ap: number
  dp?: number
  previousDp?: number
  total?: [number, number]
  level?: number
  guide: number
  cap?: number
  carry?: number
  capRef?: number
  capDate?: string
  adjusted?: boolean
}
// Use the same zone and cap snapshots as the grind tracker. The July 2025
// patch (8883) specifies 5% overflow. Treat it as a scenario assumption for
// later zones whose release notes give the cap but no overflow percentage.
export const zones: Zone[] = spots.flatMap((z) => {
  if (z.ap === null) return []
  return [
    {
      name: z.name,
      region: z.region,
      ap: z.ap,
      dp: z.dp ?? undefined,
      previousDp: z.previousDp,
      total: z.evidence?.total,
      guide: z.source,
      adjusted: z.adjusted,
      level: z.level,
      cap: z.cap,
      carry: z.cap ? 5 : undefined,
      capRef: z.capRef,
      capDate: z.capRef ? source(z.capRef).date : undefined,
    },
  ]
})
export const speciesNames = {
  normal: 'Neutral',
  human: 'Human',
  kama: 'Kamasylvian',
  demi: 'Demihuman',
  edania: 'Edanian',
}
export type Species = keyof typeof speciesNames
export interface Target {
  pvp: boolean
  zone: string
  favorites?: string[]
  species: Species
  cap: number
  carry: number
  dr: number
  hit: number
  critical: number
  back: number
  defender: string
  spec: Spec
  protected: boolean
  reduction: number
  otherWeapon: number
}
export function defaultTarget(pvp = false): Target {
  return {
    pvp,
    zone: pvp ? '' : 'Honglim Base',
    species: 'normal',
    cap: pvp ? 0 : 1080,
    carry: pvp ? 100 : 5,
    dr: 0,
    hit: 100,
    critical: 0,
    back: 0,
    defender: 'Warrior',
    spec: 'Awakening',
    protected: false,
    reduction: 0,
    otherWeapon: 0,
  }
}
export const asZone = (t: Target, z?: Zone): Target => ({
  ...t,
  zone: z?.name ?? '',
  cap: z?.cap ?? 0,
  carry: z?.carry ?? 100,
  species: (z && bandByName.get(z.name)?.species) ?? (z?.region.endsWith('Edania') ? 'edania' : 'normal'),
})
export function cappedAp(attack: number, cap: number, carry: number) {
  return cap > 0 && attack > cap ? cap + ((attack - cap) * Math.min(100, Math.max(0, carry))) / 100 : attack
}
export function zoneGaps(s: Summary, level: number, z: Zone, attack = s.pve) {
  return {
    level: Math.max(0, (z.level ?? 0) - level),
    ap: Math.max(0, z.ap - s.sheet),
    dp: Math.max(0, (z.dp ?? 0) - s.dp),
    gap: z.cap === undefined ? undefined : z.cap - attack,
  }
}
export type ZoneFilter = {
  query?: string
  region?: string
  order?: 'ap' | 'cap' | 'name'
  ready?: boolean
  known?: boolean
  onlyFavorites?: boolean
}
export function filterZones(s: Summary, level: number, favorites: string[], filter: ZoneFilter, list: Zone[] = zones) {
  const starred = new Set(favorites)
  return list
    .filter((z) => {
      if (filter.region && z.region !== filter.region) return false
      if (filter.known && z.cap === undefined) return false
      if (filter.onlyFavorites && !starred.has(z.name)) return false
      if (filter.ready) {
        const gap = zoneGaps(s, level, z)
        if (gap.ap || gap.dp || gap.level || !z.dp) return false
      }
      return matches(filter.query ?? '', z.name, z.region)
    })
    .sort((a, b) => {
      const pinned = Number(starred.has(b.name)) - Number(starred.has(a.name))
      const value = (z: Zone) => (filter.order === 'cap' ? (z.cap ?? Infinity) : filter.order === 'name' ? 0 : z.ap)
      return pinned || value(a) - value(b) || a.name.localeCompare(b.name, 'en')
    })
}
export function zoneProjection(b: Build, t: Target, z: Zone, s = calculate(b)) {
  const target = asZone(t, z)
  if (t.zone === z.name) target.species = t.species
  const { raw, effective } = project(b, target, s)
  return { ...zoneGaps(s, b.level, z, raw), raw, effective }
}
const clampRate = (n: number) => Math.min(100, Math.max(0, n))
// The public rows include the special bonus in both damage modifiers.
// Keep the displayed percentages and the expected damage factors together.
export function damageBonuses({ stats }: Summary) {
  return { critical: stats.critDmg + stats.special, back: stats.back + stats.special }
}

/**
 * Sensitivity model only. Baseline hit, crit and back attack chances are
 * inputs. No claims are made about the game engine's hidden damage formula.
 */
export function project(b: Build, t: Target, s = calculate(b), extraAP = 0, readout?: 'zoneAP' | 'damageAP') {
  const { stats } = s
  const species = t.pvp ? 0 : stats.species + stats[t.species === 'normal' ? 'animal' : t.species]
  // Sensitivity analysis for skills which use a contribution from the other
  // weapon. Brackets still use the displayed stat of the active specialization.
  const other = b.spec === 'Awakening' ? s.ap : s.aap
  const blend = ((other - s.sheet) * clampRate(t.otherWeapon ?? 0)) / 100
  const attack = t.pvp ? s.pvp : readout ? weaponTotals(s, b.spec === 'Awakening')[readout] : s.pve
  const adjusted = attack + blend + species + extraAP
  const raw = readout === 'zoneAP' && !t.pvp ? adjusted : Math.max(0, adjusted)
  const effective = t.pvp ? raw : cappedAp(Math.max(0, raw), t.cap, t.carry)
  const attacker = combatProfile(b.cls, b.spec)
  const defender = combatProfile(t.defender, t.spec)
  const classBonus = t.pvp ? advantage(attacker.role, defender.role) : 0
  const armor = t.pvp && t.protected ? (defender.armor ?? 0) : 0
  const reduction = clampRate(t.reduction)
  const dr = Math.max(0, t.dr + stats.targetDr)
  // The paired PvE calculator takes an absolute chance on each side.
  // The independent attack index starts from a pre-bonus assumption.
  const crit = clampRate(t.critical + (readout === 'damageAP' ? 0 : stats.crit))
  const hit = clampRate(t.hit + stats.accuracyRate - stats.targetEva)
  const back = clampRate(t.back)
  const bonuses = damageBonuses(s)
  const critFactor = 1 + (crit / 100) * (1 + bonuses.critical / 100)
  const backFactor = 1 + (back / 100) * ((t.pvp ? 0.2 : 0.5) + bonuses.back / 100)
  const factor =
    (hit / 100) * critFactor * backFactor * (1 + classBonus / 100) * (1 - armor / 100) * (1 - reduction / 100)
  const index = Math.max(0, effective - dr) * Math.max(0, factor)
  return {
    raw,
    effective,
    wasted: raw - effective,
    dr,
    crit,
    hit,
    back,
    attacker,
    defender,
    classBonus,
    armor,
    factor,
    index,
    blend,
  }
}

// Preserve published sheet recommendations separately from community AP
// bands. A missing sheet recommendation must never count as a zero-AP area.
export type Area = {
  name: string
  label: string
  region: string
  zone?: Zone
  band?: ZoneBand
  species: Species
  cap?: number
  carry?: number
}
const guides = new Map(zones.map((z) => [z.name, z]))
function area(name: string, band?: ZoneBand): Area {
  const zone =
    guides.get(name) ?? (name.endsWith('Dark Energy Floodlands') ? guides.get('Dark Energy Floodlands') : undefined)
  return {
    name,
    label: band?.label ?? name,
    region: band?.region ?? zone!.region,
    zone,
    band,
    species: band?.species ?? (zone?.region.endsWith('Edania') ? 'edania' : 'normal'),
    cap: zone?.cap ?? band?.cap,
    carry: zone?.carry ?? band?.carry,
  }
}
export const areas = [
  ...comparisonBands.map((band) => area(band.name, band)),
  ...zones.filter((z) => !bandByName.has(z.name)).map((z) => area(z.name)),
]
export const areaByName = new Map(areas.map((z) => [z.name, z]))
// Optimizer recommendations need both change points. Keep guide-only rows
// and Black Shrine calamities on the complete Caps page.
export const optimizerMinCap = 1000
export type GrindArea = Area & { band: ZoneBand; cap: number; carry: number }
export const optimizerAreas = areas
  .filter(
    (area): area is GrindArea =>
      !!area.band &&
      area.cap != null &&
      area.carry != null &&
      area.cap >= optimizerMinCap &&
      !/ C\d+\//.test(area.name),
  )
  .sort((a, b) => b.cap - a.cap || (softcapRank.get(a.name) ?? 0) - (softcapRank.get(b.name) ?? 0))
export const optimizerAreaByName = new Map(optimizerAreas.map((area) => [area.name, area]))
export function spotLink(area: GrindArea) {
  return '/character/default/gear-optimizer?' + new URLSearchParams({ zone: area.name })
}
// Integrate the three marginal contribution bands. Applying the rate of
// the last point to an entire upgrade would misprice threshold crossings.
export function spotPower(ap: number, area: GrindArea) {
  const n = Math.max(0, ap)
  return (
    Math.min(n, area.band.initial) * 0.02 +
    Math.max(0, Math.min(n, area.cap) - area.band.initial) +
    (Math.max(0, n - area.cap) * area.carry) / 100
  )
}
const regionOrder = [...new Set(areas.map((z) => z.region))]
const areaOrder = new Map(areas.map((a, i) => [a.name, i]))
export function areaTarget(t: Target, a?: Area): Target {
  return { ...t, zone: a?.name ?? '', species: a?.species ?? 'normal', cap: a?.cap ?? 0, carry: a?.carry ?? 100 }
}
// Keep the generic simulation neutral for callers that supply their own
// scenario. The zone UI starts with the actual species on its selected row.
export function initialTarget(pvp = false) {
  const t = defaultTarget(pvp)
  return pvp ? t : areaTarget(t, areaByName.get(t.zone))
}
export const speciesOrder = ['normal', 'human', 'kama', 'demi', 'edania'] as const
export function speciesPower(
  b: Build,
  t: Target,
  s = calculate(b),
  extraAP = 0,
  readout: 'zoneAP' | 'damageAP' = 'zoneAP',
) {
  const base = project(b, { ...t, pvp: false, species: 'normal' }, s, extraAP)
  const attack = weaponTotals(s, b.spec === 'Awakening')[readout] + base.blend + extraAP
  // The zone worksheet is a signed AP balance. Its displayed value is
  // rounded down, but comparisons use the full balance, including fractions.
  const balance = (ap: number) => readout === 'zoneAP' ? ap : Math.max(0, ap)
  const power = (species: Species) =>
    balance(attack + s.stats.species + s.stats[species === 'normal' ? 'animal' : species])
  return {
    monster: balance(attack),
    human: power('human'),
    kama: power('kama'),
    normal: power('normal'),
    demi: power('demi'),
    edania: power('edania'),
  }
}

export const readinessLabels = { achieved: 'Achieved', doable: 'Doable', low: 'AP too low', unknown: 'Unknown' }
export type Readiness = keyof typeof readinessLabels
export function bandStatus(ap: number, a: Area): Readiness {
  if (a.cap === undefined) return 'unknown'
  // Both endpoints are orange in the public AP cap view.
  if (ap > a.cap) return 'achieved'
  return a.band ? (ap >= a.band.initial ? 'doable' : 'low') : 'unknown'
}
// The public damage comparison has a two-point adjustment and a floor
// equal to the integer part of 2% of the initial threshold. Keep these out
// of the published AP caps and the generic attack index. See the sampled
// zone results in tests/gear-analysis-zones.test.mjs.
export function bandDamage(ap: number, band: ZoneBand, shred: number, dr = 0) {
  const beforeDefense = cappedAp(Math.max(0, ap - 2), band.cap, band.carry)
  return Math.max(Math.floor(band.initial * 0.02), beforeDefense - band.initial - dr + shred)
}
export type AttackAdjustments = { critical: number; back: number; extraAP: number }
export function areaProjection(
  b: Build,
  target: Target,
  a: Area,
  s = calculate(b),
  side: AttackAdjustments = { critical: target.critical, back: target.back, extraAP: 0 },
  debuff?: number,
  extraDebuff = 0,
) {
  const t = areaTarget(target, a)
  if (a.name === target.zone) t.species = target.species
  const p = project(b, { ...t, critical: side.critical, back: side.back }, s, side.extraAP, 'damageAP')
  const gap = a.cap === undefined ? undefined : a.cap - p.raw
  const status = bandStatus(p.raw, a)
  const shred = (debuff ?? -s.stats.targetDr) + extraDebuff
  const dr = Math.max(0, target.dr - shred)
  const beforeModifiers = a.band ? bandDamage(p.raw, a.band, shred, target.dr) : Math.max(0, p.effective - dr)
  const tooLow = !!a.band && p.raw < a.band.initial
  const index = beforeModifiers * Math.max(0, p.factor)
  return { ...p, dr, index, gap, status, tooLow, species: t.species }
}

export type DuelSkill = 'Succession' | 'Awakening' | 'Absolute'
export type Modifier = 'none' | 'back' | 'down' | 'air'
export type DuelSettings = {
  skill: DuelSkill
  modifier: Modifier
  skillPercent: number
  hits: number
  pvpPercent: number
  protected: boolean
  accuracy?: number
  evasion?: number
  crit?: number
  critDamage?: number
  extraDamage?: number
  health?: number
  dr?: number
  reduction?: number
}
export const defaultDuel: DuelSettings = {
  skill: 'Succession',
  modifier: 'down',
  skillPercent: 10500,
  hits: 3,
  pvpPercent: 30,
  protected: false,
}
// When the public calculator opens, several fields contain example values.
// Clearing a field uses the corresponding equipped stat, even after switching builds.
export const guestDuel: DuelSettings = {
  ...defaultDuel,
  skill: 'Awakening',
  accuracy: 800,
  evasion: 400,
  critDamage: 15,
  crit: 100,
  health: 4000,
  dr: 37,
}
export function duelHit(accuracy: number, evasion: number, bonus = 0) {
  return Math.max(10, Math.min(100, 67 + (accuracy - evasion) / 4 + bonus))
}
// The comparison page shows only Melee and Magic defense. Ranged
// attackers still benefit from Ranged AP in calculate(). The guest
// calculator places both Agent styles in Pulverizer.
export function duelProfile(b: Pick<Build, 'cls' | 'spec'>) {
  const profile = combatProfile(b.cls, b.spec)
  return {
    ...profile,
    role: b.cls === 'Agent' ? ('Pulverizer' as const) : profile.role,
    type: profile.type === 'Magic' ? ('Magic' as const) : ('Melee' as const),
  }
}
// Fitted inside the rounding intervals of the public high-multiplier
// observations (99,999% x 99). Keep the two scales separate from the
// publisher's class bonus used in the generic projection.
const duelScale = 0.04812282561
const favoredDuelScale = 0.0508175745
const duelOffset = 2
export function duel(attacking: Build, defending: Build, settings: DuelSettings = defaultDuel) {
  const main = calculate({ ...attacking, spec: 'Succession' })
  const awake = calculate({ ...attacking, spec: 'Awakening' })
  const a = settings.skill === 'Awakening' ? awake : main
  const d = calculate(defending)
  const attacker = duelProfile(attacking)
  const defender = duelProfile(defending)
  const armor = settings.protected ? (defender.armor ?? 0) : 0
  const scale = advantage(attacker.role, defender.role) ? favoredDuelScale : duelScale
  const classBonus = Number(((scale / duelScale - 1) * 100).toFixed(2))
  const magic = attacker.type === 'Magic'
  // calculate() has already included the damage-type AP and accuracy.
  // Weapon AP ranges can leave half a point under the displayed sheet.
  const pvpAP = weaponTotals(main, false).cappedPvp
  const pvpAAP = weaponTotals(awake, true).cappedPvp
  const typeEvasion = magic ? d.stats.magicEva : d.stats.meleeEva
  const typeDR = magic ? d.stats.magicDr + magicDrAdjustment(defending.cls) : d.stats.meleeDr
  const accuracy = settings.accuracy ?? a.stats.accuracy + d.stats.targetAccuracyFlat
  const evasion = settings.evasion ?? d.stats.eva + typeEvasion + a.stats.targetEvaFlat
  const hit = duelHit(
    accuracy,
    evasion,
    a.stats.accuracyRate - a.stats.targetEva - d.stats.evaRate + d.stats.targetAccuracy,
  )
  const crit = clampRate(settings.crit ?? a.stats.crit)
  const critDamage = settings.critDamage ?? a.stats.critDmg + a.stats.special
  const mod = settings.modifier
  const extraDamage = mod === 'none' ? 0 : (settings.extraDamage ?? a.stats[mod] + a.stats.special)
  const modifier = (mod === 'none' ? 1 : mod === 'air' ? 1.7 : 1.2) + extraDamage / 100
  const health = Math.max(0, settings.health ?? d.stats.hp)
  const dr = Math.max(0, settings.dr ?? d.dr + typeDR)
  const reduction = clampRate(settings.reduction ?? d.dpRate)
  const split = settings.skill === 'Absolute' ? 0 : 0.3
  const blend = split ? ((settings.skill === 'Awakening' ? main : awake).sheet - a.sheet) * split : 0
  // The all-species bonus (e.g. three Zereth pieces) enters each PvE
  // species total. The public duel uses the adventurer totals alone.
  const attack = Math.max(0, (settings.skill === 'Awakening' ? pvpAAP : pvpAP) + d.stats.targetPvp + blend - duelOffset)
  const floor = attack * 0.05
  const net = Math.max(floor, attack - Math.max(0, dr + a.stats.targetDr))
  // Evaded attacks are scaled by hit rate, with the same minimum damage
  // as a landed attack. Below that floor, changing evasion has no effect.
  const rate = hit / 100
  const expected = net * rate + Math.max(floor, net * rate) * (1 - rate)
  const factor = (1 - armor / 100) * (1 - reduction / 100) * (1 + (crit / 100) * (1 + critDamage / 100)) * modifier
  const damage = Math.max(
    0,
    ((((expected * scale * settings.skillPercent) / 100) * settings.hits * settings.pvpPercent) / 100) * factor,
  )
  return {
    main,
    awake,
    pvpAP,
    pvpAAP,
    attacker,
    defender,
    accuracy,
    evasion,
    hit,
    crit,
    critDamage,
    extraDamage,
    health,
    dr,
    reduction,
    armor,
    classBonus,
    blend,
    attack,
    damage,
    portion: health > 0 ? (100 * damage) / health : undefined,
  }
}

export type AreaFilters = Omit<ZoneFilter, 'order'> & {
  order?: 'region' | 'ap' | 'cap' | 'name' | 'initial' | 'gap'
  descending?: boolean
  status?: Readiness | ''
  statuses?: Readiness[]
  bandsOnly?: boolean
}
export function capRows(b: Build, t: Target, s = calculate(b), extraAP = 0, filter: AreaFilters = {}) {
  const starred = new Set(t.favorites)
  const power = speciesPower(b, t, s, extraAP)
  const rows = areas
    .map((a) => {
      const species = a.name === t.zone ? t.species : a.species
      const raw = power[species]
      return {
        area: a,
        species,
        raw,
        starred: starred.has(a.name),
        group: starred.has(a.name) ? 'Favorites' : a.region,
        gaps: a.zone ? zoneGaps(s, b.level, a.zone, raw) : undefined,
        gap: a.cap !== undefined ? a.cap - raw : undefined,
        effective: a.cap !== undefined ? cappedAp(Math.max(0, raw), a.cap, a.carry ?? 100) : undefined,
        status: bandStatus(raw, a),
      }
    })
    .filter(({ area: a, status, gaps, starred, species }) => {
      if (filter.bandsOnly && !a.band) return false
      if (filter.statuses?.length && !filter.statuses.includes(status)) return false
      if (filter.region && filter.region !== a.region) return false
      if (filter.onlyFavorites && !starred) return false
      if (filter.known && a.cap === undefined) return false
      if (filter.ready && (!gaps || !a.zone?.dp || gaps.ap || gaps.level || gaps.dp)) return false
      if (filter.status && status !== filter.status) return false
      return matches(filter.query ?? '', a.name, a.label, a.region, a.zone?.region, speciesNames[species])
    })
  const value = ({ area, gap }: (typeof rows)[number]) =>
    filter.order === 'ap'
      ? area.zone?.ap
      : filter.order === 'cap'
        ? area.cap
        : filter.order === 'initial'
          ? area.band?.initial
          : filter.order === 'gap'
            ? gap
            : 0
  const regions = [...regionOrder]
  if (filter.descending) {
    // The alternate group order places Morning Light before Ulukita.
    const m = regions.indexOf('Morning Light')
    const u = regions.indexOf('Ulukita')
    if (m >= 0 && u >= 0) {
      regions[m] = 'Ulukita'
      regions[u] = 'Morning Light'
    }
  }
  return rows.sort((a, b) => {
    const pin = Number(b.starred) - Number(a.starred)
    if (pin && filter.order !== 'cap') return pin
    const direction = filter.descending ? -1 : 1
    const rank = (z: Area) => softcapRank.get(z.name) ?? areaOrder.get(z.name)!
    const tie = rank(a.area) - rank(b.area)
    if (!filter.order || filter.order === 'region') {
      const region = regions.indexOf(a.area.region) - regions.indexOf(b.area.region)
      if (region) return direction * region
      if (a.area.band && b.area.band) return direction * (a.area.band.cap - b.area.band.cap) || tie
      return areaOrder.get(a.area.name)! - areaOrder.get(b.area.name)!
    }
    if (filter.order === 'name') return direction * a.area.label.localeCompare(b.area.label, 'en')
    const x = value(a),
      y = value(b)
    if ((x === undefined) !== (y === undefined)) return x === undefined ? 1 : -1
    if (filter.order === 'gap' && x !== undefined && y !== undefined) {
      // Still-reachable thresholds first, then completed zones by surplus.
      return Number(x < 0) - Number(y < 0) || direction * (Math.abs(x) - Math.abs(y)) || tie
    }
    return direction * ((x ?? 0) - (y ?? 0)) || tie
  })
}

export function relativeDamage(left: number, right: number) {
  return left > 0 ? (right / left - 1) * 100 : undefined
}
