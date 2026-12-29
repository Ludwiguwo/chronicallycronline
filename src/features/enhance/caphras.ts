// Numeric references from Pearl Abyss, KR Adventurer’s Guide 178, 11 Jun 2025.
// Each row has C1…C20 costs, not cumulative totals. Dandelion and Dim Tree have
// their own rows. Stats are TOTAL gains at a level, not per-level increments.
export type Grade = 'TRI' | 'TET' | 'PEN'
export const grades: Grade[] = ['TRI', 'TET', 'PEN']
export const caphrasCosts = {
  greenWeapon: {
    TRI: [4, 7, 9, 14, 20, 22, 23, 24, 25, 26, 25, 26, 27, 28, 29, 30, 31, 32, 33, 59],
    TET: [36, 60, 96, 168, 226, 227, 228, 229, 230, 231, 217, 218, 219, 220, 221, 222, 223, 224, 225, 270],
    PEN: [80, 112, 144, 176, 281, 321, 361, 401, 442, 482, 500, 540, 580, 620, 660, 700, 740, 780, 820, 875],
  },
  greenArmor: {
    TRI: [3, 4, 6, 9, 14, 15, 16, 17, 19, 20, 19, 20, 21, 22, 23, 24, 25, 26, 27, 30],
    TET: [14, 24, 38, 67, 93, 96, 99, 102, 105, 109, 105, 108, 111, 114, 117, 120, 123, 126, 129, 150],
    PEN: [28, 43, 57, 57, 134, 134, 206, 224, 264, 305, 336, 376, 416, 456, 496, 536, 576, 616, 656, 696],
  },
  blueWeapon: {
    TRI: [12, 19, 25, 38, 53, 54, 55, 56, 58, 59, 56, 58, 60, 62, 64, 66, 68, 70, 72, 118],
    TET: [79, 132, 211, 369, 512, 529, 546, 563, 580, 598, 581, 598, 615, 632, 649, 666, 683, 700, 717, 803],
    PEN: [
      204, 271, 337, 404, 639, 722, 805, 888, 971, 1054, 1086, 1169, 1252, 1335, 1418, 1501, 1584, 1667, 1750, 1907,
    ],
  },
  blueArmor: {
    TRI: [6, 9, 12, 19, 27, 28, 29, 30, 32, 33, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40],
    TET: [31, 52, 83, 145, 197, 199, 201, 203, 205, 208, 196, 198, 200, 202, 204, 206, 208, 210, 212, 270],
    PEN: [57, 86, 115, 115, 267, 268, 412, 448, 488, 528, 552, 592, 632, 672, 712, 752, 792, 832, 872, 912],
  },
  mainWeapon: {
    TRI: [20, 31, 41, 62, 85, 87, 88, 89, 90, 91, 85, 86, 87, 88, 89, 90, 91, 92, 93, 105],
    TET: [124, 208, 332, 582, 795, 810, 825, 840, 856, 871, 833, 848, 863, 878, 893, 908, 923, 938, 953, 1098],
    PEN: [
      297, 389, 481, 573, 905, 1020, 1135, 1250, 1365, 1480, 1522, 1637, 1752, 1867, 1982, 2097, 2212, 2327, 2442, 2670,
    ],
  },
  awakening: {
    TRI: [24, 36, 48, 72, 98, 99, 100, 102, 103, 104, 97, 98, 99, 100, 101, 102, 103, 104, 105, 128],
    TET: [144, 240, 384, 672, 917, 934, 951, 968, 985, 1002, 959, 976, 993, 1010, 1027, 1044, 1061, 1078, 1095, 1249],
    PEN: [
      345, 451, 556, 662, 1044, 1176, 1308, 1440, 1573, 1705, 1752, 1884, 2016, 2148, 2280, 2412, 2544, 2676, 2808,
      2988,
    ],
  },
  bossArmor: {
    TRI: [19, 28, 38, 57, 79, 80, 81, 82, 84, 85, 79, 80, 81, 82, 83, 84, 85, 86, 87, 103],
    TET: [76, 128, 204, 358, 491, 502, 513, 524, 536, 547, 525, 536, 547, 558, 569, 580, 591, 602, 613, 729],
    PEN: [
      153, 230, 307, 307, 713, 714, 1098, 1194, 1234, 1274, 1272, 1312, 1352, 1392, 1432, 1472, 1512, 1552, 1592, 1632,
    ],
  },
  dimTree: {
    TRI: [22, 33, 44, 67, 92, 93, 94, 95, 97, 98, 91, 92, 93, 94, 95, 96, 97, 98, 99, 116],
    TET: [88, 148, 236, 414, 567, 579, 591, 603, 616, 628, 602, 614, 626, 638, 650, 662, 674, 686, 698, 869],
    PEN: [
      176, 264, 352, 352, 817, 817, 1258, 1368, 1408, 1448, 1440, 1480, 1520, 1560, 1600, 1640, 1680, 1720, 1760, 1800,
    ],
  },
}

