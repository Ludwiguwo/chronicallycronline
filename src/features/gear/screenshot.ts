import { activeArtifacts, socketedStones, type Build, type Summary } from './build'
import { buffById, buffLabel } from './consumables'
import { activeCrystals, crystalById, crystalIconId, crystalRarity } from './crystals'
import { crystalStacks } from './presetDifferences'
import { buffPresetOrder } from './presetCodes'
import { buildCosts } from './comparisonRows'
import {
  gearGrade,
  cups,
  enhanceMark,
  pieceByKey,
  pieceIcon,
  pieceLabel,
  reforgeIcon,
  reforgeName,
  type Slot,
} from './equipment'
import { stoneById, stoneIconId, artifactGrade } from './lightstones'
import { buffIconUrl } from './loadoutArtwork'
import type { QuoteBook } from './pricing'
import { valuationRequests } from './valuation'
import { magicDrAdjustment } from './railBase'
import { damageTypes } from './railCaps'
import type { Stat } from './stats'
import { arenaByKey, arenaIconId } from './solare'
import { railStats } from './railModel'
import { lifeEquipment, lifeSkill, lifeSkillUrl } from './lifeGear'
import { lifeTools, type LifeSlot } from './lifeBuilderItems'
import { skillSlots } from './lifeBuilderModel'
import { plannedLightstones } from './plannedStones'

export const screenshotSections = {
  name: 'Name',
  gear: 'Gear',
  stats: 'Additional Stats',
  consumables: 'Consumables',
  silver: 'Silver',
  details: 'Gear Details',
  crystals: 'Crystals',
} as const
export type ScreenshotOptions = Record<keyof typeof screenshotSections, boolean>
export const screenshotDefaults: ScreenshotOptions = {
  name: true,
  gear: true,
  stats: true,
  consumables: true,
  silver: true,
  details: true,
  crystals: true,
}

// Top-left coordinates in the 399px gear column, relative to the ring section.
// Entry order also determines the order of the gear details.
export const screenshotSlots = {
  main: [114, 331],
  awake: [174, 342],
  sub: [236, 331],
  helmet: [114, 13],
  chest: [236, 13],
  gloves: [334, 233],
  shoes: [16, 233],
  artifact1: [5, 172],
  artifact2: [345, 172],
  back: [348, 350],
  ring1: [296, 51],
  ring2: [334, 111],
  ear1: [54, 51],
  ear2: [16, 111],
  necklace: [296, 293],
  belt: [54, 293],
  alchemy: [175, 158],
  book: [2, 350],
  outfit_helmet: [142, 96],
  outfit_armor: [212, 96],
  outfit_gloves: [260, 148],
  outfit_shoes: [94, 148],
} as const
export type ScreenshotSlot = keyof typeof screenshotSlots
export const ringSlots = Object.keys(screenshotSlots) as ScreenshotSlot[]
export type ScreenshotItem = { label: string; id?: number; src?: string }
type Attachment = ScreenshotItem &
  ({ kind: 'stone' | 'solare'; socket: number } | { kind: 'cup' } | { kind: 'reforge'; socket: number; han: boolean })
export type EquippedItem = ScreenshotItem & {
  slot: ScreenshotSlot | LifeSlot
  badge?: string
  caphras?: number
  color?: string
  children: Attachment[]
}

const grades = ['#c3c4c6', '#e6eaef', '#48bb78', '#4299e1', '#ecc94b', '#f56565', '#9f7aea']
const gradeColor = (grade?: number) => (grade === undefined ? undefined : grades[grade === 10 ? 6 : grade])

