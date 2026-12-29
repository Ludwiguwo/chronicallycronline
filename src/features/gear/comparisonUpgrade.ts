import {
  AP_LIMIT,
  DP_LIMIT,
  apBrackets,
  dpBrackets,
  drBrackets,
  bracketAt,
  nextBracket,
  monsterBonus,
  type Bracket,
} from '@/features/enhance/brackets'
import { calculate, withPiece, type Build, type Summary } from './build'
import { activeJournalPages, journalPages } from './characterJournals'
import { available, levelChoices, pieceByKey, profileFor, slotType, type Piece, type Slot } from './equipment'
import { attemptMaterials, upgradeMaterials, marketIds, type MaterialStage } from './materialCosts'
import { upgradeRoute } from './optimizer'
import { lookupPiece, priceRequests, emptyPrices, type QuoteBook } from './pricing'

// Public Upgrade Path goals, captured 29 Dec 2026. A reference loadout
// provides eligible empty-slot suggestions. The player's actual gear stays
// untouched until a chosen step is applied or copied.
export const milestones = [
  { name: 'Jordine', ap: 350, dp: 427 },
  { name: 'Rusalka', ap: 375, dp: 440 },
  { name: 'Enslar', ap: 385, dp: 445 },
  { name: 'Cartian', ap: 390, dp: 450 },
  { name: 'Caphras', ap: 395, dp: 460 },
  { name: 'Agris', ap: 405, dp: 485 },
  { name: 'Markthanan', ap: 410, dp: 490 },
  { name: 'Elion', ap: 415, dp: 495 },
  { name: 'Aal', ap: 420, dp: 505 },
]
export type WeaponMode = Build['spec'] | 'Both'
export type UpgradeGoal = { ap: number; dp: number }
export type UpgradeOptions = UpgradeGoal & { mode: WeaponMode; fill: boolean; replace: boolean }
export function exactAttack(s: Summary, spec: Build['spec']) {
  return Math.max(0, s.stats.sheet + (spec === 'Awakening' ? s.stats.awake : s.stats.main))
}
export function attackFor(s: Summary, mode: WeaponMode) {
  return mode === 'Both' ? Math.min(s.ap, s.aap) : mode === 'Succession' ? s.ap : s.aap
}
export function upgradeGap(s: Summary, goal: UpgradeGoal, mode: WeaponMode) {
  return { ap: Math.max(0, goal.ap - attackFor(s, mode)), dp: Math.max(0, goal.dp - s.dp) }
}
export function meetsGoal(s: Summary, goal: UpgradeGoal, mode: WeaponMode) {
  const gap = upgradeGap(s, goal, mode)
  return gap.ap === 0 && gap.dp === 0
}
export const firstGoal = (s: Summary, mode: WeaponMode) =>
  milestones.find((g) => !meetsGoal(s, g, mode)) ?? milestones[milestones.length - 1]

// Show potential family progress separately. Neither equipment previews nor
// applied routes may silently mark quests complete or assume event access.
export function unrecordedRewards(b: Build) {
  const active = activeJournalPages(b.journal)
  let ap = 0,
    dp = 0
  for (const page of journalPages) {
    if (active.has(page.key) || page.series === 'anniversary') continue
    ap += page.reward.sheet ?? 0
    dp += page.reward.dp ?? 0
  }
  return { ap, dp }
}