const bonuses = {
  weapon: {
    labels: ['AP', 'Accuracy'],
    rows: [
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [4, 1],
      [4, 2],
      [4, 3],
      [5, 3],
      [5, 4],
      [5, 5],
      [5, 6],
      [6, 6],
      [6, 7],
      [6, 8],
      [6, 9],
      [7, 9],
      [7, 10],
      [7, 11],
      [7, 12],
      [8, 12],
    ],
  },
  penWeapon: {
    labels: ['AP', 'Accuracy'],
    rows: [
      [1, 0],
      [1, 3],
      [2, 3],
      [2, 4],
      [3, 4],
      [3, 5],
      [4, 5],
      [4, 6],
      [5, 6],
      [5, 7],
      [6, 7],
      [6, 8],
      [7, 8],
      [7, 9],
      [8, 9],
      [8, 10],
      [9, 10],
      [9, 11],
      [10, 11],
      [10, 12],
    ],
  },
  offhand: {
    labels: ['AP', 'Accuracy', 'Evasion', 'Extra evasion', 'Extra DR', 'HP', 'MP / WP / SP'],
    rows: [
      [0, 4, 0, 0, 0, 0, 0],
      [0, 4, 0, 0, 0, 10, 0],
      [0, 4, 0, 0, 0, 10, 10],
      [0, 4, 1, 2, 0, 10, 10],
      [0, 4, 1, 2, 1, 10, 10],
      [0, 4, 1, 2, 1, 20, 10],
      [0, 5, 1, 2, 1, 20, 10],
      [0, 5, 1, 3, 1, 20, 10],
      [0, 5, 1, 3, 1, 20, 15],
      [1, 5, 1, 3, 1, 20, 15],
      [1, 6, 1, 3, 1, 20, 15],
      [1, 6, 1, 3, 1, 30, 15],
      [1, 6, 1, 3, 1, 30, 20],
      [1, 6, 1, 4, 1, 30, 20],
      [1, 7, 1, 4, 1, 30, 20],
      [1, 7, 1, 4, 2, 30, 20],
      [1, 7, 1, 4, 2, 30, 25],
      [1, 7, 1, 5, 2, 30, 25],
      [1, 8, 1, 5, 2, 30, 25],
      [2, 8, 1, 5, 2, 30, 25],
    ],
  },
  penOffhand: {
    labels: ['AP', 'Accuracy', 'Evasion', 'Extra evasion', 'DR', 'Extra DR', 'HP'],
    rows: [
      [0, 4, 0, 0, 0, 0, 0],
      [0, 4, 0, 0, 0, 1, 0],
      [0, 4, 0, 0, 1, 1, 0],
      [0, 4, 0, 3, 1, 1, 0],
      [0, 4, 1, 3, 1, 1, 0],
      [0, 4, 1, 3, 1, 1, 20],
      [1, 4, 1, 3, 1, 1, 20],
      [1, 8, 1, 3, 1, 1, 20],
      [1, 8, 1, 3, 1, 2, 20],
      [1, 8, 1, 3, 2, 2, 20],
      [1, 8, 1, 6, 2, 2, 20],
      [1, 8, 2, 6, 2, 2, 20],
      [1, 8, 2, 6, 2, 2, 40],
      [2, 8, 2, 6, 2, 2, 40],
      [2, 12, 2, 6, 2, 2, 40],
      [2, 12, 2, 6, 2, 3, 40],
      [2, 12, 2, 6, 3, 3, 40],
      [2, 12, 2, 9, 3, 3, 40],
      [2, 12, 3, 9, 3, 3, 40],
      [2, 12, 3, 9, 3, 3, 60],
    ],
  },
  armor: {
    labels: ['Evasion', 'Extra evasion', 'DR', 'Extra DR', 'HP', 'MP / WP / SP'],
    rows: [
      [0, 0, 0, 0, 10, 0],
      [1, 2, 0, 0, 20, 0],
      [2, 3, 1, 0, 30, 0],
      [3, 4, 1, 0, 50, 0],
      [3, 4, 1, 0, 50, 5],
      [3, 4, 1, 0, 50, 10],
      [3, 5, 1, 0, 50, 10],
      [3, 5, 1, 1, 50, 10],
      [3, 5, 1, 1, 60, 10],
      [3, 5, 1, 1, 60, 15],
      [3, 5, 1, 1, 60, 20],
      [3, 6, 1, 1, 60, 20],
      [3, 6, 1, 1, 70, 20],
      [3, 6, 1, 1, 70, 25],
      [3, 6, 1, 1, 70, 30],
      [3, 6, 1, 2, 70, 30],
      [3, 7, 1, 2, 70, 30],
      [3, 7, 1, 2, 80, 30],
      [3, 8, 1, 2, 80, 30],
      [3, 8, 1, 3, 80, 30],
    ],
  },
  penArmor: {
    labels: ['Evasion', 'Extra evasion', 'DR', 'Extra DR', 'HP'],
    rows: [
      [1, 1, 0, 0, 0],
      [1, 1, 0, 1, 0],
      [1, 1, 1, 1, 0],
      [1, 1, 1, 1, 20],
      [2, 2, 1, 1, 20],
      [2, 2, 1, 2, 20],
      [2, 2, 2, 2, 20],
      [2, 2, 2, 2, 40],
      [3, 3, 2, 2, 40],
      [3, 3, 2, 3, 40],
      [3, 3, 3, 3, 40],
      [3, 3, 3, 3, 60],
      [4, 4, 3, 3, 60],
      [4, 4, 3, 4, 60],
      [4, 4, 4, 4, 60],
      [4, 4, 4, 4, 80],
      [5, 5, 4, 4, 80],
      [5, 5, 4, 5, 80],
      [5, 5, 5, 5, 80],
      [5, 5, 5, 5, 100],
    ],
  },
  penBoss: {
    labels: ['Evasion', 'Extra evasion', 'DR', 'Extra DR', 'HP'],
    rows: [
      [1, 1, 0, 0, 20],
      [1, 1, 1, 1, 30],
      [2, 2, 1, 1, 40],
      [2, 2, 2, 2, 50],
      [3, 3, 2, 2, 60],
      [3, 3, 3, 3, 70],
      [4, 4, 3, 3, 80],
      [4, 4, 4, 4, 90],
      [5, 5, 5, 5, 100],
      [5, 6, 5, 5, 110],
      [5, 6, 5, 6, 120],
      [6, 6, 5, 6, 120],
      [6, 6, 6, 6, 120],
      [6, 7, 6, 6, 130],
      [6, 7, 6, 7, 140],
      [7, 7, 6, 7, 140],
      [7, 7, 7, 7, 140],
      [7, 8, 7, 7, 150],
      [7, 8, 7, 8, 160],
      [8, 8, 8, 8, 160],
    ],
  },
}

