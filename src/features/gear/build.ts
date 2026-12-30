import { lifeBonuses, type LifeGear } from './lifeGear'
import type { HorseGear, ShipGear } from './vehicles'
import type { NodePlan } from './nodeWar'
import { classNames } from '@/lib/classes'
import { apBonus, dpFlat, dpReduction, monsterBonus } from '@/features/enhance/brackets'
import { add, totals, type Stats } from './stats'
import {
  activeGearSets,
  awakeningOffset,
  isTrinaAxe,
  pieceByKey,
  pieceStats,
  slots,
  slotType,
  type Equipment,
  type Piece,
  type Slot,
} from './equipment'
import { handSlots, transferWeapon } from './weaponTransfer'
import { activeCrystals, arenaBonuses, crystalCount, crystalEffects, crystalPresets, type Unlocks } from './crystals'
import { addonEffects, blankAddon, type Addon } from './addons'
import { artifactByKey, stoneById } from './lightstones'
import { builderStoneEffects } from './builderLightstones'
import { buffEffects, type SessionPlan } from './consumables'
import { preferredSpec, combatProfile, guildFame, guildRanks, fitnessBonuses, journalBonuses, passiveBonuses, levelBonus, type Spec } from './character'
import { classBonuses } from './railBase'
import { classPassives, setRanks } from './characterPassives'

