import { masteryAt, masteryTable } from '@/features/enhance/mastery'
import type { Build, Summary } from './build'
import { lifeMastery, lifeSkillUrl, type LifeSkill } from './lifeGear'

export const railSkills = [
  'gathering',
  'hunting',
  'cooking',
  'alchemy',
  'processing',
  'training',
  'fishing',
  'sailing',
] as const
export type RailSkill = (typeof railSkills)[number]

export const masteryGroups = [
  { title: 'Common', left: 7903, right: 5010 },
  { title: 'Special', left: 50810, right: 54031 },
  { title: 'Rare', left: 4999, right: 721002 },
] as const

const headings: Record<RailSkill, string[]> = {
  gathering: [
    'Chance to get common item',
    'Drop Amount Increase',
    'Chance to get special items',
    'Drop Amount Increase',
    'Chance to get rare items',
    'Drop Amount Increase',
  ],
  hunting: ['Drop Amount Increase'],
  cooking: [
    'Product Increase Amount',
    'By Product Amount Increase',
    'Rare Product Amount Increase',
    'Mass Product Chance',
    'Imperial Silver Bonus',
  ],
  alchemy: [
    'Product Increase Amount',
    'Chance to get common item',
    'Chance to get special items',
    'Chance to get rare items',
    'Imperial Silver Bonus',
  ],
  processing: ['Material Count'],
  training: ['Capture Horse Rate', 'Mount Exp Gain', 'Breeding Chance'],
  fishing: ['Prize Catch Fish Rate', 'Prize Catch Harpoon Level'],
  sailing: ['Accel.', 'Brake', 'Turn', 'Speed'],
}

export function masteryIcon(skill: RailSkill) {
  return lifeSkillUrl(titleCase(skill))
}

function titleCase(skill: RailSkill): LifeSkill {
  return (skill[0].toUpperCase() + skill.slice(1)) as Capitalize<RailSkill>
}

export function masteryTotal(b: Build, summary: Summary, skill: RailSkill) {
  return lifeMastery(b, summary, titleCase(skill))
}

