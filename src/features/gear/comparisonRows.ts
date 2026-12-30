import { calculate, type Build } from './build'
import {
  reforgeIcon,
  pieceLabel,
  pieceByKey,
  slotNames,
  slots,
  slotType,
  pieceIcon,
  cups,
  reforgeRows,
  type Piece,
} from './equipment'
import { arenaByKey, arenaChoices, arenaIconId } from './solare'
import { huntingOverview } from './hunting'
import { weaponSlots } from './presets'
import { crystalById, crystalSlotLabel, lockReason, crystalIconId } from './crystals'
import { artifactByKey, stoneById, stoneIconId } from './lightstones'
import type { QuoteBook } from './pricing'
import { lifeEquipment } from './lifeGear'
import { lifeItemKey, lifeSlotName, valuationRows, valueSubtotal, type ValueRow } from './valuation'
import { caphrasDetails } from './enhancing'
import { shopping, buffById, buffGroups, buffLabel } from './consumables'
import { describe, groupKey, statKeys, statNames, unit, type Stat } from './stats'
import { availableSkills, byEffect } from './addons'
import { buffIconUrl, skillIconUrl } from './loadoutArtwork'

const reductions = new Set<Stat>(['fall', 'autoFish', 'cookTime', 'alchemyTime', 'harvestTime'])