export interface Build {
  kind?: "combat" | "life"
  id: string
  name: string
  character: string
  cls: string
  spec: Spec
  level: number
  gear: Equipment
  extras?: Partial<Record<string, Piece>>
  passives?: Record<string, number>
  blessings?: { sun: boolean; moon: boolean }
  artifacts: [string, string]
  stones: number[]
  crystals: number[]
  unlocks: Unlocks
  session: SessionPlan
  addons: Addon[]
  buffsOn: boolean
  addonsOn: boolean
  stoneOn: boolean
  journal: string[]
  fame: number
  extra: Stats
  fitness: [number, number, number]
  fitnessOn?: boolean
  lifeRanks?: number[]
  life: number[]
  lifeGear?: LifeGear
  horse?: HorseGear
  ship?: ShipGear
  nodeWar?: NodePlan
  treasures: string[]
  notes: string
}
export interface Library {
  active: string
  builds: Build[]
  characterGroups?: string[][]
}
export type Part = 'build' | 'artifacts' | 'crystals' | 'consumables' | 'addons'
export const partNames: Record<Part, string> = {
  build: 'Gear build',
  artifacts: 'Artifacts & lightstones',
  crystals: 'Crystal preset',
  consumables: 'Consumable preset',
  addons: 'Skill add-ons',
}
export const partPaths: Record<Part, string> = {
  build: '/character/default',
  artifacts: '/artifacts/combat/lightstone/sets',
  crystals: '/crystal-planner/user',
  consumables: '/consumable-planner/user',
  addons: '/skill-addon-planner/user',
}
export const maxBuilds = 20
export function uniqueId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
}
export const templates = {
  empty: 'Blank build',
  season: 'PEN Tuvala',
  blackstar: 'Blackstar PvE',
  sovereign: 'Sovereign & Kharazad',
  edana: 'Edana defense',
  edania: 'Inner Edania PvE',
  life: 'Life mastery',
  hunting: 'Hunting · Master Matchlock',
  sniper: 'Hunting · Marni Sniper Rifle',
}
export type Template = keyof typeof templates
export function blankBuild(name: string, id: string): Build {
  return {
    id,
    name,
    character: '',
    cls: classNames[0] ?? 'Warrior',
    spec: 'Awakening',
    level: 60,
    gear: {},
    artifacts: ['', ''],
    stones: [0, 0, 0, 0],
    crystals: Array<number>(crystalCount).fill(0),
    unlocks: { quest: 0, heart: 0, outfit: false, numberedDawn:true },
    session: { ids: [], minutes: 120, prices: {}, durations: {}, inventory: {} },
    addons: Array.from({ length: 6 }, blankAddon),
    buffsOn: true,
    addonsOn: false,
    stoneOn: true,
    journal: [],
    fame: 0,
    extra: {},
    fitness: [0, 0, 0],
    life: Array<number>(11).fill(0),
    treasures: [],
    notes: '',
  }
}
export function templateBuild(template: Template, id = uniqueId(), name: string = templates[template]): Build {
  const b = blankBuild(name, id)
  const equip = (slot: Slot, key: string, level = 0) => {
    b.gear[slot] = { key, level }
  }
  // The guest planner starts with Battle Fortune and the outfit socket active.
  // Saved builds and imported presets keep their own unlock state.
  b.unlocks = { quest: 2, heart: 0, outfit: true, numberedDawn:true }
  if (template === 'empty') return b
  if (template === 'life' || template === 'hunting' || template === 'sniper') {
    equip('alchemy', 'khan-life')
    for (const slot of ['necklace', 'belt', 'ring1', 'ring2', 'ear1', 'ear2'] as const)
      equip(slot, 'pre-' + slotType[slot], 3)
    b.crystals.splice(0, 12, ...crystalPresets[3].ids)
    b.artifacts = ['sethra', 'sethra']
    b.stones = [764002, 764002, 764002, 766101]
    b.session.ids = [9691, 791, 735]
    if (template !== 'life') {
      const sniper = template === 'sniper'
      b.gear.main = { key: 'custom', listing: sniper ? 56519 : 56220, level: 0, custom: {} }
      b.artifacts = ['sethra-Hunting', 'sethra-Hunting']
      b.stones = [sniper ? 764005 : 764013, 764005, 764005, 766101]
    }
    return b
  }
  if (template === 'season') {
    b.level = 61
    for (const slot of slots) if (slot !== 'alchemy') equip(slot, 'tv-' + slotType[slot], 5)
    equip('alchemy', 'spirit')
    b.artifacts = ['marsh', 'marsh']
    b.stones = [758003, 758003, 758003, 766101]
    return b
  }
  if (template === 'edania') {
    b.level = 70
    for (const slot of ['main', 'awake', 'sub'] as const) equip(slot, 'sov-' + slot, 9)
    for (const slot of ['helmet', 'chest', 'gloves', 'shoes'] as const) equip(slot, 'edana-' + slot, 8)
    for (const slot of ['necklace', 'belt', 'ring1', 'ring2', 'ear1', 'ear2'] as const)
      equip(slot, 'ek-' + slotType[slot], 8)
    equip('alchemy', 'exalted')
    b.artifacts = ['kabua-h', 'kabua-h']
    b.stones = [758203, 758203, 758203, 766101]
    b.crystals.splice(0, 12, ...crystalPresets[5].ids)
    b.session.ids = [9692, 1051, 1411]
    b.journal = ['bartali', 'main', 'kzarka']
    b.unlocks = { heart: 0, quest: 2, outfit: false, numberedDawn:true }
    return b
  }
  const boss = template === 'blackstar'
  const edana = template === 'edana'
  for (const slot of ['main', 'awake', 'sub'] as const)
    equip(slot, (boss ? 'bs-' : 'sov-') + slot, boss ? 5 : edana ? 8 : 4)
  for (const [slot, key] of Object.entries({
    helmet: 'labreska',
    chest: 'fallen',
    gloves: 'dahn',
    shoes: 'ator',
  })) {
    equip(slot as Slot, edana ? 'edana-' + slot : key, edana ? 3 : boss ? 2 : 3)
  }
  for (const slot of ['ring1', 'ring2', 'ear1', 'ear2', 'belt', 'necklace'] as const)
    equip(slot, (boss ? 'deb-' : 'kh-') + slotType[slot], boss ? 4 : edana ? 9 : 5)
  equip('alchemy', boss ? 'vell' : 'exalted')
  b.artifacts = edana ? ['dehkia-dr', 'dehkia-dr'] : ['kabua', 'kabua']
  b.stones = edana ? [760004, 760004, 760004, 766101] : [758003, 758003, 758010, 758011]
  b.crystals.splice(0, 12, ...crystalPresets[edana ? 2 : 0].ids)
  if (!boss) b.crystals.fill(15261, 17)
  b.session.ids = [9692, 795, 734]
  b.journal = boss ? ['main'] : ['bartali', 'main', 'kzarka']
  b.unlocks = { heart: 0, quest: 2, outfit: false, numberedDawn:true }
  return b
}
export const initialLibrary: Library = { active: 'first', builds: [templateBuild('empty','first','Build #1')] }
export function incompatibleWeapons(b: Build, cls: string) {
  return handSlots.filter((slot) => {
    const piece = b.gear[slot]
    if (!piece) return false
    const replacement = transferWeapon(slot, piece, b.cls, cls)
    return !replacement || replacement.returnEnhancement !== piece.returnEnhancement ||
      replacement.price !== piece.price || replacement.caphras !== piece.caphras
  })
}
export function withClass(b: Build, cls: string) {
  const gear = { ...b.gear }
  for (const slot of handSlots) {
    const piece = gear[slot]
    if (!piece) continue
    const next = transferWeapon(slot, piece, b.cls, cls)
    if (next) gear[slot] = next
    else delete gear[slot]
  }
  // A different class cannot inherit another class's skill rotation.
  return {
    ...b,
    cls,
    gear,
    spec: cls===b.cls?b.spec:preferredSpec(cls),
    ...(cls !== b.cls ? { addons: b.addons.map(() => blankAddon()), addonsOn: false, ...(b.passives ? {passives: guildRanks(b.passives) ?? {}} : {}) } : {}),
  }
}
// Explicit style edits clear Prime ranks. Calculators that preview both
// weapon columns must leave the saved character alone.
export function withSpecialization(b: Build, spec: Spec): Build {
  if (b.spec === spec) return b
  if (spec !== 'Awakening' || !b.passives) return { ...b, spec }
  const prime = (classPassives[b.cls] ?? []).filter((p) => p.category === 'succession')
  return { ...b, spec, passives: setRanks(b, prime, 0) }
}
export function withPiece(b: Build, slot: Slot, piece: Piece | undefined) {
  const gear = { ...b.gear }
  if (slot === 'main' && isTrinaAxe(piece)) delete gear.sub
  if (slot === 'sub' && piece && isTrinaAxe(gear.main)) delete gear.main
  if (piece) gear[slot] = piece
  else delete gear[slot]
  return { ...b, gear }
}
export function withArtifact(b: Build, index: number, key: string): Build {
  const artifacts: [string, string] = [...b.artifacts]
  artifacts[index] = key
  return { ...b, artifacts }
}
export function activeArtifacts(b: Build) {
  return b.artifacts.map((key) => {
    const item = artifactByKey.get(key)
    return b.lifeGear?.separate && item?.life ? undefined : item
  })
}
export function socketedStones(b: Build) {
  const active = activeArtifacts(b)
  return b.stones.map((id, i) =>
    active[Math.floor(i / 2)] && !(b.lifeGear?.separate && stoneById[id]?.family === 'Flora') ? id : 0,
  )
}
export function applyPart(b: Build, other: Build, part: Part): Build {
  switch (part) {
    case 'artifacts':
      return { ...b, artifacts: other.artifacts, stones: other.stones }
    case 'crystals':
      return { ...b, crystals: other.crystals, unlocks: other.unlocks }
    case 'consumables':
      return { ...b, session: other.session, buffsOn: other.buffsOn }
    case 'addons':
      return {
        ...withSpecialization(withClass(b, other.cls), other.spec),
        addons: other.addons,
        addonsOn: other.addonsOn,
        level: other.level,
      }
    default:
      return { ...other, id: b.id }
  }
}
// A Shai's Sol still has displayed AAP and talent effects. Only the
// Florang and shared AP count for her score in both display modes.
export function gearScore(cls: string, ap: number, aap: number, dp: number) {
  return (cls === 'Shai' ? ap : Math.floor((ap + aap) / 2)) + dp
}