const armor = { helmet: 'labreska', chest: 'fallen', gloves: 'dahn', shoes: 'ator' }
const sequence: Slot[] = [
  'sub',
  'main',
  'awake',
  'helmet',
  'chest',
  'gloves',
  'shoes',
  'necklace',
  'belt',
  'ring1',
  'ring2',
  'ear1',
  'ear2',
]
function referencePiece(slot: Slot, cls: string): Piece {
  if (slot === 'awake' && cls === 'Shai') return { key: 'psol', level: 5 }
  if (slot === 'main' || slot === 'awake' || slot === 'sub') return { key: 'sov-' + slot, level: 0 }
  if (slot in armor) return { key: armor[slot as keyof typeof armor], level: 0 }
  return { key: 'kh-' + slotType[slot], level: 5 }
}
export type UpgradeStep = {
  slot: Slot
  kind: 'starter' | 'replacement' | 'enhancement'
  before: Build
  from?: Piece
  to: Piece
  build: Build
  summary: Summary
  delta: { ap: number; aap: number; dp: number }
  stage?: MaterialStage
}
export function planUpgrade(original: Build, options: UpgradeOptions) {
  const { mode, ap, dp } = options
  let build = original
  let summary = calculate(original)
  const steps: UpgradeStep[] = []
  const relevant = sequence.filter(
    (slot) => !((mode === 'Awakening' && slot === 'main') || (mode === 'Succession' && slot === 'awake')),
  )
  const reached = () => meetsGoal(summary, options, mode)
  function take(slot: Slot, to: Piece, kind: UpgradeStep['kind'], stage?: MaterialStage) {
    const item = pieceByKey.get(to.key)
    if (!item || !available(item, build.cls) || !Object.hasOwn(profileFor(item, build.cls).levels, to.level)) return
    const before = build
    const from = before.gear[slot]
    const previous = summary
    build = withPiece(build, slot, to)
    summary = calculate(build)
    const delta = {
      ap: exactAttack(summary, 'Succession') - exactAttack(previous, 'Succession'),
      aap: exactAttack(summary, 'Awakening') - exactAttack(previous, 'Awakening'),
      dp: summary.dp - previous.dp,
    }
    steps.push({ kind, slot, before, from, to, build, summary, delta, stage })
  }
  if (options.fill)
    for (const slot of relevant) {
      if (reached()) break
      if (build.gear[slot]) continue
      const to = referencePiece(slot, build.cls)
      take(slot, to, to.key === 'psol' ? 'replacement' : 'starter')
    }

  // Solve the weaker weapon first for a dual goal. The second pass starts
  // with the applied shared AP and armor changes, never with the old build.
  function enhance() {
    const specs: Build['spec'][] =
      mode !== 'Both' ? [mode] : summary.ap < summary.aap ? ['Succession', 'Awakening'] : ['Awakening', 'Succession']
    for (const spec of specs) {
      if (reached()) break
      const plan = upgradeRoute({ ...build, spec }, ap, dp)
      // Reorder only independent steps. Keep the sequence within each
      // piece intact and present the higher base rates first.
      const queues = new Map<Slot, { slot: Slot; to: Piece; stage?: MaterialStage }[]>()
      for (const row of plan.steps) {
        const queue = queues.get(row.slot) ?? []
        const [stage] = upgradeMaterials({ ...build, gear: { [row.slot]: row.from } })
        queue.push({ slot: row.slot, to: row.to, stage: stage?.nextLevel === row.to.level ? stage : undefined })
        queues.set(row.slot, queue)
      }
      while (queues.size && !reached()) {
        const queue = Array.from(queues.values()).sort(
          (a, b) =>
            (b[0].stage?.step.base ?? 0) - (a[0].stage?.step.base ?? 0) ||
            sequence.indexOf(a[0].slot) - sequence.indexOf(b[0].slot),
        )[0]
        const row = queue.shift()!
        take(row.slot, row.to, 'enhancement', row.stage)
        if (!queue.length) queues.delete(row.slot)
      }
    }
  }
  function consider(slot: Slot, to: Piece) {
    const from = build.gear[slot]
    const item = pieceByKey.get(to.key)
    // An automatic family change must not erase a custom weapon, an
    // adjustment, a paid reform, a manual quote or hand-entered data.
    const adjusted = (p?: Piece) =>
      p &&
      (p.listing ||
        p.key === 'custom' ||
        p.name ||
        p.solare ||
        p.caphras ||
        p.cup ||
        p.reforges?.length ||
        p.price !== undefined ||
        (p.custom && Object.keys(p.custom).length))
    if (
      !from ||
      from.key === to.key ||
      !item ||
      !available(item, build.cls) ||
      adjusted(from) ||
      adjusted(original.gear[slot])
    )
      return
    const next = calculate(withPiece(build, slot, to))
    if (next.ap < summary.ap || next.aap < summary.aap || next.dp < summary.dp) return
    if (
      (summary.ap < ap && mode !== 'Awakening' && next.ap > summary.ap) ||
      (summary.aap < ap && mode !== 'Succession' && next.aap > summary.aap) ||
      (summary.dp < dp && next.dp > summary.dp)
    )
      take(slot, to, 'replacement')
  }
  if (!reached() && options.replace) {
    for (const slot of relevant) {
      if (reached()) break
      const to = referencePiece(slot, build.cls)
      const current = build.gear[slot]
      const family = pieceByKey.get(current?.key ?? '')?.family
      if (!family || family === 'Edana' || family === 'Ekleta' || family === 'Apeiron' || family === 'Preonne') continue
      consider(slot, to)
      // A PEN Blackstar awakening weapon can have the same AP as a base
      // Sovereign. Only offer a higher stage when it improves the target.
      if (slot === 'awake' && family === 'Blackstar' && current?.level === 5 && to.key === 'sov-awake')
        consider(slot, { ...to, level: 1 })
    }
  }
  enhance()
  if (options.replace && !reached()) {
    for (const slot of relevant) {
      if (reached()) break
      const current = build.gear[slot]
      const family = pieceByKey.get(current?.key ?? '')?.family
      if (!family || family === 'Apeiron' || family === 'Preonne') continue
      const key =
        slot in armor
          ? 'edana-' + slot
          : slotType[slot] === 'necklace' ||
              slotType[slot] === 'belt' ||
              slotType[slot] === 'ring' ||
              slotType[slot] === 'ear'
            ? 'ek-' + slotType[slot]
            : undefined
      if (!key || current?.key === key) continue
      const item = pieceByKey.get(key)
      if (!item) continue
      for (const level of levelChoices(item, build.cls)) {
        consider(slot, { key, level })
        if (build.gear[slot]?.key === key) break
      }
    }
    enhance()
  }
  return { steps, summary, build, reached: reached(), gap: upgradeGap(summary, options, mode) }
}