export type CaphrasPiece = {
  id: number
  name: string
  cost: keyof typeof caphrasCosts
  stats: 'weapon' | 'armor' | 'offhand'
}
export const pieces: CaphrasPiece[] = [
  { id: 11014, name: 'Red Nose’s Armor', cost: 'bossArmor', stats: 'armor' },
  { id: 11017, name: 'Dim Tree Spirit’s Armor', cost: 'dimTree', stats: 'armor' },
  { id: 11101, name: 'Griffon’s Helmet', cost: 'bossArmor', stats: 'armor' },
  { id: 11013, name: 'Giath’s Helmet', cost: 'bossArmor', stats: 'armor' },
  { id: 11015, name: 'Bheg’s Gloves', cost: 'bossArmor', stats: 'armor' },
  { id: 11102, name: 'Leebur’s Gloves', cost: 'bossArmor', stats: 'armor' },
  { id: 11103, name: 'Urugon’s Shoes', cost: 'bossArmor', stats: 'armor' },
  { id: 11016, name: 'Muskan’s Shoes', cost: 'bossArmor', stats: 'armor' },
  { id: 10010, name: 'Kzarka main weapon', cost: 'mainWeapon', stats: 'weapon' },
  { id: 14702, name: 'Dandelion awakening weapon', cost: 'awakening', stats: 'weapon' },
  { id: 10140, name: 'Kutum sub-weapon', cost: 'mainWeapon', stats: 'offhand' },
  { id: 10138, name: 'Nouver sub-weapon', cost: 'mainWeapon', stats: 'offhand' },
  { id: 10009, name: 'Liverto / blue awakening', cost: 'blueWeapon', stats: 'weapon' },
  { id: 11071, name: 'Lemoria / Akum armor', cost: 'blueArmor', stats: 'armor' },
  { id: 10005, name: 'Green main / awakening', cost: 'greenWeapon', stats: 'weapon' },
  { id: 10102, name: 'Green sub-weapon', cost: 'greenWeapon', stats: 'offhand' },
  { id: 10934, name: 'Green armor', cost: 'greenArmor', stats: 'armor' },
]

