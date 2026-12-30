import { z } from 'zod'
import {arenaChoices} from './solare'
import { lifeGearSchema, emptyLifeGear } from './lifeGear'
import { horseSchema, shipSchema, emptyHorse, emptyShip } from './vehicles'
import { nodeSchema, emptyNode } from './nodeWar'
import { classNames } from '@/lib/classes'
import { validReturnEnhancement } from './weaponTransfer'
import {
  isHunting,
  isTrinaAxe,
  huntingStats,
  available,
  canReforge,
  canUseCup,
  cups,
  pieceByKey,
  profileFor,
  slots,
  slotType,
  validListing, canonicalPiece,
} from './equipment'
import { artifactByKey, stoneById } from './lightstones'
import { crystalCount, crystalError } from './crystals'
import { buffById, compatibleBuffs, buffGroups } from './consumables'
import { byEffect, type Addon } from './addons'
import { hasSkillVariant } from './addonPopularity'
import { journalSchema, passiveSchema, treasures } from './character'
import { statKeys } from './stats'
import { caphrasDetails, dormantInfusion } from './enhancing'
import { blankBuild, maxBuilds, type Build, type Library } from './build'
import {
  weaponSlots,
  reformPreset,
  reforgeable,
  selectedSession,
  withoutPersonalData,
  utilityParts,
  isUtility,
  type PresetPart,
} from './presets'

const bounded = (max: number, min = 0) => z.number().int().min(min).max(max)
const distinct = (items: unknown[]) => new Set(items).size === items.length
const clean = z.string().regex(/^[^\x00-\x1f]*$/)
const name = clean
  .min(1)
  .max(75)
  .refine((v) => !!v.trim())
const cls = clean.refine((n) => classNames.includes(n))
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
const stats = z.partialRecord(z.enum(statKeys), z.number().min(-100000).max(100000))
const reforgeList = z
  .array(bounded(21))
  .max(5)
  .refine((a) => distinct(a.map((i) => i % 11)))
const reforgePositions = z.array(bounded(4)).max(5).refine(distinct).optional()
const piece = z
  .strictObject({
    key: clean.max(50),
    listing: bounded(999999, 1).optional(),
    level: bounded(20, -15),
    returnEnhancement: bounded(25, 1).optional(),
    name: clean.max(60).optional(),
    custom: stats.refine((s) => Object.keys(s).length <= 12).optional(),
    reforges: reforgeList.optional(),
    reforgeSlots:reforgePositions,
    solare:z.tuple([bounded(12),bounded(12)]).optional(),
    cup: bounded(999999).optional(),
    price: bounded(1e14).optional(),
    caphras: bounded(20, 1).optional(),
  })
  .refine((p) => {
    const g = pieceByKey.get(p.key)
    if (p.reforgeSlots && p.reforgeSlots.length!==p.reforges?.length) return false
    if (!g)
      return (
        p.key === 'custom' &&
        (p.listing
          ? !p.name &&
            !!p.custom &&
            (isHunting(p.listing)
              ? Object.entries(p.custom).every(([key, v]) => v >= 0 && huntingStats(p.listing).some((k) => k === key))
              : Object.values(p.custom).some(Boolean))
          : !!p.name?.trim() && p.level === 0) &&
        !!p.custom &&
        !p.reforges?.length && !p.solare &&
        !p.cup &&
        !p.caphras
      )
    return (
      !p.listing &&
      (Object.hasOwn(g.levels, p.level) || (g.models && Object.keys(g.models).some(cls=>Object.hasOwn(profileFor(g,cls).levels,p.level)))) &&
      (!p.reforges?.length || canReforge(g)) &&
      (!p.solare || (g.sockets && g.name.startsWith("[AoS]") && p.solare.every(i=>i===0||arenaChoices(g.type).some(c=>c.key===i)))) &&
      (!p.caphras || !!caphrasDetails(g, p) || dormantInfusion(g, p.level)) &&
      (!p.cup || (canUseCup(g) && cups.some((c) => c.id === p.cup && c.type === g.type)))
    )
  }, 'Invalid enhancement or reform').transform(canonicalPiece)
