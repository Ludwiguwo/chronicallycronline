import { calculate, withPiece, type Build, type Summary } from './build'
import { project, optimizerAreaByName, spotPower, type Target } from './combat'
import { buffById, buffFamilies, buffCategory, buffs, buffConflicts, selectBuff } from './consumables'
import { activeCrystals, crystals, crystalError, crystalSetCount, crystalSets, lockReason } from './crystals'
import { reforgeRows } from './equipment'
import { huntingOverview, totalHuntingMastery } from './hunting'
import { compareEquipment, type ItemLine } from './comparisonRows'
import {
  canTestSets,
  canUseStones,
  optimizerStoneSlots,
  merit,
  preservesApDp,
  withReforges,
  type Objective,
} from './optimizer'
import { reforgeable, weaponSlots } from './presets'
import { type Stat } from './stats'
import { recipePlans, stoneChoices } from './stonePlans'

export const categories = ['Crystals', 'Consumables', 'Lightstones', 'Reforge stones'] as const
export type Category = (typeof categories)[number]
export interface SearchOptions {
  objective: Objective
  categories: readonly Category[]
  fillOnly: boolean
  amplified: boolean
  han: boolean
  keepDefense: boolean
  keepHuntingBracket: boolean
  buffLimit?: number
  useSpotBands?: boolean
}
export const standardSearch: SearchOptions = {
  objective: 'output',
  categories,
  fillOnly: false,
  amplified: false,
  han: false,
  keepDefense: false,
  keepHuntingBracket: false,
  buffLimit: 1,
}
const candidates = new Map(buffFamilies.map(family=>[family,buffs.filter(item=>
  buffCategory(item)===family && !item.name.includes('Immortal:') && !item.tooltipOnly && Object.keys(item.stats).length
)]))
const limitFor = (limit=1) => Math.max(1,Math.min(8,Math.floor(limit)||1))
function selectedBuffs(b: Build) {
  return b.session.ids.map(id=>buffById.get(id)!)
}
export function eligibleSlots(b: Build, fillOnly: boolean, buffLimit=1) {
  const weapons = weaponSlots.filter(
    (slot) => reforgeable(b.gear[slot]) && (!fillOnly || (b.gear[slot]?.reforges?.length ?? 0) < 5),
  )
  const sockets = b.crystals.flatMap((id, i) => ((fillOnly && id) || lockReason(i, b.gear, b.unlocks) ? [] : [i]))
  const active = selectedBuffs(b)
  const groups = b.buffsOn
    ? buffFamilies.filter((group) => {
        const options=candidates.get(group)!
        const count=active.filter(item=>buffCategory(item)===group).length
        if(!options.length||count>limitFor(buffLimit))return false
        return !fillOnly || (count<limitFor(buffLimit) && options.some(item=>!active.some(other=>buffConflicts(other,item))))
      })
    : []
  const stones = optimizerStoneSlots(b, fillOnly)
  return { weapons, sockets, groups, stones }
}
export function loadoutProjection(b: Build, t: Target, s: Summary, options: SearchOptions) {
  const area = options.useSpotBands && !t.pvp ? optimizerAreaByName.get(t.zone) : undefined
  if (!area) return project(b, t, s)
  const p = project(b, t, s, 0, 'zoneAP')
  const effective = spotPower(p.raw, area)
  return { ...p, effective, index: Math.max(0, effective - p.dr) * p.factor }
}
function* buffPlans(b: Build, group: string, limit: number, locked: Set<number>) {
  const current=selectedBuffs(b)
  const same=current.filter(item=>buffCategory(item)===group)
  if(same.length>limit)return
  const edit=(ids:number[])=>({...b,session:{...b.session,ids}})
  for (const item of candidates.get(group)!) {
    if (b.session.ids.includes(item.id)) continue
    const replaced=current.filter(other=>buffConflicts(other,item))
    if(replaced.some(other=>locked.has(other.id)))continue
    const ids=selectBuff(b.session.ids,item.id)
    if(same.length<limit||same.some(other=>replaced.includes(other)))yield edit(ids)
    else for(const previous of same) {
      if(!locked.has(previous.id))yield edit(ids.filter(id=>id!==previous.id))
    }
  }
  for(const previous of same)if(!locked.has(previous.id))yield edit(selectBuff(b.session.ids,previous.id))
}
function* crystalPlans(b: Build, i: number) {
  for (const { id } of crystals) {
    if (id === b.crystals[i] || crystalError(b.crystals, i, id)) continue
    yield { ...b, crystals: b.crystals.toSpliced(i, 1, id) }
  }
  if (b.crystals[i]) yield { ...b, crystals: b.crystals.toSpliced(i, 1, 0) }
}
// A single edit can miss a two- or four-piece bonus. Also test a jump to
// each threshold, using the least costly eligible sockets for the group.
export function* crystalSetPlans(b: Build, open: number[], t: Target, objective: Objective) {
  const active = activeCrystals(b.crystals, b.gear, b.unlocks)
  const ranked = open
    .filter((i) => i < 16)
    .map((i) => ({ i, without: merit({ ...b, crystals: b.crystals.toSpliced(i, 1, 0) }, t, objective) }))
    .sort((a, c) => c.without - a.without || Number(!!b.crystals[a.i]) - Number(!!b.crystals[c.i]))
  for (const set of crystalSets) {
    const missing = set.count - crystalSetCount(active, set.group)
    if (missing < 1) continue
    // HAN and Ultimate count toward one bonus but have separate limits.
    for (const chosen of crystals) {
      if (!crystalSetCount([chosen.id], set.group)) continue
      const next = [...b.crystals]
      let needed = missing
      for (const { i } of ranked) {
        if (crystalSetCount([next[i]], set.group) || crystalError(next, i, chosen.id)) continue
        next[i] = chosen.id
        if (--needed === 0) break
      }
      if (needed === 0) yield { ...b, crystals: next }
    }
  }
}
function* stonePlans(b: Build, i: number, amplified: boolean) {
  for (const stone of stoneChoices(amplified)) {
    if (stone.id !== b.stones[i] && canUseStones(b, [stone.id]))
      yield { ...b, stones: b.stones.toSpliced(i, 1, stone.id) }
  }
}
function* fullSets(b: Build, amplified: boolean, fillOnly: boolean, initial: Build) {
  if (!canTestSets(b)) return
  const base = fillOnly ? { ...b, stones: initial.stones } : b
  for (const { stones } of recipePlans(base, amplified, fillOnly, true))
    if (canUseStones(b, stones)) yield { ...b, stones }
}
// Only these families enter the corresponding projection. An occupied row
// keeps its other stones when there is capacity and never loses a HAN grade.
const families: Record<Objective, readonly Stat[]> = {
  output: ['ap', 'crit', 'critDmg', 'back'],
  power: ['ap'],
  accuracy: ['accuracy'],
  dr: ['dr'],
  hp: ['hp'],
  mastery: [],
  hunting: [],
  huntingExp: [],
}
function* reforgePlans(b: Build, slot: (typeof weaponSlots)[number], options: SearchOptions, initial: Build) {
  const piece = b.gear[slot]!
  const original = initial.gear[slot]?.reforges ?? []
  const fixed = options.fillOnly ? original : []
  const prev = piece.reforges ?? []
  const choices = reforgeRows.flatMap(([key], i) => {
    if (!families[options.objective].includes(key) || fixed.some((id) => id % 11 === i)) return []
    return [options.han || original.includes(i + 11) ? i + 11 : i]
  })
  for (let mask = 1; mask < 1 << choices.length; mask++) {
    const desired = choices.filter((_, i) => mask & (1 << i))
    if (desired.length + fixed.length > 5) continue
    const keep = prev.filter((n) => !fixed.includes(n) && !desired.some((d) => d % 11 === n % 11))
    const row = [...fixed, ...desired, ...keep].slice(0, 5)
    if (row.length === prev.length && row.every((id) => prev.includes(id))) continue
    const additions = row.filter((n) => !prev.includes(n))
    const reforges = prev
      .map((id) => (row.includes(id) ? id : additions.shift()))
      .filter((id): id is number => id !== undefined)
    yield withPiece(b, slot, withReforges(piece, [...reforges, ...additions]))
  }
}
type Evaluation = { build: Build; summary: Summary; value: number; gap: number }
export type SearchProgress = { category: Category; tested: number; pass: number }
export type SearchResult = {
  build: Build
  summary: Summary
  tested: number
  base: number
  gain: number
  changes: LoadoutEdit[]
}
// Deterministic two-pass coordinate search. The generator lets the UI cancel
// and yield between chunks without a worker, network calls or persistent jobs.
export function* searchLoadout(
  initial: Build,
  t: Target,
  options: SearchOptions,
): Generator<SearchProgress, SearchResult> {
  const { objective, amplified, fillOnly } = options
  const allowed = (cat: Category) => options.categories.includes(cat)
  const buffLimit=limitFor(options.buffLimit)
  const slots = eligibleSlots(initial, fillOnly, buffLimit)
  // A large hand-picked stack is intentional. Keep it even if another
  // category could clear the stack with a single draught or Cron Meal.
  const startingBuffs=selectedBuffs(initial)
  const counts=new Map<string,number>()
  for(const item of startingBuffs){
    const category=buffCategory(item)
    counts.set(category,(counts.get(category)??0)+1)
  }
  const locked=new Set(startingBuffs.filter(item=>fillOnly||counts.get(buffCategory(item))!>buffLimit).map(item=>item.id))
  function evaluate(build: Build): Evaluation {
    const summary = calculate(build)
    const spot = options.useSpotBands ? loadoutProjection(build, t, summary, options) : undefined
    const value =
      spot && objective === 'power'
        ? spot.effective
        : spot && objective === 'output'
          ? spot.index
          : merit(build, t, objective, summary)
    // Against high DR, multiple changes may be needed to reach nonzero
    // output. Keep progress toward that threshold until the last pass.
    const capped = objective === 'output' && !value ? (spot ?? project(build, t, summary)) : null
    return { build, summary, value, gap: capped ? capped.effective - capped.dr : 0 }
  }
  const start = evaluate(initial)
  const huntingFloor =
    objective === 'huntingExp' && options.keepHuntingBracket ? huntingOverview(initial, start.summary).bracket : 0
  let best = start
  let tested = 0
  let pass = 0
  function* choose(category: Category, plans: Iterable<Build>) {
    for (const b of plans) {
      const option = evaluate(b)
      const legal = !options.keepDefense || preservesApDp(start.summary, option.summary)
      if (
        legal &&
        (!huntingFloor || totalHuntingMastery(b, option.summary) >= huntingFloor) &&
        (option.value > best.value + 1e-6 || (!option.value && !best.value && option.gap > best.gap + 1e-6))
      )
        best = option
      if (++tested % 24 === 0) yield { category, tested, pass }
    }
  }
  for (pass = 1; pass <= 2; pass++) {
    const before = best
    if (allowed('Consumables')) {
      for (const group of slots.groups) {
        for(let i=0;i<buffLimit;i++){
          const previous=best
          yield* choose('Consumables', buffPlans(best.build, group,buffLimit,locked))
          if(previous===best||best.build.session.ids.length<=previous.build.session.ids.length)break
        }
      }
    }
    if (allowed('Reforge stones')) {
      for (const slot of slots.weapons)
        yield* choose('Reforge stones', reforgePlans(best.build, slot, options, initial))
    }
    if (allowed('Crystals') && slots.sockets.length) {
      // Fill individual sockets first. A threshold bonus can otherwise
      // make the first of two better replacements look like a net zero.
      for (const i of slots.sockets) yield* choose('Crystals', crystalPlans(best.build, i))
      yield* choose('Crystals', crystalSetPlans(best.build, slots.sockets, t, objective))
    }
    if (allowed('Lightstones') && slots.stones.length) {
      yield* choose('Lightstones', fullSets(best.build, amplified, fillOnly, initial))
      for (const i of slots.stones) yield* choose('Lightstones', stonePlans(best.build, i, amplified))
    }
    if (before === best) break
  }
  const winner: Evaluation = best.value > start.value + 1e-6 ? best : start
  return {
    build: winner.build,
    summary: winner.summary,
    tested,
    base: start.value,
    gain: winner.value - start.value,
    changes: loadoutDiff(initial, winner.build),
  }
}

export interface LoadoutEdit {
  category: Category
  slot: string
  from: string
  to: string
  previous: ItemLine
  proposed: ItemLine
}
export function loadoutDiff(before: Build, after: Build): LoadoutEdit[] {
  return compareEquipment(before, after).flatMap(({ group, label, left, right, changed }) => {
    const category = categories.find((c) => c === group)
    return category && changed
      ? [{ category, slot: label, from: left.name, to: right.name, previous: left, proposed: right }]
      : []
  })
}