const whole = (value: number, max = 1_000_000_000) =>
  Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0

export function caphrasStats(piece: CaphrasPiece, grade: Grade, level: number) {
  const bossArmor = piece.cost === 'bossArmor' || piece.cost === 'dimTree'
  const penType =
    piece.stats === 'weapon'
      ? 'penWeapon'
      : piece.stats === 'offhand'
        ? 'penOffhand'
        : bossArmor
          ? 'penBoss'
          : 'penArmor'
  const table = bonuses[grade === 'PEN' ? penType : piece.stats]
  const row = table.rows[whole(level, 20) - 1]
  const values: Record<string, number> = Object.fromEntries(table.labels.map((label, i) => [label, row?.[i] ?? 0]))
  if (piece.stats !== 'weapon') return { DP: values.Evasion + (values.DR ?? 0), ...values } as Record<string, number>
  return values
}

export function infused(costs: readonly number[], level: number) {
  return costs.slice(0, whole(level, costs.length)).reduce((sum, cost) => sum + cost, 0)
}

export function caphrasLevel(costs: readonly number[], quantity: number) {
  let left = whole(quantity)
  let level = 0
  while (level < costs.length && left >= costs[level]) left -= costs[level++]
  return { level, left, next: level < costs.length ? costs[level] - left : 0 }
}

export function extractCaphras(quantity: number) {
  const total = whole(quantity)
  const recovered = Math.floor((total * 95) / 100)
  return { recovered, lost: total - recovered, fee: recovered * 100_000 }
}

export type CaphrasPlan = {
  from: number
  to: number
  progress: number
  owned: number
  dust: number
  blackStones: number
}

export function planCaphras(costs: readonly number[], plan: CaphrasPlan) {
  const from = whole(plan.from, costs.length)
  const to = Math.max(from, whole(plan.to, costs.length))
  const progress = whole(plan.progress, Math.max(0, (costs[from] ?? 1) - 1))
  const current = infused(costs, from) + progress
  const required = Math.max(0, infused(costs, to) - current)
  const available = whole(plan.owned)
  const craftable = Math.floor(whole(plan.dust) / 5)
  const useOwned = Math.min(available, required)
  const craft = Math.min(craftable, required - useOwned)
  const buyBlack = Math.max(0, craft - whole(plan.blackStones))
  const buy = required - useOwned - craft
  return {
    from,
    to,
    progress,
    current,
    required,
    useOwned,
    craft,
    buy,
    buyBlack,
    extraction: extractCaphras(current),
    reachable: caphrasLevel(costs, current + available + Math.min(craftable, whole(plan.blackStones))),
  }
}