function equipment(b: Build) {
  const artifacts = activeArtifacts(b)
  const stones = socketedStones(b)
  const items: EquippedItem[] = []
  for (const slot of ringSlots) {
    if (slot === 'artifact1' || slot === 'artifact2') {
      const index = slot === 'artifact1' ? 0 : 1
      const artifact = artifacts[index]
      if (!artifact) continue
      items.push({
        slot,
        id: artifact.icon ?? artifact.id,
        label: artifact.name,
        color: grades[artifactGrade(artifact)],
        children: stones.slice(index * 2, index * 2 + 2).flatMap<Attachment>((id, socket) => {
          const stone = stoneById[id]
          return stone ? [{ kind: 'stone', socket, label: stone.name, id: stoneIconId(id) }] : []
        }),
      })
      continue
    }
    const p = b.gear[slot as Slot] ?? b.extras?.[slot]
    if (!p) continue
    const badge = enhanceMark(p)
    const grade = gearGrade(pieceByKey.get(p.key), b.cls)
    // Only catalog labels are public. A free-form custom label may contain a character or account name.
    const name = pieceLabel({ ...p, level: 0, caphras: undefined, name: undefined }, b.cls)
    const children: Attachment[] = []
    const cup = cups.find((cup) => cup.id === p.cup)
    if (cup) children.push({ kind: 'cup', label: cup.name, id: cup.id })
    for (const [i, r] of (p.reforges ?? []).entries()) {
      children.push({
        kind: 'reforge',
        han: r >= 11,
        socket: p.reforgeSlots?.[i] ?? i,
        label: reforgeName(r),
        id: reforgeIcon(r),
      })
    }
    for (const [socket, key] of (p.solare ?? []).entries()) {
      const gem = arenaByKey.get(key)
      if (gem) children.push({ kind: 'solare', socket, label: gem.name, id: arenaIconId(key) })
    }
    items.push({
      slot,
      label: badge ? badge + ' ' + name : name,
      id: pieceIcon(p, b.cls) || undefined,
      color: gradeColor(grade),
      badge,
      caphras: p.caphras,
      children,
    })
  }
  return items
}

const gathering = ['Hoe', 'Lumbering Axe', 'Fluid Collector', 'Tanning Knife', 'Butcher Knife', 'Pickaxe']
const processing = ['Shaking', 'Grinding', 'Heating', 'Filtering', 'Drying', 'Chopping']
const masteryLabels = [
  'All',
  'Gathering',
  ...gathering,
  'Fishing',
  'Hunting',
  'Cooking',
  'Alchemy',
  'Processing',
  ...processing,
  'Training',
  'Sailing',
  'Trading',
  'Farming',
  'Bartering',
]

// All mastery rows share the selected skill's equipment. Specialized
// Gathering and Processing rows inherit their parent skill's experience.
export function screenshotMasteries(b: Build, summary: Summary) {
  const values = railStats(b, summary).find((g) => g.name === 'Mastery')?.rows ?? []
  return masteryLabels
    .map((label, order) => {
      const parent = gathering.includes(label) ? 'Gathering' : processing.includes(label) ? 'Processing' : label
      const name = label + ' Mastery'
      const expKey = parent === 'Bartering' ? 'barterExp' : ((parent.toLowerCase() + 'Exp') as Stat)
      const exp = parent === 'All' ? 0 : (summary.stats[expKey] ?? 0)
      return { name, value: values.find((r) => r.name === name)?.value ?? 0, exp, order }
    })
    .filter((row) => row.value !== 0)
    .sort((a, b) => b.value - a.value || a.order - b.order)
}
function lifeItems(b: Build): EquippedItem[] {
  const skill = lifeSkill(b)
  const rows = lifeEquipment(b).filter((o) => o.group === 'Shared' || o.group === skill)
  const order: LifeSlot[] = [
    'armor',
    'artifact1',
    'artifact2',
    'back',
    'ring1',
    'ring2',
    'earring1',
    'earring2',
    'necklace',
    'belt',
    'alchemy_stone',
    'knot',
    'orb',
    ...lifeTools[skill],
    'book',
    'outfit_armor',
  ]
  const items: EquippedItem[] = []
  for (const entry of rows) {
    const slot = entry.slot as LifeSlot
    if (!slot || slot.startsWith('lightstone')) continue
    const children: Attachment[] = []
    if (slot === 'artifact1' || slot === 'artifact2') {
      const start = slot === 'artifact1' ? 1 : 3
      for (let socket = 0; socket < 2; socket++) {
        const stone = rows.find((o) => o.slot === 'lightstone' + (start + socket))
        if (stone) children.push({ kind: 'stone', socket, label: stone.name, id: stone.icon, src: stone.image })
      }
    }
    const { name, grade, icon, image, mark } = entry
    items.push({
      slot,
      label: [mark, name].filter(Boolean).join(' '),
      badge: mark,
      id: icon,
      src: image,
      color: gradeColor(grade),
      children,
    })
  }
  return items.sort((a, b) => order.indexOf(a.slot as LifeSlot) - order.indexOf(b.slot as LifeSlot))
}

