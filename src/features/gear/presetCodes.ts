import { z } from 'zod'
import { blankBuild, type Build } from './build'
import { effectTier, addonKey, type Addon } from './addons'
import { addonEffectKeys } from './addonEffects'
import { addonChoices } from './addonPopularity'
import { plannerClassOrder, type Spec } from './character'
import { buffs, selectBuff } from './consumables'
import { crystalOrder, crystals, numberDawnSlots } from './crystals'
import { skillGroups } from './loadoutArtwork'
import type { AddonSkillStyle } from './loadoutSkills'
import type { LoadoutKind } from './loadoutPresets'
import { readDocument, publicDocumentFor } from './validation'
import lookup from './catalog/presetCodes.json'

// These are the numeric codes shown in the public preset dialogs. Neither
// image names nor the Pearl Abyss class IDs identify an exported preset.
type SkillCodes = { index: number } & Partial<Record<AddonSkillStyle, number[]>>
type CodeTable = {
  crystals: Record<string, number>
  consumables: Record<string, number>
  skills: Record<string, SkillCodes>
  effects: number[][]
}
const codes: CodeTable = lookup
function itemCodes(rows: { id: number }[], exceptions: Record<string, number>) {
  const local = new Map<number, number>()
  const external = new Map<number, number>()
  for (const { id } of rows) {
    const code = exceptions[id] ?? id
    if (code <= 0) continue
    local.set(code, id)
    external.set(id, code)
  }
  return { local, external }
}
const crystalCodes = itemCodes(crystals, codes.crystals)
export const crystalPresetId = (id: number) => crystalCodes.external.get(id)
const buffCodes = itemCodes(buffs, codes.consumables)
// The selector and the public export put categories in catalog order, then
// sort each category by its export code. Offensive elixirs and enhancers
// share a position, so adding one need not move all of the other kind.
const sections = [...new Set(buffs.map((item) => item.section))]
const buffPosition = new Map(
  buffs.map(({ id, section }) => [
    id,
    {
      section,
      rank: sections.indexOf(section === 'Elixir Enhancer' ? 'Elixir (Offensive)' : section),
      code: buffCodes.external.get(id) ?? id,
    },
  ]),
)
function inOrder(previous: number, current: number) {
  const prior = buffPosition.get(previous)!
  const item = buffPosition.get(current)!
  return item.section === prior.section ? item.code >= prior.code : item.rank >= prior.rank
}
function orderPreset(ids: readonly number[]) {
  const ordered: number[] = []
  for (const id of ids) {
    if (!buffPosition.has(id)) continue
    // Insert at the end of a tie. Avoid a non-transitive Array.sort
    // comparator between the two kinds of elixir at the same rank.
    let start = 0,
      end = ordered.length
    while (start < end) {
      const mid = (start + end) >>> 1
      if (inOrder(ordered[mid], id)) start = mid + 1
      else end = mid
    }
    ordered.splice(start, 0, id)
  }
  return ordered
}
export function buffPresetOrder(ids: readonly number[]) {
  // Keep the relative order of ties in an already sorted imported preset.
  return ids.every((id, i) => buffPosition.has(id) && (!i || inOrder(ids[i - 1], id))) ? [...ids] : orderPreset(ids)
}
export function selectPresetBuff(ids: number[], id: number) {
  return orderPreset(selectBuff(ids, id))
}
const socketCodes = crystalOrder.map((slot, i) => [slot, slot >= 17 ? slot + 13 : i + 1] as const)
const localSocket = new Map(socketCodes.map(([key, code]) => [code, key]))

type Choice = { name: string; variant?: 1; tier: number; code: number }
const skills = new Map<string, Choice[]>()
function choices(cls: string, spec: Spec) {
  const key = cls + ' ' + spec
  let rows = skills.get(key)
  if (rows) return rows
  if (!Object.hasOwn(codes.skills, cls)) return []
  const groups = codes.skills[cls]
  rows = skillGroups(cls, spec).flatMap(({ style, skills: group }) => {
    const ids = groups[style]
    if (!ids) return []
    return addonChoices(cls, style, group).map(({ name, variant, tier }, i) => ({ name, variant, tier, code: ids[i] }))
  })
  skills.set(key, rows)
  return rows
}
function importEffect(code: number, tier: number) {
  if (code === 0) return { key: '', tier }
  const index = codes.effects.findIndex((ids) => ids.includes(code))
  if (index < 0) return null
  const ids = codes.effects[index]
  return { key: addonEffectKeys[index], tier: ids[tier - 1] === code ? tier : ids.indexOf(code) + 1 }
}
function exportEffect(row: Addon, index: number) {
  const key = row.effects[index]
  if (!key) return 0
  const i = addonEffectKeys.findIndex((k) => k === key)
  return codes.effects[i]?.[effectTier(row, index) - 1]
}
const integer = z.number().int().min(0).max(999999999)
const name = z
  .string()
  .max(100)
  .regex(/^[^\x00-\x1f]*$/)
// Validate the original keys before the record parser can strip any unknown ones.
const numbered = z
  .unknown()
  .refine(
    (value) =>
      !!value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).every((key) => /^[1-9]\d?$/.test(key)),
  )
