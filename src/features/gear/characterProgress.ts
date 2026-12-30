import type { Stats } from './stats'

// Each pair gives an inclusive final rank and the gain at every rank in that
// interval. The public builder caps all three fitness inputs at 50. Keep older
// values up to 100 readable without extrapolating beyond the measured gains.
function gain(level: number, intervals: [number, number][]) {
  let total = 0
  let previous = 0
  for (const [end, amount] of intervals) {
    total += Math.max(0, Math.min(end, level) - previous) * amount
    if (level <= end) break
    previous = end
  }
  return total
}

export function fitnessBonuses([breath, strength, health]: [number, number, number]): Stats {
  return {
    stamina: gain(breath, [
      [1, 0],
      [11, 25],
      [19, 10],
      [20, 40],
      [28, 10],
      [30, 25],
      [40, 10],
      [50, 20],
    ]),
    // At 50 the public reference displays no finite weight. Count only the
    // verified increase, which stops at rank 30 and stays flat through 49.
    weight: gain(strength, [
      [9, 2],
      [28, 1],
      [30, 1.5],
    ]),
    hp: gain(health, [
      [1, 0],
      [50, 10],
    ]),
    resource: gain(health, [
      [1, 0],
      [10, 10],
      [28, 5],
      [30, 10],
      [50, 5],
    ]),
  }
}

export const lifeGrades = [
  { name: 'Beginner', start: 0, max: 10 },
  { name: 'Apprentice', start: 10, max: 10 },
  { name: 'Skilled', start: 20, max: 10 },
  { name: 'Professional', start: 30, max: 10 },
  { name: 'Artisan', start: 40, max: 10 },
  { name: 'Master', start: 50, max: 30 },
  { name: 'Guru', start: 80, max: 100 },
]
export const masteryIcons = ['gath', 'fish', 'hunt', 'cook', 'alch', 'proc', 'trai', 'trad', 'farm', 'sail', 'bart']

/** Intrinsic mastery only. Tools, outfits and other bonuses remain in the build. */
export function masteryFromLevel(level: number) {
  if (level <= 1) return 0
  if (level <= 10) return level * 5 + 5
  if (level <= 40) return level * 10 - 50
  return Math.min(800, level * 5 + 150)
}

// Only an actual rank contributes to fort repairs. A manual mastery value
// or mastery from equipment does not establish a character's profession.
export function fortRepairReduction(mastery: number, level?: number) {
  if (!level || masteryFromLevel(level) !== mastery) return 0
  if (level > 80) return -4
  if (level > 50) return -3
  if (level > 40) return -2
  return level > 30 ? -1 : 0
}

const firstLevel = new Map<number, number>()
for (let level = 0; level <= 130; level++) {
  const mastery = masteryFromLevel(level)
  if (!firstLevel.has(mastery)) firstLevel.set(mastery, level)
}

// Preserve a raw mastery edited on the Life gear page, even if it cannot be
// represented by a grade. Several Guru levels have the same baseline mastery.
export function lifeGrade(mastery: number, savedLevel?: number) {
  const level =
    savedLevel !== undefined && masteryFromLevel(savedLevel) === mastery ? savedLevel : firstLevel.get(mastery)
  if (level === undefined) return undefined
  const grade = lifeGrades.findLast((g) => level > g.start) ?? lifeGrades[0]
  return { ...grade, level: level - grade.start }
}

export function updateLifeRank(life: number[], ranks: number[] | undefined, index: number, level: number) {
  const value = Math.max(0, Math.min(180, Math.round(level)))
  return {
    life: life.toSpliced(index, 1, masteryFromLevel(value)),
    lifeRanks: (ranks ?? Array<number>(life.length).fill(0)).toSpliced(index, 1, value),
  }
}
