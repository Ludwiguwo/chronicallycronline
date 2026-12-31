import { calculate, withPiece, type Build, type Summary } from './build'
import { project, type Target } from './combat'
import { recipePlans, stoneChoices, stoneSlots } from './stonePlans'
import { artifactByKey, artifacts, stoneById } from './lightstones'
import { buffs, buffLabel, durationLabel, selectBuff } from './consumables'
import { crystalById, crystalError, crystalSlotLabel, crystals, lockReason } from './crystals'
import {
  available,
  canReforge,
  canUseCup,
  canonicalPiece,
  cups,
  equipment,
  equipmentName,
  isHunting,
  levelChoices,
  pieceByKey,
  pieceLabel,
  pieceStats,
  profileFor,
  reforgeRows,
  slotNames,
  slots,
  slotType,
  stageLabel,
  type Piece,
  type Slot,
} from './equipment'
import { caphrasDetails } from './enhancing'
import { statNames } from './stats'
import { totalHuntingMastery } from './hunting'

export function enhancePiece(piece: Piece, level: number): Piece {
  const { price: oldQuote, caphras: oldLevel, returnEnhancement, ...rest } = piece
  return { ...rest, level }
}
// An editor can leave gaps between reforges. Retain every existing socket
// when testing a replacement and fill empty positions in order when adding.
export function withReforges(piece: Piece, reforges: number[]): Piece {
  if (!piece.reforgeSlots) return { ...piece, reforges }
  const positions = piece.reforgeSlots.slice(0, reforges.length)
  for (let i = 0; i < 5 && positions.length < reforges.length; i++) if (!positions.includes(i)) positions.push(i)
  const assigned = reforges.map((id, i) => ({ id, slot: positions[i] })).sort((a, b) => a.slot - b.slot)
  const { reforgeSlots, ...rest } = piece
  const sparse = assigned.some((p, i) => p.slot !== i)
  return {
    ...rest,
    reforges: assigned.map((p) => p.id),
    ...(sparse ? { reforgeSlots: assigned.map((p) => p.slot) } : {}),
  }
}
// Use catalog order. Base comes before +1…+15 (stored as -15…-1)
// and then PRI…DEC. Class profiles may have different listed stages.
function remainingStages(g: Parameters<typeof levelChoices>[0], level: number, cls: string) {
  const list = levelChoices(g, cls)
  const index = list.indexOf(level)
  return index < 0 ? [] : list.slice(index + 1)
}
export function possibleEnhancements(b: Build, selected: Slot[] = slots) {
  const result: { slot: Slot; from: Piece; to: Piece; name: string; build: Build; summary: Summary }[] = []
  for (const slot of selected) {
    const from = b.gear[slot]
    const item = pieceByKey.get(from?.key ?? '')
    if (!from || !item) continue
    const level = remainingStages(item, from.level, b.cls)[0]
    if (level === undefined) continue
    const to = enhancePiece(from, level)
    const build = withPiece(b, slot, to)
    result.push({
      slot,
      from,
      to,
      name: equipmentName(item, b.cls) + ' · ' + stageLabel(item, level),
      build,
      summary: calculate(build),
    })
  }
  return result
}
type Upgrade = { slot: Slot; level: number; ap: number; dp: number; effort: number }
type RouteNode = {
  ap: number
  dp: number
  effort: number
  concentration: number
  previous?: RouteNode
  upgrade?: Upgrade
}

