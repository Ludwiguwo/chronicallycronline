// Source references and the distinction between printed rates and curated client
// values are recorded in docs/enhance.md. All rates here are percentages.
// Index 0 of a step list always refers to the first supported TARGET stage.
export const ranks = ['Base', 'PRI', 'DUO', 'TRI', 'TET', 'PEN', 'HEX', 'SEP', 'OCT', 'NOV', 'DEC']
const originRanks = ['Base', 'Desperate', 'Distorted', 'Silent', 'Wailing', 'Obliterating']

export type Group = 'Weapon' | 'Armor' | 'Accessory' | 'Life skill'
export type Step = {
  target: number
  base: number
  reference: number
  softcapRate?: number
  cron: number
  pity: number
  material: string
  count: number
  durability: number
  drop: boolean
  failGain: number
  fixed?: boolean
  repairWithCopy?: boolean
  manualCron?: boolean
}

export type GearLine = {
  key: string
  title: string
  group: Group
  parts: { name: string; icon?: number }[]
  steps: Step[]
  source: number
  comment?: string
  shared?: string
  plus15?: boolean
  calibrated?: boolean
}

type LineConfig = {
  rates: number[]
  stacks?: number[]
  crons: number[]
  pity: number[]
  quantity?: number[]
  material: string
  durability: number
  from?: number
  fixed?: boolean
  firstDrop?: number
  normalGear?: boolean
}

function steps(config: LineConfig): Step[] {
  return config.rates.map((base, i) => {
    const target = (config.from ?? 1) + i
    return {
      target,
      base,
      reference: config.stacks?.[i] ?? 0,
      // Both lines have a lower chance threshold for reduced stack gains.
      softcapRate: config.material === 'causality'||config.material==='apeiron' ? [70,50,40,30][i]??20 : undefined,
      cron: config.crons[i],
      pity: config.pity[i],
      material: config.material === 'dawn' && target === 10 ? 'dawnStone' : config.material,
      count: config.quantity?.[i] ?? 1,
      durability: config.durability,
      drop: target >= (config.firstDrop ?? 2),
      fixed: config.fixed,
      failGain: config.fixed ? 0 : config.normalGear ? target + 1 : 1,
    }
  })
}

const slots = ['Necklace', 'Earring', 'Ring', 'Belt']
function accessories(name: string, icons: number[] = []) {
  return slots.map((slot, i) => ({ name: name + ' ' + slot, icon: icons[i] }))
}

const edanaStacks = [120, 150, 180, 210, 240, 270, 300, 310, 320, 350]
const edanaChances = [68.9, 47.2, 31.35, 24.2, 14.87, 6.66, 5.89, 4.99, 2.32, 1.74]

// NA/EU updates 9476 and 9131. Internally, 0 is +15, so PRI remains 1.
// Guaranteed steps do not consume stacks or activate the Ancient Anvil.
function tuvala(group: 'Weapon' | 'Armor'): GearLine {
  const weapon = group === 'Weapon'
  const lower = [100, 100, 100, 100, 100, 100, 100, 70, 68, 67, 66, 65, 64, 60, 55]
  const stages: Step[] = [
    ...lower.map((base, i) => ({
      target: i - 14,
      base,
      reference: 0,
      cron: 0,
      pity: i < 7 ? 0 : i === 14 ? 3 : 2,
      material: 'black',
      count: 1,
      durability: i < 7 ? 0 : 5,
      drop: false,
      failGain: i < 7 ? 0 : 1,
      fixed: i < 7,
    })),
    ...steps({
      rates: [100, 100, 100],
      crons: [0, 0, 0],
      pity: [0, 0, 0],
      material: 'concentrated',
      durability: 20,
      fixed: true,
      firstDrop: 4,
    }),
    ...steps({
      from: 4,
      rates: [7, 5],
      crons: [0, 0],
      pity: [4, 4],
      stacks: [30, 40],
      material: 'concentrated',
      durability: 10,
      normalGear: true,
    }).map((s) => ({ ...s, manualCron: true })),
    {
      target: 6,
      base: 100,
      reference: 0,
      cron: 0,
      pity: 0,
      material: weapon ? 'ascentWeapon' : 'ascentArmor',
      count: 1,
      durability: 0,
      drop: false,
      failGain: 0,
      fixed: true,
    },
    ...steps({
      from: 7,
      rates: [1.5, 1, 0.75, 0.6],
      stacks: [100, 120, 140, 160],
      crons: [0, 220, 260, 355],
      pity: [10, 11, 12, 13],
      quantity: [15, 25, 35, 50],
      material: 'concentrated',
      durability: 20,
      firstDrop: 8,
    }),
  ]
  return {
    key: weapon ? 'tuvala-weapon' : 'tuvala-armor',
    title: 'Tuvala ' + group.toLowerCase(),
    group,
    source: 487,
    shared: 'tuvala',
    plus15: true,
    parts: (weapon ? ['main weapon', 'awakening weapon', 'sub-weapon'] : ['Helmet', 'Armor', 'Gloves', 'Shoes']).map(
      (part) => ({ name: 'Tuvala ' + part }),
    ),
    steps: stages.map((s) => ({ ...s, repairWithCopy: true })),
    comment:
      'Post-graduation rates use official stack examples. Repair estimates use duplicate Tuvala gear. Check the editable failure penalty in game.',
  }
}

