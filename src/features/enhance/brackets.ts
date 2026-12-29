// Displayed-stat thresholds from Pearl Abyss, Adventurer’s Guide 456 (24 Sep 2026).
// Only changes are recorded. The last published bonus is held above the last row.
export type Bracket = readonly [minimum: number, bonus: number]

export const AP_LIMIT = 450
export const DP_LIMIT = 531
export const apBrackets: readonly Bracket[] = [
  [0, 0],
  [100, 5],
  [140, 10],
  [170, 15],
  [184, 20],
  [209, 30],
  [235, 40],
  [245, 48],
  [249, 57],
  [253, 69],
  [257, 83],
  [261, 101],
  [265, 122],
  [269, 137],
  [273, 142],
  [277, 148],
  [281, 154],
  [285, 160],
  [289, 167],
  [293, 174],
  [297, 181],
  [301, 188],
  [305, 196],
  [309, 200],
  [316, 203],
  [321, 205],
  [328, 208],
  [332, 211],
  [337, 214],
  [342, 217],
  [347, 220],
  [352, 223],
  [358, 225],
  [364, 227],
  [369, 230],
  [375, 233],
  [381, 236],
  [386, 239],
  [392, 242],
  ...Array.from({ length: 27 }, (_, i): Bracket => [397 + 2 * i, 245 + 2 * i]),
]

export const dpBrackets: readonly Bracket[] = [
  0, 203, 211, 218, 226, 233, 241, 248, 256, 263, 271, 278, 286, 293, 301, 308, 315, 322, 329, 335, 341, 347, 353, 359,
  365, 371, 377, 383, 389, 395, 401,
].map((minimum, percent): Bracket => [minimum, percent])

export const drBrackets: readonly Bracket[] = [
  [0, 0],
  [253, 2],
  [256, 4],
  [259, 6],
  [262, 8],
  [265, 10],
  [270, 12],
  [275, 14],
  [279, 16],
  [283, 18],
  [287, 20],
  [290, 22],
  [293, 24],
  [296, 26],
  [299, 28],
  [302, 31],
  [305, 35],
  [308, 37],
  [311, 40],
  [314, 43],
  [317, 46],
  [321, 50],
  [324, 51],
  [326, 52],
  [328, 53],
  [330, 54],
  [332, 55],
  [334, 56],
  [336, 57],
  [338, 58],
  [340, 59],
  [342, 60],
  [345, 61],
  [348, 63],
  [351, 64],
  [357, 65],
  [360, 66],
  [363, 67],
  [366, 68],
  [369, 69],
  [371, 70],
  [374, 71],
  [377, 72],
  [380, 73],
  [383, 74],
  [387, 75],
  [390, 76],
  [392, 77],
  [395, 78],
  [400, 81],
  [405, 82],
  [410, 83],
  [415, 84],
  [420, 85],
  [426, 86],
  [440, 87],
  [455, 88],
  ...Array.from({ length: 12 }, (_, i): Bracket => [476 + 5 * i, 90 + i]),
]

export function bracketAt(brackets: readonly Bracket[], stat: number): Bracket {
  return brackets.findLast(([minimum]) => minimum <= stat) ?? [0, 0]
}

export function nextBracket(brackets: readonly Bracket[], stat: number) {
  return brackets.find(([minimum]) => minimum > stat)
}

/** Flat AP from the displayed AP bracket. Excludes monster-only AP. */
export function apBonus(ap: number): number {
  return bracketAt(apBrackets, ap)[1]
}

/** Damage reduction rate as a whole percent, e.g. 401 DP returns 30. */
export function dpReduction(dp: number): number {
  return bracketAt(dpBrackets, dp)[1]
}

/** Flat damage reduction in addition to the percentage rate. */
export function dpFlat(dp: number): number {
  return bracketAt(drBrackets, dp)[1]
}

export function monsterBonus(ap: number): number {
  if (!(ap >= 310)) return 0
  const displayed = Math.min(AP_LIMIT, Math.floor(ap))
  return 8 * (displayed - 309) + 8 * Math.max(0, displayed - 400)
}