// Each slot keeps the same item, so gear-set and socket effects are constant.
// Search stage combinations using independent sheet deltas. Keep surplus above
// the target only when another slot may lose stats (e.g. Caphras or Distortion).
function routeGoals(b: Build, start: Summary, targetAP: number, targetDP: number) {
  const active = b.spec === 'Awakening' ? 'awake' : 'main'
  const options = slots.flatMap((slot) => {
    const from = b.gear[slot]
    const g = pieceByKey.get(from?.key ?? '')
    if (!g || !from) return []
    const before = pieceStats(from, b.cls)
    const paths: Upgrade[] = remainingStages(g, from.level, b.cls)
      .map((level, index) => {
        const next = pieceStats(enhancePiece(from, level), b.cls)
        return {
          slot,
          level,
          effort: index + 1,
          ap: (next[active] ?? 0) + (next.sheet ?? 0) - (before[active] ?? 0) - (before.sheet ?? 0),
          dp: (next.dp ?? 0) - (before.dp ?? 0),
        }
      })
      .filter((x) => x.ap > 0 || x.dp > 0)
    if (!paths.length) return []
    return [{ paths, lostAP: -Math.min(0, ...paths.map((x) => x.ap)), lostDP: -Math.min(0, ...paths.map((x) => x.dp)) }]
  })
  let maxAP = targetAP + options.reduce((a, x) => a + x.lostAP, 0)
  let maxDP = targetDP + options.reduce((a, x) => a + x.lostDP, 0)
  const seed: RouteNode = {
    ap: start.stats.sheet + start.stats[active],
    dp: start.stats.dp,
    effort: 0,
    concentration: 0,
  }
  let states = [seed]
  const gap = (s: RouteNode) =>
    Math.max(0, targetAP - Math.max(Math.floor(s.ap), 0)) + Math.max(0, targetDP - Math.max(Math.floor(s.dp), 0))
  // When the remaining gap and number of enhancements are identical,
  // spread them over slots instead of pushing one piece to its final grade.
  const better = (a: RouteNode, b: RouteNode) =>
    gap(a) - gap(b) || a.effort - b.effort || a.concentration - b.concentration || b.ap + b.dp - (a.ap + a.dp)
  for (const { paths, lostAP, lostDP } of options) {
    maxAP -= lostAP
    maxDP -= lostDP
    const next = new Map<string, RouteNode>()
    const remember = (node: RouteNode) => {
      const signature = Math.min(maxAP, node.ap) + ',' + Math.min(maxDP, node.dp)
      const previous = next.get(signature)
      if (!previous || better(node, previous) < 0) next.set(signature, node)
    }
    for (const node of states) {
      remember(node)
      for (const path of paths) {
        remember({
          ap: node.ap + path.ap,
          dp: node.dp + path.dp,
          effort: node.effort + path.effort,
          concentration: node.concentration + path.effort ** 2,
          previous: node,
          upgrade: path,
        })
      }
    }
    states = Array.from(next.values())
  }
  let winner = states.reduce((a, b) => (better(a, b) <= 0 ? a : b))
  const goals = new Map<Slot, number>()
  const effort = winner.effort
  while (winner.previous && winner.upgrade) {
    goals.set(winner.upgrade.slot, winner.upgrade.level)
    winner = winner.previous
  }
  return { goals, effort }
}
export function upgradeRoute(b: Build, targetAP: number, targetDP: number) {
  const gap = (s: Summary) => Math.max(0, targetAP - s.sheet) + Math.max(0, targetDP - s.dp)
  let current = b
  let summary = calculate(b)
  const steps: ReturnType<typeof possibleEnhancements> = []
  if (gap(summary) === 0) return { steps, reached: true, summary, effort: 0 }
  const { goals, effort } = routeGoals(b, summary, targetAP, targetDP)
  while (goals.size) {
    const best = possibleEnhancements(current, [...goals.keys()]).sort(
      (a, b) => gap(a.summary) - gap(b.summary) || b.summary.pve - a.summary.pve,
    )[0]
    if (!best) break
    if (best.to.level === goals.get(best.slot)) goals.delete(best.slot)
    steps.push(best)
    current = best.build
    summary = best.summary
  }
  return { steps, reached: gap(summary) === 0, summary, effort }
}
export const objectives = {
  output: 'Attack index',
  power: 'Effective AP',
  dr: 'Damage reduction',
  accuracy: 'Accuracy',
  hp: 'Max HP',
  mastery: 'Life mastery',
  hunting: 'Hunting mastery',
  huntingExp: 'Hunting EXP',
}
export type Objective = keyof typeof objectives
// Dawn crystals and other effects can trade All AP for hidden DR without
// moving either sheet number. Check active AP before species and zone caps.
export function preservesApDp(before: Summary, after: Summary) {
  return after.sheet >= before.sheet && after.common >= before.common && after.dp >= before.dp
}
export const optimizerSections = [
  'Equipment',
  'Enhancement',
  'Caphras',
  'Cup',
  'Lightstone set',
  'Lightstone',
  'Artifact',
  'Crystal',
  'Consumable',
  'Reforge',
] as const
export type Section = (typeof optimizerSections)[number]
export interface Suggestion {
  section: Section
  title: string
  detail: string
  build: Build
  summary: Summary
  gain: number
}
export function merit(b: Build, t: Target, objective: Objective, s = calculate(b)) {
  switch (objective) {
    case 'output':
      return project(b, t, s).index
    case 'power':
      return project(b, t, s).effective
    case 'dr':
      return s.dr + (t.pvp ? 0 : s.stats.monsterDr)
    case 'accuracy':
      return s.stats.accuracy
    case 'hp':
      return s.stats.hp
    case 'mastery':
      return s.stats.mastery
    case 'hunting':
      return totalHuntingMastery(b, s)
    case 'huntingExp':
      return s.stats.lifeExp + s.stats.huntingExp
  }
}
export function optimizerStoneSlots(b: Build, fillOnly = false) {
  return stoneSlots(b, fillOnly).filter(
    (i) =>
      !b.lifeGear?.separate ||
      (!artifactByKey.get(b.artifacts[Math.floor(i / 2)])?.life && stoneById[b.stones[i]]?.family !== 'Flora'),
  )
}
export function canTestSets(b: Build) {
  return optimizerStoneSlots(b).length === 4
}
export function canUseStones(b: Build, ids: number[]) {
  return !b.lifeGear?.separate || ids.every((id) => stoneById[id]?.family !== 'Flora')
}
/** Evaluate actual, legal edits independently. This is intentionally a one-step
 * search. A greedy multi-step result would obscure set/threshold tradeoffs. */