export function compareStats(b: Build) {
  const s = calculate(b)
  const hunting = huntingOverview(b, s)
  const lines: [string, number, string][] = [
    ['AP', s.ap, ''],
    ['AAP', s.aap, ''],
    ['DP', s.dp, ''],
    ['Gear score', s.score, ''],
    ['Active AP bracket', s.bonus, ''],
    ['Monster bracket', s.monsterBracket, ''],
    ['Monster AP', s.pve, ''],
    ['PvP AP', s.pvp, ''],
    ['DR with bracket', s.dr, ''],
    ['DP reduction', s.dpRate, '%'],
    ['Total AP', s.common, ''],
    ['Hunting mastery total', hunting.mastery, ''],
    ['Extra items from butchering', hunting.items, '%'],
    ['Hunting EXP total', hunting.exp, '%'],
    ['Active matchlock reload', hunting.reload ?? 0, '%'],
  ]
  for (const k of statKeys) lines.push([statNames[k] + (k === 'dp' ? ' contributions' : ''), s.stats[k], unit(k)])
  return lines
}
export function statChanges(left: Build, right: Build) {
  const a = compareStats(left)
  const b = compareStats(right)
  const start = a.length - statKeys.length
  return a.map(([name, value, suffix], i) => ({
    name,
    left: value,
    right: b[i][1],
    suffix,
    group: i < 11 ? 'Loadout' : i < start ? 'Hunting' : groupKey(statKeys[i - start]),
    lower: i >= start && (statKeys[i - start].startsWith('target') || reductions.has(statKeys[i - start])),
  }))
}
export const extraLabels: Record<string, string> = {
  book: 'Adventurer’s tome',
  back: 'Back',
  outfit_armor: 'Outfit armor',
  outfit_helmet: 'Outfit helmet',
  outfit_gloves: 'Outfit gloves',
  outfit_shoes: 'Outfit shoes',
}
export type ItemLine = {
  key: string
  group: string
  label: string
  name: string
  id?: number
  art?: string
  detail?: string
  inactive?: boolean
}
function activeGroups(...builds: Build[]) {
  const groups = new Set(builds.flatMap((b) => b.session.ids.map((id) => buffById.get(id)!.group)))
  return buffGroups.filter((group) => groups.has(group))
}
export function equipmentRows(b: Build, groups = activeGroups(b)): ItemLine[] {
  const rows: ItemLine[] = []
  function append(key: string, group: string, label: string, name?: string, id?: number, inactive = false) {
    rows.push({ key, group, label, name: name || 'Empty', id, inactive: !!(name && inactive) })
  }
  function equip(key: string, label: string, p?: Piece) {
    append(
      key,
      'Equipment',
      label,
      pieceLabel(p, b.cls),
      p && pieceIcon(p, b.cls),
      key === 'alchemy' && !!p && !b.stoneOn,
    )
    if (p?.custom) rows.at(-1)!.detail = describe(p.custom) || undefined
  }
  for (const slot of slots) equip(slot, slotNames[slot], b.gear[slot])
  for (const [key, label] of Object.entries(extraLabels)) equip(key, label, b.extras?.[key])
  for (const slot of weaponSlots) {
    const piece = b.gear[slot]
    for (let i = 0; i < 5; i++) {
      const position = piece?.reforgeSlots?.indexOf(i) ?? i
      const n = piece?.reforges?.[position]
      append(
        slot + '-r' + i,
        'Reforge stones',
        slotNames[slot] + ' · ' + (i + 1),
        n === undefined ? undefined : (n >= 11 ? 'HAN · ' : '') + statNames[reforgeRows[n % 11][0]],
        n !== undefined ? reforgeIcon(n) : undefined,
      )
    }
  }
  for (const slot of slots) {
    if (!arenaChoices(slotType[slot]).length) continue
    for (let i = 0; i < 2; i++) {
      const id = b.gear[slot]?.solare?.[i]
      append(
        slot + '-arena' + i,
        'Arena crystals',
        slotNames[slot] + ' · ' + (i + 1),
        id ? arenaByKey.get(id)?.name : undefined,
        id ? arenaIconId(id) : undefined,
      )
    }
  }
  for (const slot of ['necklace', 'belt', 'ear1', 'ear2', 'ring1', 'ring2'] as const) {
    const cup = cups.find((o) => o.id === b.gear[slot]?.cup)
    append(slot + '-cup', 'Cups', slotNames[slot], cup?.name, cup?.id)
  }
  b.artifacts.forEach((key, i) => {
    const a = artifactByKey.get(key)
    append(
      'artifact' + i,
      'Artifacts',
      'Artifact ' + (i + 1),
      a?.name,
      a?.icon ?? a?.id,
      !!(b.lifeGear?.separate && a?.life),
    )
  })
  b.stones.forEach((id, i) => {
    const a = artifactByKey.get(b.artifacts[Math.floor(i / 2)])
    append(
      'stone' + i,
      'Lightstones',
      'Lightstone ' + (i + 1),
      stoneById[id]?.name,
      stoneIconId(id),
      !a || !!(b.lifeGear?.separate && (a.life || stoneById[id]?.family === 'Flora')),
    )
  })
  b.crystals.forEach((id, i) =>
    append(
      'crystal' + i,
      'Crystals',
      crystalSlotLabel(i, b.unlocks),
      crystalById.get(id)?.name,
      crystalArt(id),
      !!lockReason(i, b.gear, b.unlocks),
    ),
  )
  const selected = new Map(b.session.ids.map((id) => buffById.get(id)!).map((item) => [item.group, item]))
  for (const group of groups) {
    const buff = selected.get(group)
    append(
      'buff-' + group,
      'Consumables',
      group,
      buff && buffLabel(buff),
      buff && buff.id > 0 ? buff.id : undefined,
      !b.buffsOn,
    )
    if (buff && buff.id < 0) rows.at(-1)!.art = buffIconUrl(buff.id)
  }
  const used = new Set<string>()
  b.addons.forEach((a, i) => {
    const skill = a.skill.trim().toLowerCase()
    const inactive = !b.addonsOn || !skill || i >= availableSkills(b.level) || used.has(skill)
    append(
      'addon' + i,
      'Skill add-ons',
      'Skill ' + (i + 1),
      [a.skill, ...a.effects.map((id) => byEffect.get(id)?.label)].filter(Boolean).join(' · '),
      undefined,
      inactive,
    )
    if (skill) {
      used.add(skill)
      rows.at(-1)!.detail = 'Tier ' + a.tier
    }
    if (a.skill) rows.at(-1)!.art = skillIconUrl(b.cls, a.skill)
  })
  if (b.kind === 'life') {
    const life = lifeEquipment(b).map((o) => ({
      key: lifeItemKey(o),
      group: o.group + ' gear',
      label: lifeSlotName(o),
      name: [o.mark, o.name].filter(Boolean).join(' '),
      id: o.icon,
      art: o.image,
    }))
    return [...life, ...rows.filter((row) => row.group === 'Crystals' || row.group === 'Consumables')]
  }
  return rows
}
export function crystalArt(id: number) {
  const art = crystalIconId(id)
  return art > 0 ? art : undefined
}
export function compareEquipment(a: Build, b: Build) {
  const groups = activeGroups(a, b)
  const index = (b: Build) => new Map(equipmentRows(b, groups).map((r) => [r.key, r]))
  const x = index(a),
    y = index(b)
  return [...new Set([...x.keys(), ...y.keys()])].map((key) => {
    const { group, label } = (x.get(key) ?? y.get(key))!
    const empty: ItemLine = { key, group, label, name: 'Empty' }
    const left = x.get(key) ?? empty,
      right = y.get(key) ?? empty
    return {
      left,
      right,
      key,
      group,
      label,
      changed:
        left.name !== right.name ||
        left.id !== right.id ||
        left.art !== right.art ||
        left.inactive !== right.inactive ||
        left.detail !== right.detail,
    }
  })
}