export function routePriceRequests(b: Build, steps: UpgradeStep[], next: ReturnType<typeof upgradeRoute>['steps'],extra?:{basic:number[];variants:number[]}) {
  const keys = upgradeMaterials(b)
    .flatMap((r) => r.keys)
    .concat(steps.flatMap((s) => s.stage?.keys ?? []))
  const ids = [...steps, ...next].flatMap((row) => {
    const { id } = lookupPiece(row.to, b.cls, emptyPrices)
    return id ? [id] : []
  })
  return priceRequests([b], marketIds(keys).concat(ids,extra?.basic??[]), ids.concat(extra?.variants??[]))
}
export function stepQuote(
  row: UpgradeStep,
  mode: WeaponMode,
  book: QuoteBook,
  method: 'attempt' | 'purchase',
  protect: boolean,
) {
  const quote = lookupPiece(row.to, row.build.cls, book)
  const attempt = method === 'attempt' && row.stage ? attemptMaterials(row.stage, book, protect, false) : undefined
  const cost = attempt ? attempt.cost : quote.price
  const { ap, aap, dp } = row.delta
  const points = dp + (mode === 'Both' ? (ap + aap) / 2 : mode === 'Awakening' ? aap : ap)
  return {
    cost,
    perPoint: cost !== undefined && points > 0 ? cost / points : undefined,
    source: attempt ? 'One attempt' : quote.source,
    url: attempt ? row.stage?.url : quote.marketUrl,
  }
}

export type BracketMode = 'AP' | 'DP' | 'DR'
// The public AP comparison includes +2 every two AP through 499–500.
// Entries above the publisher's documented range are comparison-only.
const extendedAp: Bracket[] = [
  ...apBrackets,
  ...Array.from({ length: 25 }, (_, i): Bracket => [451 + i * 2, 299 + i * 2]),
]
// The public comparison continues past the last documented flat DR bracket.
// Keep those values local to this reference calculator, like extended AP.
const extendedDr: Bracket[] = [
  ...drBrackets,
  ...Array.from({ length: 33 }, (_,i): Bracket => [536+i*5,102+i]),
]
export const comparisonLimits={AP:500,DP:999,DR:700}
const comparisonBands={AP:extendedAp,DP:dpBrackets,DR:extendedDr}
export function bracketTable(mode: BracketMode) {
  const bands = comparisonBands[mode]
  const limit = comparisonLimits[mode]
  return bands.map(([from, bonus], i) => {
    const to = (bands[i + 1]?.[0] ?? limit + 1) - 1
    return {
      from,
      to,
      bonus,
      diff: bonus - (bands[i - 1]?.[1] ?? 0),
      total: mode === 'AP' ? to + bonus : undefined,
      community: mode === 'AP' ? from > AP_LIMIT : mode === 'DR' && from>DP_LIMIT,
    }
  })
}
export function bracketPreview(mode: BracketMode, current: number, goal: number) {
  const bands = comparisonBands[mode]
  const before = bracketAt(bands, current)
  const after = bracketAt(bands, goal)
  const next = nextBracket(bands, current)
  const bonus = after[1] - before[1]
  return {
    before,
    after,
    next,
    gap: next ? next[0] - current : undefined,
    points: goal - current,
    bonus,
    gain: bonus + (mode === 'AP' ? goal - current : 0),
    monster:
      mode === 'AP' && current <= AP_LIMIT && goal <= AP_LIMIT ? monsterBonus(goal) - monsterBonus(current) : undefined,
  }
}