export function optimize(
  b: Build,
  t: Target,
  objective: Objective,
  amp: boolean,
  han: boolean,
  section?: Section,
  replacementLevel?: number,
) {
  const base = merit(b, t, objective)
  const suggestions: Suggestion[] = []
  let tested = 0
  for (const edit of singleEdits(b, amp, han, section, replacementLevel)) {
    tested++
    const summary = calculate(edit.build)
    const gain = merit(edit.build, t, objective, summary) - base
    if (gain > 1e-6) suggestions.push({ ...edit, summary, gain })
  }
  suggestions.sort((a, b) => b.gain - a.gain || b.summary.dp - a.summary.dp || b.summary.pve - a.summary.pve)
  return { base, suggestions, tested }
}

// Share the legal socket, artifact, cup and buff changes with the price
// optimizer, which evaluates equipment grades separately.
export function singleEdits(b: Build,amp:boolean,han:boolean,section?:Section,replacementLevel?:number,loadoutOnly=false) {
  const changes: Pick<Suggestion, 'section' | 'title' | 'detail' | 'build'>[] = []
  const enabled = (name: Section) =>
    loadoutOnly ? name !== 'Equipment' && name !== 'Enhancement' && name !== 'Caphras' : !section || section === name
  const check = (section: Section, title: string, detail: string, build: Build) => {
    changes.push({ section, title, detail, build })
  }
  if (enabled('Equipment')) {
    for (const slot of slots) {
      const current = b.gear[slot]
      if (isHunting(current?.listing)) continue
      const type = slotType[slot]
      // Legacy weapons and armor can still use +1…+15 as
      // raw market grades. Preserve them unless a replacement grade is selected.
      const rawGrade = current?.listing && !['necklace', 'ring', 'ear', 'belt', 'alchemy'].includes(type)
      const match = rawGrade && current.level > 0 ? current.level - 15 : current?.level
      const level = slot === 'alchemy' ? 0 : (replacementLevel ?? match ?? 5)
      if (rawGrade && current.level > 0 && current.level <= 15 && replacementLevel === undefined) continue
      for (const g of equipment) {
        if (
          g.type !== type ||
          g.key === current?.key ||
          !available(g, b.cls) ||
          !Object.hasOwn(profileFor(g, b.cls).levels, level)
        )
          continue
        const to = canonicalPiece({ key: g.key, level })
        // Reforms of the item in the slot belong to the separate Cup search.
        if (to.key === current?.key) continue
        const reset =
          current?.cup ||
          current?.reforges?.length ||
          current?.solare?.some(Boolean) ||
          current?.caphras ||
          current?.custom ||
          current?.price !== undefined
        check(
          'Equipment',
          pieceLabel(to, b.cls),
          slotNames[slot] +
            ' · ' +
            (current ? 'replaces ' + pieceLabel(current, b.cls) : 'empty slot') +
            (reset ? ' · item adjustments and reforms removed' : ''),
          withPiece(b, slot, to),
        )
      }
    }
  }
  if (enabled('Enhancement'))
    for (const row of possibleEnhancements(b))
      check('Enhancement', row.name, slotNames[row.slot] + ' · from ' + pieceLabel(row.from, b.cls), row.build)
  if (enabled('Caphras') || enabled('Cup'))
    for (const slot of slots) {
      const piece = b.gear[slot]
      const g = pieceByKey.get(piece?.key ?? '')
      if (!piece || !g) continue
      if (enabled('Caphras')) {
        const level = piece.caphras ?? 0
        const c = caphrasDetails(g, piece)
        if (c && level < 20)
          check(
            'Caphras',
            equipmentName(g, b.cls) + ' · C' + (level + 1),
            slotNames[slot] + ' · ' + c.costs[level].toLocaleString('en-US') + ' stones',
            withPiece(b, slot, { ...piece, caphras: level + 1 }),
          )
      }
      if (enabled('Cup') && !piece.cup && canUseCup(g)) {
        const cup = cups.find((o) => o.type === g.type)
        if (cup)
          check(
            'Cup',
            cup.name,
            slotNames[slot] + ' · ' + pieceLabel(piece, b.cls),
            withPiece(b, slot, { ...piece, cup: cup.id }),
          )
      }
    }
  if (enabled('Lightstone set') && canTestSets(b))
    for (const { set, stones } of recipePlans(b, amp)) {
      if (!canUseStones(b, stones)) continue
      check('Lightstone set', set.name, stones.filter(Boolean).length + ' stones · both artifacts', {
        ...b,
        stones,
      })
    }
  if (enabled('Lightstone')) {
    const seen = new Set<number>()
    for (const i of optimizerStoneSlots(b)) {
      const previous = b.stones[i]
      if (seen.has(previous)) continue
      seen.add(previous)
      for (const stone of stoneChoices(amp)) {
        if (stone.id === previous || !canUseStones(b, [stone.id])) continue
        const title = 'Artifact ' + (1 + Math.floor(i / 2)) + ' · ' + (stoneById[previous]?.short || 'empty')
        check('Lightstone', stone.name, title, { ...b, stones: b.stones.toSpliced(i, 1, stone.id) })
      }
    }
  }
  if (enabled('Artifact'))
    for (const a of artifacts) {
      for (const i of [0, 1] as const) {
        if (i === 1 && b.artifacts[0] === b.artifacts[1] && !b.stones.some(Boolean)) continue
        if (b.artifacts[i] === a.key || (b.lifeGear?.separate && (a.life || artifactByKey.get(b.artifacts[i])?.life)))
          continue
        const pair: [string, string] = [...b.artifacts]
        pair[i] = a.key
        check('Artifact', a.name, 'Artifact ' + (i + 1), { ...b, artifacts: pair })
      }
    }
  if (enabled('Crystal')) {
    const seen = new Set<string>()
    b.crystals.forEach((previous, i) => {
      if (lockReason(i, b.gear, b.unlocks)) return
      const signature = (i >= 17 ? 'Dawn' : i === 16 ? 'Outfit' : 'Base') + previous
      if (seen.has(signature)) return
      seen.add(signature)
      for (const c of crystals) {
        if (c.id === previous || crystalError(b.crystals, i, c.id)) continue
        const next = b.crystals.toSpliced(i, 1, c.id)
        check('Crystal', c.name, crystalSlotLabel(i,b.unlocks) + ' · ' + (crystalById.get(previous)?.name ?? 'empty'), {
          ...b,
          crystals: next,
        })
      }
    })
  }
  if (enabled('Consumable') && b.buffsOn)
    for (const item of buffs) {
      if (b.session.ids.includes(item.id) || item.name.startsWith('Immortal:')) continue
      check('Consumable', buffLabel(item), item.group + ' · ' + durationLabel(item.minutes), {
        ...b,
        session: { ...b.session, ids: selectBuff(b.session.ids, item.id) },
      })
    }
  if (enabled('Reforge'))
    for (const slot of ['main', 'awake', 'sub'] as const) {
      const piece = b.gear[slot]
      const gear = pieceByKey.get(piece?.key ?? '')
      if (!piece || !gear || !canReforge(gear)) continue
      const prev = piece.reforges ?? []
      reforgeRows.forEach(([key], r) => {
        const choice = han ? r + 11 : r
        const existing = prev.findIndex((n) => n % 11 === r)
        if (existing !== -1 && prev[existing] >= choice) return
        if (existing === -1 && prev.length >= 5) {
          prev.forEach((value, i) => {
            const reforges = prev.toSpliced(i, 1, choice)
            const removed = statNames[reforgeRows[value % 11][0]]
            check(
              'Reforge',
              (han ? 'HAN · ' : '') + statNames[key],
              slotNames[slot] + ' · replaces ' + removed,
              withPiece(b, slot, withReforges(piece, reforges)),
            )
          })
          return
        }
        const reforges = existing < 0 ? [...prev, choice] : prev.toSpliced(existing, 1, choice)
        check(
          'Reforge',
          (han ? 'HAN · ' : '') + statNames[key],
          slotNames[slot],
          withPiece(b, slot, withReforges(piece, reforges)),
        )
      })
    }
  return changes
}