const numericKey = z.string().regex(/^[1-9]\d?$/)
const crystalCode = z.strictObject({ name, export: numbered.pipe(z.record(numericKey, integer)) })
const buffCode = z.strictObject({
  name,
  export: z
    .string()
    .max(12000)
    .regex(/^(?:[1-9]\d{0,8}(?:,[1-9]\d{0,8})*)?$/),
})
const skillCode = z.strictObject({
  name,
  class_id: integer,
  spec: z.union([z.literal(0), z.literal(1)]),
  addons: numbered.pipe(z.record(z.string().regex(/^[1-6]$/), z.tuple([integer, integer, integer]))),
})

// Use the same final validation as our own JSON imports. A bad item,
// duplicate limit, incompatible socket or unavailable skill rejects the
// entire code. The receiver keeps their unlocks, inventory and prices.
export function readGarmothPreset(data: unknown, target: Build): { part: LoadoutKind; build: Build } | null {
  const c = crystalCode.safeParse(data)
  if (c.success) {
    const b = blankBuild(c.data.name.trim() || 'Imported crystals', 'import')
    b.unlocks = { ...target.unlocks, numberedDawn: true }
    for (const [key, code] of Object.entries(c.data.export)) {
      const slot = localSocket.get(Number(key))
      const id = code === 0 ? 0 : crystalCodes.local.get(code)
      if (slot === undefined || id === undefined) return null
      b.crystals[slot] = id
    }
    return validated(b, 'crystals')
  }
  const f = buffCode.safeParse(data)
  if (f.success) {
    const b = blankBuild(f.data.name.trim() || 'Imported consumables', 'import')
    b.session.minutes = target.session.minutes
    b.session.ids = []
    if (f.data.export)
      for (const text of f.data.export.split(',')) {
        const id = buffCodes.local.get(Number(text))
        if (id === undefined) return null
        b.session.ids.push(id)
      }
    return validated(b, 'consumables')
  }
  const s = skillCode.safeParse(data)
  if (!s.success) return null
  const cls = plannerClassOrder[s.data.class_id]
  if (!cls || codes.skills[cls]?.index !== s.data.class_id) return null
  const b = blankBuild(s.data.name.trim() || 'Imported add-ons', 'import')
  b.cls = cls
  b.spec = s.data.spec === 0 ? 'Awakening' : 'Succession'
  b.level = target.level
  const options = choices(cls, b.spec)
  const used = new Set<string>()
  for (const [key, [code, first, second]] of Object.entries(s.data.addons)) {
    if (!code && !first && !second) continue
    const skill = options.find((row) => row.code === code)
    if (!skill) return null
    const a = importEffect(first, skill.tier),
      z = importEffect(second, skill.tier)
    if (!a || !z) return null
    const row: Addon = { skill: skill.name, tier: skill.tier, effects: [a.key, z.key], note: '' }
    if (skill.variant) row.variant = skill.variant
    if (a.tier !== row.tier || z.tier !== row.tier) row.effectTiers = [a.tier, z.tier]
    const id = addonKey(row)
    if (used.has(id)) return null
    used.add(id)
    b.addons[Number(key) - 1] = row
  }
  // The public code carries skill choices and tiers, not combat uptime.
  b.addonsOn = false
  return validated(b, 'addons')
}
function validated(build: Build, part: LoadoutKind) {
  const checked = readDocument(publicDocumentFor(build, part))
  return checked ? { part, build: checked.build } : null
}
export function readPlannerInput(data: unknown, target: Build) {
  return readDocument(data) ?? readGarmothPreset(data, target)
}

export function garmothPresetCode(b: Build, part: LoadoutKind): string | undefined {
  const name = b.name.trim()
  if (!name || !validated(b, part)) return
  if (part === 'crystals') {
    const sockets: Record<string, number> = {}
    const ids = numberDawnSlots(b.crystals, b.gear, b.unlocks)
    for (const [i, key] of socketCodes) {
      if (!ids[i]) continue
      const code = crystalPresetId(ids[i])
      if (!code) return
      sockets[key] = code
    }
    return JSON.stringify({ name, export: sockets })
  }
  if (part === 'consumables') {
    const ids = buffPresetOrder(b.session.ids).map((id) => buffCodes.external.get(id))
    if (ids.length !== b.session.ids.length || ids.some((id) => !id)) return
    return JSON.stringify({ name, export: ids.join(',') })
  }
  const class_id = plannerClassOrder.indexOf(b.cls)
  if (class_id < 0 || codes.skills[b.cls]?.index !== class_id) return
  const options = choices(b.cls, b.spec)
  const addons: Record<string, number[]> = {}
  for (const [i, row] of b.addons.entries()) {
    if (!row.skill && !row.effects.some(Boolean)) continue
    const skill = options.find((skill) => skill.name === row.skill && skill.variant === row.variant)
    const a = exportEffect(row, 0),
      z = exportEffect(row, 1)
    if (!skill?.code || a === undefined || z === undefined) return
    addons[i + 1] = [skill.code, a, z]
  }
  const data = { class_id, spec: b.spec === 'Awakening' ? 0 : 1, name, addons }
  return readGarmothPreset(data, b) ? JSON.stringify(data) : undefined
}