export function calculate(b: Build) {
  const crystals = activeCrystals(b.crystals, b.gear, b.unlocks)
  const sources: Record<string, Stats> = {
    Equipment: add(...Object.values(b.gear).map(p=>pieceStats(p,b.cls)), ...Object.values(b.extras ?? {}).map(p=>pieceStats(p,b.cls))),
    'Gear sets': add(...activeGearSets(b.gear).map((s) => s.stats), ...arenaBonuses(b.gear).map(s => s.stats)),
    'Alchemy effect': b.stoneOn ? (pieceByKey.get(b.gear.alchemy?.key ?? '')?.active ?? {}) : {},
    'Family rewards': journalBonuses(b.journal),
    Class: classBonuses(b),
    'Passive skills': passiveBonuses(b),
    Fitness: b.fitnessOn ? fitnessBonuses(b.fitness) : {},
    'Happy Black Spirit': { sheet: 1, dp: 1, dr: 1, eva: 4, hp: 30, resource: 10, stamina: 20, weight: 20, accuracy: 4 },
    'Level 56': b.level >= 56 ? { dp: 1, dr: 1 } : {},
    'Level 60': b.level >= 60 ? { sheet: 1 } : {},
    'Warm Sun': b.blessings?.sun ? { sheet: 1 } : {},
    'Soft Moon': b.blessings?.moon ? { dp: 1, dr: 1 } : {},
    'Guild fame': add(...guildFame.filter((g) => b.fame >= g.min).map((g) => g.stats)),
    Level: levelBonus(b.level),
    'Character & adjustments': b.extra,
    'Life gear': lifeBonuses(b),
    Artifacts: add(...activeArtifacts(b).map((a) => a?.stats)),
    Lightstones: builderStoneEffects(socketedStones(b)),
    Crystals: crystalEffects(crystals),
    Consumables: b.buffsOn ? buffEffects(b.session.ids) : {},
    'Skill add-ons': b.addonsOn ? addonEffects(b.addons, b.level).stats : {},
  }
  const damageType = combatProfile(b.cls, b.spec).type?.toLowerCase()
  if (damageType === 'melee' || damageType === 'ranged' || damageType === 'magic') {
    const raw = add(...Object.values(sources))
    // The builder's All Accuracy includes each typed artifact, even for
    // a different class. Only matching AP enters the attack total.
    sources['Combat type'] = {
      ap: raw[`${damageType}Ap`] ?? 0,
      accuracy: (raw.meleeAccuracy ?? 0) + (raw.rangedAccuracy ?? 0) + (raw.magicAccuracy ?? 0),
    }
  }
  const critLevel = Math.min(5,Math.max(0,Math.floor(add(...Object.values(sources)).critLevel ?? 0)))
  sources['Critical Hit Level']={crit:[0,5,9,12,15,18][critLevel]}
  const stats = totals(...Object.values(sources))
  const ap = Math.max(0, Math.floor(stats.main + stats.sheet))
  const aap = Math.max(0, Math.floor(stats.awake + stats.sheet))
  // Distortion earrings and Vaha's Dawn can take an unarmored build
  // below zero. Keep that penalty, but don't add negative DP through a
  // manual adjustment alone.
  const nativeDP = Math.floor(stats.dp - (b.extra.dp ?? 0))
  const dp = Math.max(Math.min(0, nativeDP), Math.floor(stats.dp))
  const score = gearScore(b.cls, ap, aap, dp)
  const sheet = b.spec === 'Awakening' ? aap : ap
  const bonus = apBonus(sheet)
  const monsterBracket = monsterBonus(sheet)
  const common = sheet + bonus + stats.ap
  const pve = common + monsterBracket + stats.monster
  const pvp = common + stats.pvp
  return {
    ap,
    aap,
    dp,
    score,
    sheet,
    bonus,
    monsterBracket,
    common,
    pve,
    pvp,
    awakeningOffset: awakeningOffset(b.gear.awake, b.cls),
    stats,
    sources,
    dr: stats.dr + dpFlat(dp),
    dpRate: dpReduction(dp),
  }
}
export type Summary = ReturnType<typeof calculate>