function crystalRows(b: Build) {
  // The image lists the complete preset. Only the calculated summary
  // excludes gems in locked sockets.
  return crystalStacks(b.crystals).map(({ id, count }) => {
    const icon = crystalIconId(id)
    return {
      label: (count > 1 ? count + 'x ' : '') + crystalById.get(id)!.name,
      color: grades[crystalRarity(id)],
      id: icon > 0 ? icon : undefined,
    }
  })
}

export function screenshotSilver(b: Build, book: QuoteBook) {
  const {
    total: { count, missing, value },
    rows,
  } = buildCosts(b, book, true)
  const reference = rows.some((row) => row.source === 'EU reference · December 2026')
  if (missing && missing === count && !value) return 'Unpriced'
  return (missing ? 'Known subtotal · ' : reference ? 'EU estimate · ' : '') + value.toLocaleString('en-US')
}

export function screenshotPriceRequests(b: Build) {
  return valuationRequests([b])
}

const number = (n: number) => Number(n.toFixed(2)).toLocaleString('en-US')
const percent = (n: number) => number(n) + ' %'
const statsFor = ({ stats: s, dr }: Summary, cls: string) => ({
  attack: [
    ['All Accuracy', number(s.accuracy)],
    ['Critical Hit Damage', percent(s.critDmg + s.special)],
  ],
  defense: [
    ['Evasion', number(s.eva + s.meleeEva), number(s.eva + s.rangedEva), number(s.eva + s.magicEva)],
    [
      'Damage Reduction',
      number(dr + s.meleeDr),
      number(dr + s.rangedDr),
      number(dr + s.magicDr + magicDrAdjustment(cls)),
    ],
  ],
  resists: [
    ['STUN', percent(s.resist + s.resistStun)],
    ['GRAB', percent(s.resist + s.resistGrapple)],
    ['KNOCK', percent(s.resist + s.resistDown)],
    ['FLOATING', percent(s.resist + s.resistFloat)],
  ],
})