export const priceGroups = [
  'Gear',
  'Caphras',
  'Crystals',
  'Reforge stones',
  'Lightstones',
  'Artifacts',
  'Cups',
] as const
export type PriceGroup = (typeof priceGroups)[number]
function priceGroup(r: ValueRow): PriceGroup {
  if (r.part === 'Reforms')
    return r.key.endsWith('-caphras') ? 'Caphras' : r.key.endsWith('-cup') ? 'Cups' : 'Reforge stones'
  if (r.part === 'Artifacts' && (r.key.startsWith('stone') || r.key.includes('-lightstone'))) return 'Lightstones'
  return r.part
}
export function buildCosts(b: Build, book: QuoteBook, estimates = false) {
  const rows = valuationRows(b, book, estimates, extraLabels)
  const caphras =
    b.kind === 'life'
      ? 0
      : Object.values(b.gear).reduce(
          (sum, p) => sum + (p.caphras ? (caphrasDetails(pieceByKey.get(p.key), p)?.stones ?? 0) : 0),
          0,
        )
  const costs = priceGroups.map((group) => ({ group, ...valueSubtotal(rows.filter((r) => priceGroup(r) === group)) }))
  // Hourly consumables are a running cost, separate from the acquisition
  // total. A disabled session keeps its selection without consuming it.
  const buffs = shopping(b.buffsOn ? b.session : { ...b.session, ids: [] }, book.prices)
  const art = new Map(equipmentRows(b).map((r) => [r.key, r.id]))
  return {
    caphras,
    costs,
    total: valueSubtotal(rows),
    buffs,
    rows: rows.map((r) => ({
      ...r,
      group: priceGroup(r),
      art: r.art ?? art.get(r.key) ?? (r.image ? undefined : r.id),
    })),
  }
}
export type CostRow = ReturnType<typeof buildCosts>['rows'][number]
type BuffQuote = ReturnType<typeof shopping>['rows'][number]
function hourlyQuote(b: Build, row: BuffQuote) {
  const { item, price } = row
  const source =
    b.session.prices[item.id] !== undefined
      ? 'Build override'
      : item.fixed !== undefined
        ? 'Fixed price'
        : price === undefined
          ? 'Unpriced'
          : 'Market'
  return { ...row, source }
}
function difference(left?: { price?: number }, right?: { price?: number }) {
  // An empty slot has no acquisition cost. An equipped piece without a
  // price is unknown, even when the item on the opposite side is quoted.
  return (left && left.price === undefined) || (right && right.price === undefined)
    ? undefined
    : (right?.price ?? 0) - (left?.price ?? 0)
}
export function compareCosts(a: Build, b: Build, book: QuoteBook, estimates = false) {
  const left = buildCosts(a, book, estimates),
    right = buildCosts(b, book, estimates)
  const x = new Map(left.rows.map((row) => [row.key, row]))
  const y = new Map(right.rows.map((row) => [row.key, row]))
  const rows = [...new Set([...x.keys(), ...y.keys()])].map((key) => {
    const left = x.get(key),
      right = y.get(key)
    const delta = difference(left, right)
    return {
      key,
      left,
      right,
      delta,
      label: (left ?? right)!.label,
      group: (left ?? right)!.group,
      changed:
        left?.name !== right?.name ||
        left?.price !== right?.price ||
        left?.partial !== right?.partial ||
        left?.mark !== right?.mark ||
        left?.source !== right?.source ||
        left?.id !== right?.id,
    }
  })
  const leftBuffs = new Map(left.buffs.rows.map((row) => [row.item.group, row]))
  const rightBuffs = new Map(right.buffs.rows.map((row) => [row.item.group, row]))
  const hourly = activeGroups(a, b).flatMap((group) => {
    const l = leftBuffs.get(group)
    const r = rightBuffs.get(group)
    if (!l && !r) return []
    const x = l && hourlyQuote(a, l),
      y = r && hourlyQuote(b, r)
    return [
      {
        group,
        left: x,
        right: y,
        delta: difference(x && { price: x.hourly }, y && { price: y.hourly }),
        changed:
          x?.item.id !== y?.item.id || x?.duration !== y?.duration || x?.price !== y?.price || x?.source !== y?.source,
      },
    ]
  })
  return { left, right, rows, hourly }
}
export function changeValue(a: ReturnType<typeof valueSubtotal>, b: ReturnType<typeof valueSubtotal>) {
  return a.missing || b.missing ? undefined : b.value - a.value
}
export function shareKey(value: string) {
  const key = value.trim()
  const valid = (id: string) => /^[a-zA-Z0-9_-]{1,120}$/.test(id)
  if (valid(key)) return key
  try {
    const url = new URL(key)
    const id = url.searchParams.get('share') ?? ''
    return ['https:', 'http:'].includes(url.protocol) && valid(id) ? id : undefined
  } catch {
    return undefined
  }
}