export const lines: GearLine[] = [
  {
    key: 'sovereign',
    title: 'Sovereign',
    group: 'Weapon',
    source: 415,
    shared: 'sovereign',
    parts: [
      { name: 'Sovereign main weapon' },
      { name: 'Sovereign awakening weapon' },
      { name: 'Sovereign sub-weapon' },
    ],
    steps: steps({
      rates: [8.55, 4.12, 2, 0.91, 0.469, 0.273, 0.16, 0.1075, 0.0485, 0.0242],
      stacks: [60, 75, 90, 100, 150, 210, 240, 270, 300, 300],
      crons: [0, 320, 560, 780, 970, 1350, 1550, 2250, 2760, 3920],
      pity: [3, 5, 10, 20, 30, 35, 50, 75, 165, 330],
      material: 'primordial',
      durability: 20,
    }),
  },
  {
    key: 'blackstar',
    title: 'Blackstar weapon',
    group: 'Weapon',
    source: 402,
    shared: 'blackstar',
    plus15: true,
    parts: [
      { name: 'Blackstar Longsword', icon: 715001 },
      { name: 'Blackstar Gauntlet', icon: 715017 },
      { name: 'Blackstar Greatsword', icon: 731101 },
      { name: 'Blackstar Shield', icon: 735001 },
    ],
    comment:
      'TET and PEN weapon rates and Cron counts are curated client values. Other classes use the same weapon tiers. Check your in-game tooltip.',
    steps: steps({
      from: 4,
      rates: [0.51, 0.2],
      stacks: [150, 200],
      crons: [591, 3670],
      pity: [9, 15],
      material: 'flawless',
      durability: 20,
      normalGear: true,
    }),
  },
  {
    key: 'boss',
    title: 'Boss defense gear',
    group: 'Armor',
    source: 402,
    shared: 'boss',
    plus15: true,
    parts: [
      { name: 'Red Nose’s Armor', icon: 11014 },
      { name: 'Dim Tree Spirit’s Armor', icon: 11017 },
      { name: 'Bheg’s Gloves', icon: 11015 },
      { name: 'Leebur’s Gloves', icon: 11102 },
      { name: 'Urugon’s Shoes', icon: 11103 },
      { name: 'Muskan’s Shoes', icon: 11016 },
      { name: 'Giath’s Helmet', icon: 11013 },
      { name: 'Griffon’s Helmet', icon: 11101 },
    ],
    comment:
      'Standard boss armor rates and Cron counts are curated client values. Check the tooltip on your gear before spending.',
    steps: steps({
      rates: [11.76, 7.69, 6.25, 2, 0.3],
      stacks: [20, 30, 40, 60, 110],
      crons: [0, 0, 38, 114, 429],
      pity: [5, 7, 8, 12, 35],
      material: 'concentrated',
      durability: 10,
      normalGear: true,
      firstDrop: 3,
    }),
  },
  {
    key: 'slumbering',
    title: 'Slumbering Origin',
    group: 'Armor',
    source: 160,
    shared: 'slumbering',
    parts: [
      { name: 'Fallen God’s Armor', icon: 719898 },
      { name: 'Labreska’s Helmet', icon: 719897 },
      { name: 'Dahn’s Gloves', icon: 719899 },
      { name: 'Ator’s Shoes', icon: 719900 },
    ],
    comment:
      'Curated client rates and Cron counts. Agris limits include the July 2026 reduction. Check your in-game tooltip.',
    steps: steps({
      rates: [2, 1, 0.5, 0.2, 0.0025],
      stacks: [80, 110, 160, 230, 300],
      crons: [0, 1500, 2100, 2700, 4000],
      pity: [8, 10, 12, 20, 1000],
      material: 'chaotic',
      durability: 30,
    }),
  },
  {
    key: 'edana',
    title: 'Edana',
    group: 'Armor',
    source: 475,
    shared: 'edana',
    calibrated: true,
    parts: ['Heavensmite', 'Abyssveil', 'Oathgrip', 'Furystride'].map((name) => ({ name: 'Edana · ' + name })),
    comment:
      'Rates interpolate from rounded official stack examples. Durability and failure stack gain are editable planning assumptions.',
    steps: steps({
      rates: edanaChances.map((pct, i) => pct / (1 + edanaStacks[i] / 10)),
      stacks: edanaStacks,
      crons: [0, 890, 910, 940, 970, 1320, 1760, 2250, 2760, 3280],
      pity: [2, 3, 5, 8, 11, 22, 25, 30, 65, 85],
      material: 'edana',
      durability: 30,
    }),
  },
  {
    key: 'kharazad',
    title: 'Kharazad',
    group: 'Accessory',
    source: 419,
    parts: accessories('Kharazad'),
    steps: steps({
      rates: [16.3, 7.3, 4.57, 2.89, 1.91, 1.29, 0.88, 0.57, 0.32, 0.172],
      stacks: [40, 60, 90, 130, 170, 200, 230, 260, 280, 300],
      crons: [0, 120, 280, 540, 840, 1090, 1480, 1880, 2850, 3650],
      pity: [3, 5, 7, 8, 10, 12, 15, 20, 25, 30],
      quantity: [1, 2, 3, 4, 6, 8, 10, 12, 15, 1],
      material: 'dawn',
      durability: 30,
    }),
  },
  {
    key: 'ekleta',
    title: 'Ekleta',
    group: 'Accessory',
    source: 480,
    parts: accessories('Ekleta'),
    steps: steps({
      rates: [1.83, 1.57, 1.33, 1.11, 0.91, 0.73, 0.58, 0.44, 0.31, 0.2],
      stacks: [140, 155, 175, 195, 205, 220, 230, 265, 305, 310],
      crons: [0, 290, 590, 960, 1150, 1420, 1590, 1780, 2790, 3130],
      pity: [7, 7, 8, 9, 10, 12, 14, 16, 20, 30],
      material: 'causality',
      durability: 20,
    }),
  },
  {
    key: 'apeiron',
    title: 'Apeiron',
    group: 'Accessory',
    source: 480,
    parts: accessories('Apeiron', [11733, 11898, 12144, 12298]),
    steps: steps({
      rates: [0.91, 0.84, 0.77, 0.7, 0.63, 0.56, 0.49, 0.42, 0.364, 0.235],
      stacks: [240, 250, 255, 260, 265, 280, 285, 300, 305, 310],
      crons: [0, 2160, 2290, 2490, 2670, 2820, 2980, 3050, 3290, 3620],
      pity: [9, 9, 10, 10, 11, 12, 13, 15, 17, 27],
      material: 'apeiron',
      durability: 20,
    }),
  },
  {
    key: 'preonne',
    title: 'Preonne',
    group: 'Life skill',
    source: 433,
    parts: accessories('Preonne', [705533, 705534, 705535, 705536]),
    comment:
      'Fixed enhancement chance. Your stack is unaffected by failures and successes. Repairs are excluded for this profile.',
    steps: steps({
      rates: [25, 20, 15, 13, 11, 10, 9, 8.5, 8, 7.5],
      crons: [0, 360, 670, 990, 1430, 1890, 2390, 2690, 2750, 2810],
      pity: [6, 8, 10, 12, 14, 15, 17, 18, 19, 20],
      quantity: [15, 16, 17, 18, 19, 20, 21, 22, 23, 25],
      material: 'gem',
      durability: 0,
      fixed: true,
    }),
  },
  tuvala('Weapon'),
  tuvala('Armor'),
]