// The renderer receives an allow-list of visible values, never the build, quote book, or document DOM.
export function screenshotData(
  b: Build,
  summary: Summary,
  options: ScreenshotOptions,
  silver?: string,
  selectedMasteries?: string[],
) {
  const life = b.kind === 'life'
  const skill = lifeSkill(b)
  const equipped = options.gear || options.details ? (life ? lifeItems(b) : equipment(b)) : []
  // Books and outfits appear on the wheel alone. Keep a safe label for
  // custom entries with no sprite so they still have a visible representation.
  const details = options.details
    ? equipped
        .filter((item) => (item.slot !== 'book' && item.slot !== 'outfit_armor') || (!item.id && !item.src))
        // The reform is already visible in both the accessory name and sprite.
        .map((item) =>
          item.children.some((child) => child.kind === 'cup')
            ? { ...item, children: item.children.filter((child) => child.kind !== 'cup') }
            : item,
        )
    : []
  const items = options.gear ? equipped : details
  const all = life && options.gear && options.stats ? screenshotMasteries(b, summary) : []
  const chosen = selectedMasteries ?? all.slice(0, 5).map((r) => r.name)
  const masteries = chosen.flatMap((name) => all.find((row) => row.name === name) ?? [])
  const tools = lifeTools[skill]
  const gear = options.gear
    ? {
        cls: b.cls,
        plannedStones: plannedLightstones(b)
          .filter((stone) => !stone.skill || stone.skill === skill)
          .map(({ index, name, icon }) => ({ index, label: name, id: icon })),
        life: life
          ? { skill, emblem: lifeSkillUrl(skill), masteries, tools, knot: skillSlots(skill).includes('knot') }
          : undefined,
        header: options.name ? (b.character.trim() || 'User') + ' Lv. ' + b.level : undefined,
        score: life
          ? []
          : [
              ['AP', number(summary.ap)],
              ['AAP', number(summary.aap)],
              ['DP', number(summary.dp)],
              ['GS', number(summary.score)],
            ],
        stats: options.stats && !life ? statsFor(summary, b.cls) : undefined,
        buffs:
          options.consumables && b.buffsOn
            ? buffPresetOrder(b.session.ids).map((id) => ({
                label: buffLabel(buffById.get(id)!),
                src: buffIconUrl(id),
              }))
            : [],
        silver: options.silver ? silver : undefined,
      }
    : undefined
  const crystals = options.crystals && !life ? crystalRows(b) : []
  const inactiveCrystals = crystals.length
    ? b.crystals.filter(Boolean).length - activeCrystals(b.crystals, b.gear, b.unlocks).filter(Boolean).length
    : 0
  const hasContent = Boolean(gear || details.length || crystals.length)
  const iconBuffs = gear?.buffs.filter((item) => item.src) ?? []
  const textBuffs = gear?.buffs.filter((item) => !item.src) ?? []
  const gearHeight = gear
    ? (gear.header ? 36 : 0) +
      (life ? 422 + (tools.length ? 56 : 0) + masteries.length * 44 + 8 : 486) +
      (gear.stats ? 276 : 0) +
      (gear.buffs.length ? Math.ceil(iconBuffs.length / 8) * 48 + textBuffs.length * 24 + 8 : 0) +
      (gear.silver ? 52 : 0)
    : 0
  const detailsHeight =
    options.details && (!life || details.length)
      ? 16 + Math.max(0, details.length * 36 - 4) + details.reduce((sum, item) => sum + item.children.length * 28, 0)
      : 0
  const crystalsHeight = options.crystals && !life ? 16 + Math.max(0, crystals.length * 36 - 4) : 0
  const rightHeight = detailsHeight + (detailsHeight && crystalsHeight ? 12 : 0) + crystalsHeight
  const rightX = gear ? 411 : 0
  const width = rightHeight ? rightX + 384 : gear ? 399 : 0
  const height = Math.max(gearHeight, rightHeight)
  return {
    gear,
    items,
    details,
    crystals,
    inactiveCrystals,
    iconBuffs,
    textBuffs,
    hasContent,
    width,
    height,
    gearHeight,
    detailsHeight,
    crystalsHeight,
    rightHeight,
    rightX,
  }
}
export type ScreenshotData = ReturnType<typeof screenshotData>

export function screenshotDescription({ gear, items, crystals }: ScreenshotData) {
  const stats = gear?.stats
  return [
    gear?.header,
    gear?.life?.skill ?? gear?.cls,
    ...(gear?.life?.masteries ?? []).map((r) => r.name + ' ' + r.value + (r.exp ? ' · ' + r.exp + '% EXP' : '')),
    ...[...(gear?.score ?? []), ...(stats?.attack ?? []), ...(stats?.resists ?? [])].map(
      ([name, value]) => name + ' ' + value,
    ),
    ...(stats?.defense ?? []).flatMap(([name, ...values]) =>
      damageTypes.map((type, i) => type + ' ' + name + ' ' + values[i]),
    ),
    ...items.flatMap((item) => [
      item.label + (item.caphras ? ' C' + item.caphras : ''),
      ...item.children.filter((child) => child.kind !== 'cup').map((child) => child.label),
    ]),
    ...(gear?.plannedStones ?? []).map(({ index, label }) => 'Planned lightstone ' + (index + 1) + ' · ' + label),
    ...crystals.map((item) => item.label),
    ...(gear?.buffs ?? []).map((item) => item.label),
    gear?.silver && gear.silver + ' silver',
  ]
    .filter(Boolean)
    .join(' · ')
}