// Values as displayed in the public Gear Builder mastery dialogs, Dec 2026.
// The publisher rounds Gathering and early Hunting bonuses in its tables.
// Keep this display precision separate from the shared calculator.
const gathering: number[][] = [
  [0, 0, 0, 0, 0],
  [16, 8, 4, 10, 3.33],
  [19.8, 9.9, 4.95, 12.38, 4.13],
  [23.99, 11.99, 6, 14.99, 5],
  [28.56, 14.28, 7.14, 17.85, 5.95],
  [33.49, 16.75, 8.37, 20.93, 6.98],
  [38.8, 19.4, 9.7, 24.25, 8.08],
  [44.47, 22.23, 11.12, 27.79, 9.26],
  [50.49, 25.25, 12.62, 31.56, 10.52],
  [56.87, 28.43, 14.22, 35.54, 11.85],
  [63.59, 31.8, 15.9, 39.74, 13.25],
  [70.65, 35.33, 17.66, 44.16, 14.72],
  [78.05, 39.02, 19.51, 48.78, 16.26],
  [85.77, 42.89, 21.44, 53.61, 17.87],
  [93.82, 46.91, 23.46, 58.64, 19.55],
  [102.19, 51.09, 25.55, 63.87, 21.29],
  [110.87, 55.44, 27.72, 69.29, 23.1],
  [119.86, 59.93, 29.96, 74.91, 24.97],
  [129.15, 64.57, 32.29, 80.72, 26.91],
  [138.74, 69.37, 34.68, 86.71, 28.9],
  [148.62, 74.31, 37.15, 92.89, 30.96],
  [158.79, 79.39, 39.7, 99.24, 33.08],
  [169.23, 84.62, 42.31, 105.77, 35.26],
  [179.96, 89.98, 44.99, 112.47, 37.49],
  [190.96, 95.48, 47.74, 119.35, 39.78],
  [202.22, 101.11, 50.55, 126.39, 42.13],
  [213.74, 106.87, 53.44, 133.59, 44.53],
  [225.53, 112.76, 56.38, 140.95, 46.98],
  [237.56, 118.78, 59.39, 148.47, 49.49],
  [249.84, 124.92, 62.46, 156.15, 52.05],
  [262.36, 131.18, 65.59, 163.97, 54.66],
  [275.11, 137.56, 68.78, 171.94, 57.31],
  [288.1, 144.05, 72.02, 180.06, 60.02],
  [301.31, 150.66, 75.33, 188.32, 62.77],
  [314.75, 157.38, 78.69, 196.72, 65.57],
  [328.4, 164.2, 82.1, 205.25, 68.42],
  [342.27, 171.13, 85.57, 213.92, 71.31],
  [356.34, 178.17, 89.09, 222.71, 74.24],
  [370.62, 185.31, 92.65, 231.64, 77.21],
  [385.09, 192.54, 96.27, 240.68, 80.23],
  [400, 200, 100, 249.85, 85],
  [404.49, 202.24, 101.12, 252.81, 85.97],
  [409.25, 204.62, 102.31, 255.78, 86.96],
  [414.04, 207.02, 103.51, 258.77, 87.96],
  [418.85, 209.43, 104.71, 261.78, 88.96],
  [423.7, 211.85, 105.92, 264.81, 89.97],
  [428.57, 214.28, 107.14, 267.86, 90.99],
  [433.47, 216.73, 108.37, 270.92, 92.01],
  [438.4, 219.2, 109.6, 274, 93.03],
  [443.35, 221.68, 110.84, 277.09, 94.06],
  [448.33, 224.17, 112.08, 280.21, 95.1],
  [453.35, 226.67, 113.34, 283.34, 96.15],
  [458.38, 229.19, 114.6, 286.49, 97.2],
  [463.45, 231.73, 115.86, 289.66, 98.25],
  [468.54, 234.27, 117.14, 292.84, 99.31],
  [473.67, 236.83, 118.42, 296.04, 100.38],
  [478.82, 239.41, 119.7, 299.26, 101.45],
  [484, 242, 121, 302.5, 102.53],
  [489.2, 244.6, 122.3, 305.75, 103.62],
  [494.44, 247.22, 123.61, 309.02, 104.71],
  [500, 250, 125, 312.31, 105.8],
]
const hunting = [
  0, 15, 19.2, 22.67, 26.4, 30.4, 34.65, 39.16, 43.91, 48.9, 54.14, 59.61, 65.3, 71.22, 77.36, 83.72, 90.29, 97.06,
  104.04, 111.21, 118.58, 126.14, 133.88, 141.8, 149.9, 158.17, 166.6, 175.2, 183.97, 192.88, 201.95, 211.16, 220.52,
  230.02, 239.65, 249.42, 259.31, 269.32, 279.45, 289.7,
]
const mountExp = [
  0, 2.7, 3.1, 3.6, 4, 4.5, 5.1, 5.6, 6.2, 6.8, 7.5, 8.1, 8.8, 9.5, 10.3, 11.1, 11.9, 12.7, 13.6, 14.5, 16.5, 18.6,
  20.8, 23.1, 25.6, 28.2, 30.9, 33.8, 36.7, 39.8, 43, 46.4, 49.8, 52.7, 55.7, 58.7, 61.8, 65, 68.2, 71.6,
]

function bonuses(skill: RailSkill, row: readonly number[]) {
  const [minimum, a, b, c, d, e] = row
  const i = minimum / 50
  switch (skill) {
    case 'gathering':
      return [a, ...(gathering[i] ?? row.slice(2))]
    case 'cooking':
      return [b, d, c, a, e]
    case 'sailing':
      return [a, d, c, b]
    case 'training':
      return [a, mountExp[i] ?? b, c]
    case 'hunting':
      return [hunting[i] ?? a]
    case 'fishing':
      return [a, minimum >= 1200 ? 3 : minimum >= 700 ? 2 : minimum >= 200 ? 1 : 0]
    default:
      return row.slice(1)
  }
}

export function railMastery(skill: RailSkill, total: number) {
  const table = masteryTable(skill)
  const { current } = masteryAt(table, total)
  return {
    title: table.label,
    headings: headings[skill],
    rows: table.rows.map((row) => ({
      // The public Processing dialog labels its first row 2 (10 materials).
      minimum: skill === 'processing' && row[0] === 0 ? 2 : row[0],
      active: row === current,
      values: bonuses(skill, row).map((value, index) => {
        if (skill === 'processing') return String(value)
        if (skill === 'fishing' && index === 1) return '+' + value
        return (skill === 'fishing' || skill === 'hunting' ? '+' : '') + value.toFixed(2) + '%'
      }),
    })),
  }
}