export type Gear = GearLine & { id: string; part: number; name: string; icon?: number }
export const gear: Gear[] = lines.flatMap((line) =>
  line.parts.map((piece, part) => ({
    ...line,
    ...piece,
    part,
    id: line.key + '-' + part,
  })),
)

export function getGear(id: string) {
  return gear.find((piece) => piece.id === id) ?? gear[0]
}
export function rankName(piece: GearLine, rank: number) {
  if (rank <= 0 && piece.plus15) return rank === -15 ? 'Base' : '+' + (15 + rank)
  return (piece.key === 'slumbering' ? originRanks : ranks)[rank]
}
export function stageLabel(piece: GearLine, step: Step) {
  return rankName(piece, step.target - 1) + ' → ' + rankName(piece, step.target)
}
export function stepFor(piece: Gear, rank: number) {
  const step = piece.steps.find((s) => s.target === rank) ?? piece.steps[0]
  if (step.material === 'apeiron' || step.material === 'causality')
    return { ...step, material: step.material + piece.part }
  return step
}
export function pityKey(piece: Gear, step: Step) {
  return (piece.shared ?? piece.id) + '-' + step.target
}

/** Links can only select a supported stage, never change the profile data. */
export function linkedUpgrade(search: URLSearchParams) {
  const piece = gear.find((g) => g.id === search.get('gear'))
  const target = search.get('target')
  if (!piece || !target || !/^-?\d{1,2}$/.test(target)) return
  const step = piece.steps.find((s) => s.target === Number(target))
  if (step) return { piece, step }
}