const gear = z.partialRecord(z.enum(slots), piece)
const artifact = clean.refine((k) => !k || artifactByKey.has(k))
const artifactFields = {
  artifacts: z.tuple([artifact, artifact]),
  stones: z.array(bounded(999999,-1).refine((n) => !n || !!stoneById[n])).length(4),
}
const crystalFields = {
  crystals: z
    .array(bounded(999999, -999999))
    .length(crystalCount)
    .refine((ids) => ids.every((n, i) => !crystalError(ids, i, n)), 'Invalid crystal or group limit'),
  unlocks: z.strictObject({
    quest: bounded(2),
    heart: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    outfit: z.boolean(),
    numberedDawn: z.literal(true).optional(),
  }),
}
const buffKey = z.string().refine((k) => String(Number(k)) === k && buffById.has(Number(k)))
const sessionFields = {
  session: z.strictObject({
    ids: z
      .array(bounded(999999, -999999).refine((n) => buffById.has(n)))
      .max(buffGroups.length)
      .refine(compatibleBuffs, 'Conflicting consumables'),
    minutes: bounded(1440, 1),
    prices: z.record(buffKey, bounded(1e11)),
    durations: z.record(buffKey, bounded(1440, 1)),
    inventory: z.record(buffKey, bounded(100000)),
  }),
  buffsOn: z.boolean(),
}
const effect = clean.refine((k) => !k || byEffect.has(k))
const validVariants=({cls,addons}:{cls:string;addons:Addon[]})=>addons.every(row=>!row.variant || hasSkillVariant(cls,row.skill))
const addonFields = {
  cls,
  spec: z.enum(['Succession', 'Awakening']),
  level: bounded(75, 1),
  addons: z
    .array(
      z.strictObject({
        skill: clean.max(80),
        variant: z.literal(1).optional(),
        tier: bounded(3, 1),
        effects: z.tuple([effect, effect]).refine((e) => !e[0] || e[0] !== e[1]),
        effectTiers: z.tuple([bounded(3,1),bounded(3,1)]).optional(),
        note: clean.max(150),
      }),
    )
    .length(6),
  addonsOn: z.boolean(),
}
const reformFields = {
  reforms: z
    .partialRecord(
      z.enum(weaponSlots),
      z.strictObject({
        key: clean.max(50),
        level: bounded(20),
        reforges: reforgeList.refine((ids) => ids.length > 0),
        reforgeSlots: reforgePositions,
      }),
    )
    .refine((rows) =>
      weaponSlots.every((slot) => {
        const row = rows[slot]
        if (!row) return true
        const g = pieceByKey.get(row.key)
        return g?.type === slot && reforgeable(row) && Object.hasOwn(g.levels, row.level)
          && (!row.reforgeSlots || row.reforgeSlots.length===row.reforges.length)
      }),
    ),
}
const partSchema = {
  lifeGear: z.strictObject({ lifeGear: lifeGearSchema }),
  horse: z.strictObject({ horse: horseSchema }),
  ship: z.strictObject({ ship: shipSchema }),
  nodeWar: z.strictObject({ nodeWar: nodeSchema }),
  artifacts: z.strictObject(artifactFields),
  crystals: z.strictObject(crystalFields),
  consumables: z.strictObject(sessionFields),
  addons: z.strictObject(addonFields).refine(validVariants),
  reforms: z.strictObject(reformFields),
  loadout: z.strictObject({ ...artifactFields, ...crystalFields, ...sessionFields, ...reformFields }),
}
const tokenSet = new Set(treasures.flatMap((t, i) => t.pieces.map((_, j) => i + '-' + j)))
const buildSchema = z
  .strictObject({
    id,
    name,
    kind: z.enum(["combat", "life"]).optional(),
    character: clean.max(40),
    gear,
    extras: z.partialRecord(z.enum(['book','outfit_armor','back']),piece)
      .refine(rows=>Object.entries(rows).every(([slot,entry])=>entry && entry.returnEnhancement === undefined && pieceByKey.get(entry.key)?.type===slot))
      .optional(),
    ...artifactFields,
    ...crystalFields,
    ...sessionFields,
    ...addonFields,
    stoneOn: z.boolean(),
    journal: journalSchema,
    passives: passiveSchema.optional(),
    blessings: z.strictObject({ sun: z.boolean(), moon: z.boolean() }).optional(),
    fame: bounded(1e8, -2000000),
    extra: stats,
    fitness: z.tuple([bounded(100), bounded(100), bounded(100)]),
    fitnessOn: z.boolean().optional(),
    lifeRanks: z.array(bounded(180)).length(11).optional(),
    life: z.array(bounded(5000)).length(11),
    lifeGear: lifeGearSchema.optional(),
    horse: horseSchema.optional(),
    ship: shipSchema.optional(),
    nodeWar: nodeSchema.optional(),
    treasures: z
      .array(clean.refine((t) => tokenSet.has(t)))
      .max(tokenSet.size)
      .refine(distinct),
    notes: z.string().max(800),
  })
  .refine(validVariants)
  .refine(
    (b) =>
      slots.every((slot) => {
        const p = b.gear[slot]
        if (!p) return true
        if (!validReturnEnhancement(p, b.cls)) return false
        if (p.key === 'custom') return !p.listing || validListing(p, slot, b.cls)
        const g = pieceByKey.get(p.key)
        return !!g && g.type === slotType[slot] && available(g, b.cls) && Object.hasOwn(profileFor(g,b.cls).levels,p.level)
      }),
    'Equipment does not fit the slot or class.',
  )
  .transform((build) => {
    // Older builds could save the axe and a shield together. Validate both
    // records first, then resolve the conflict without rejecting the library.
    if (build.gear.sub && isTrinaAxe(build.gear.main)) delete build.gear.sub
    return build
  })
export const librarySchema = z
  .strictObject({
    active: id,
    builds: z.array(buildSchema).min(1).max(maxBuilds),
    characterGroups:z.array(z.array(id).min(2).max(maxBuilds)).max(maxBuilds/2).optional(),
  })
  .refine(({characterGroups,builds})=>{
    if(!characterGroups)return true
    const members=characterGroups.flat()
    return distinct(members)&&members.every(id=>builds.some(b=>b.id===id))
  })
  .refine((s) => s.builds.some((b) => b.id === s.active) && distinct(s.builds.map((b) => b.id)))
export function readLibrary(data: unknown): Library | null {
  const result = librarySchema.safeParse(data)
  if (!result.success) return null
  for (const build of result.data.builds) adoptDawnLayout(build)
  return result.data
}
// A save without assigned Dawn crystals can start using the new sockets
// immediately. Keep occupied legacy layouts until the player converts them.
function adoptDawnLayout<T extends {crystals:number[];unlocks: {numberedDawn?:true}}>(build:T) {
  if (!build.crystals.slice(17).some(Boolean)) build.unlocks.numberedDawn = true
  return build
}

export const shareKind = 'gear'
const emptyUtilities = { lifeGear: emptyLifeGear, horse: emptyHorse, ship: emptyShip, nodeWar: emptyNode }
export function documentFor(build: Build, part: PresetPart) {
  const payload =
    part === 'build'
      ? build
      : isUtility(part)
        ? { [part]: build[part] ?? emptyUtilities[part] }
        : Object.fromEntries(
            Object.keys(partSchema[part].shape).map((k) => [
              k,
              k === 'reforms'
                ? reformPreset(build.gear)
                : k === 'session'
                  ? selectedSession(build.session)
                  : build[k as keyof Build],
            ]),
          )
  return { format: 'cronline-gear', version: 1, part, name: build.name, payload } as const
}
export function publicDocumentFor(build: Build, part: PresetPart) {
  return documentFor(withoutPersonalData(build), part)
}
const envelope = z.strictObject({
  format: z.literal('cronline-gear'),
  version: z.literal(1),
  part: z.enum(['build', 'artifacts', 'crystals', 'consumables', 'addons', 'loadout', 'reforms', ...utilityParts]),
  name: clean.min(1).max(100).refine(v=>!!v.trim()),
  payload: z.unknown(),
}).refine(doc=>['crystals','consumables','addons'].includes(doc.part) || doc.name.length<=75)
export function readDocument(data: unknown): { part: PresetPart; build: Build } | null {
  const parsed = envelope.safeParse(data)
  if (!parsed.success) return null
  const { part, name, payload } = parsed.data
  if (part === 'build') {
    const result = buildSchema.safeParse(payload)
    return result.success ? { part, build: adoptDawnLayout(result.data) } : null
  }
  const result = partSchema[part].safeParse(payload)
  if (!result.success) return null
  const blank = blankBuild(name, 'import')
  if ('reforms' in result.data) {
    const { reforms, ...fields } = result.data
    return { part, build: { ...blank, ...fields, gear: reforms } }
  }
  return { part, build: adoptDawnLayout({ ...blank, ...result.data }) }
}
export const sizeOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength

const rate = z.number().min(0).max(100)
export const scenarioSchema = z.object({
  pvp: z.boolean(),
  zone: z.string().max(100),
  favorites: z.array(clean.min(1).max(150)).max(500).refine(distinct).optional(),
  species: z.enum(['normal', 'human', 'kama', 'demi', 'edania']),
  cap: z.number().min(0).max(20000),
  carry: rate,
  dr: z.number().min(0).max(20000),
  hit: rate,
  critical: rate,
  back: rate,
  defender: z.string().refine((c) => classNames.includes(c)),
  spec: z.enum(['Succession', 'Awakening']),
  protected: z.boolean(),
  reduction: rate,
  otherWeapon: rate.default(0),
})
