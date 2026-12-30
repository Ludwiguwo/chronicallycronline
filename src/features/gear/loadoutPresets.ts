import { blankBuild, uniqueId, type Build, type Library } from './build'
import { blankAddon, effectTier } from './addons'
import { skillGroups } from './loadoutArtwork'
import { presetUnlocks } from './crystals'
import { mergePreset } from './presets'
import { publicDocumentFor, readDocument } from './validation'

export type LoadoutKind = 'crystals' | 'consumables' | 'addons'
export const loadoutKinds = ['crystals', 'consumables', 'addons'] as const
export const loadoutKey = (kind: LoadoutKind) => 'gear.loadouts.' + kind + '.v1'
export const loadoutLimit = 20
export const loadoutNames = { crystals: 'Crystal', consumables: 'Consumable', addons: 'Skill add-on' }
export type LoadoutEntry = { id: string; build: Build }
export type LoadoutShelf = { entries: LoadoutEntry[]; links: Record<string, string> }
export type LoadoutShelves = Partial<Record<LoadoutKind, LoadoutShelf>>
export const currentId = 'current'
export const noneId = 'none'
export const newId = 'new'

export function blankLoadout(b: Build, kind: LoadoutKind): Build {
  if (kind === 'crystals') return { ...b, crystals: b.crystals.map(() => 0) }
  if (kind === 'consumables') return { ...b, session: { ...b.session, ids: [] } }
  return { ...b, addons: b.addons.map(() => blankAddon()) }
}
export function filledLoadout(b: Build, kind: LoadoutKind) {
  if (kind === 'crystals') return b.crystals.some(Boolean)
  if (kind === 'consumables') return b.session.ids.length > 0
  return b.addons.some((row) => row.skill.trim() || row.effects.some(Boolean) || row.note)
}
export function exampleLoadout(b: Build, kind: LoadoutKind): Build {
  const example = blankBuild('Example Preset', 'example')
  example.cls = b.cls
  example.spec = b.spec
  example.level = b.level
  if (kind === 'crystals') {
    example.unlocks = { ...b.unlocks }
  }
  if (kind === 'consumables') example.session.ids = [-16, 9692, 795, -23]
  if (kind === 'addons') {
    const skills = skillGroups(b.cls, b.spec)
    const options = skills.flatMap((g) => g.skills)
    const warrior = b.cls === 'Warrior' && b.spec === 'Awakening'
    const names = warrior
      ? ['Solar Flare I', 'Flow: Reckless Blow', 'Grave Digging I', 'Flow: Armor Break']
      : options.slice(0, 4).map((s) => s[0])
    const effects: [string, string][] = [
      ['speed', 'shred'],
      ['shred', 'dr'],
      ['shred', 'dr'],
      ['shred', 'targetSpeed'],
    ]
    names.forEach((name, i) => {
      const skill = options.find((s) => s[0] === name)
      if (!skill) return
      const row: (typeof example.addons)[number] = { skill: name, tier: skill[1], effects: effects[i], note: '' }
      const savedTier = [2, 3, 2, 2][i]
      if (warrior && savedTier !== skill[1]) row.effectTiers = [savedTier, savedTier]
      example.addons[i] = row
    })
    // Saving a skill rotation does not make its temporary effects permanent.
    // Apply effects in the editor is an explicit simulation option.
    example.addonsOn = false
  }
  return example
}

// The build remains self-contained for calculations, exports and undo.
// Identity is explicit. Equality only checks that a stored link is current.
export function sameLoadout(a: Build, b: Build, kind: LoadoutKind) {
  if (kind === 'crystals')
    return (
      a.crystals.every((n, i) => n === b.crystals[i]) &&
      (a.unlocks.numberedDawn === b.unlocks.numberedDawn || !a.crystals.slice(17).some(Boolean))
    )
  if (kind === 'consumables')
    return (
      a.session.minutes === b.session.minutes &&
      a.session.ids.length === b.session.ids.length &&
      a.session.ids.every((id, i) => id === b.session.ids[i] && a.session.durations[id] === b.session.durations[id])
    )
  return (
    a.cls === b.cls &&
    a.addons.every((r, i) => {
      const other = b.addons[i]
      return (
        r.skill === other.skill &&
        r.variant === other.variant &&
        r.tier === other.tier &&
        r.note === other.note &&
        r.effects[0] === other.effects[0] &&
        r.effects[1] === other.effects[1] &&
        effectTier(r, 0) === effectTier(other, 0) &&
        effectTier(r, 1) === effectTier(other, 1)
      )
    })
  )
}

export function loadoutPatch(b: Build, src: Build, kind: LoadoutKind, editing = false): Partial<Build> | null {
  if (kind === 'crystals') {
    const unlocks = editing ? src.unlocks : presetUnlocks(b.unlocks, src.unlocks, src.crystals)
    return { crystals: src.crystals, ...(editing || unlocks !== b.unlocks ? { unlocks } : {}) }
  }
  // The preset's specialization selects the skill catalog. The character
  // keeps its own damage specialization when equipping that rotation.
  if (kind === 'addons') return b.cls === src.cls ? { addons: src.addons, addonsOn: src.addonsOn } : null
  const { session, buffsOn } = mergePreset(b, src, kind).build
  return { session, buffsOn }
}
export function draftLoadout(b: Build, src: Build, kind: LoadoutKind, editing = false): Build {
  const patch = loadoutPatch(b, src, kind, editing)
  if (!patch) return { ...src, level: b.level }
  return { ...b, ...patch, ...(kind === 'addons' ? { spec: src.spec } : {}), name: src.name }
}

export function linkedLoadout(shelf: LoadoutShelf, b: Build, kind: LoadoutKind): LoadoutEntry | undefined {
  const linked = shelf.entries.find((e) => e.id === shelf.links[b.id])
  if (linked && sameLoadout(b, linked.build, kind)) return linked
}
export function activeLoadout(shelf: LoadoutShelf, b: Build, kind: LoadoutKind): LoadoutEntry | undefined {
  const linked = linkedLoadout(shelf, b, kind)
  if (linked) return linked
  if (!filledLoadout(b, kind)) return
  return { id: currentId, build: b }
}

// Equip explicitly on the active build. Elsewhere only update a copy that
// still matches this exact saved preset. Unlocks, activation switches and
// private session details belong to the receiving build.
export function applyShelf(
  library: Library,
  kind: LoadoutKind,
  before: LoadoutShelf,
  next: LoadoutShelf,
  activePatch?: Partial<Build>,
) {
  const links: Record<string, string> = {}
  const builds = library.builds.map((b) => {
    if (b.id === library.active && activePatch) {
      const selected = { ...b, ...activePatch }
      const entry = linkedLoadout(next, selected, kind)
      if (entry) links[b.id] = entry.id
      return selected
    }
    const source = linkedLoadout(before, b, kind)
    if (!source) return b
    const updated = next.entries.find((e) => e.id === source.id)
    if (!updated) return blankLoadout(b, kind)
    const patch = loadoutPatch(b, updated.build, kind)
    if (!patch) return b
    links[b.id] = source.id
    if (sameLoadout(b, updated.build, kind)) return b
    return { ...b, ...patch, buffsOn: b.buffsOn, addonsOn: b.addonsOn }
  })
  return { library: { ...library, builds }, shelf: { ...next, links } }
}

// A manual edit, incompatible style or removal detaches a build. A fresh
// build starts independent even when an empty preset matches it exactly.
export function reconcileLinks(
  before: Library,
  next: Library,
  links: Record<string, string>,
  kind: LoadoutKind,
  cloneOf?: string,
) {
  const kept: Record<string, string> = {}
  for (const build of next.builds) {
    const old =
      before.builds.find((x) => x.id === build.id) ??
      (cloneOf && build.id === next.active ? before.builds.find((x) => x.id === cloneOf) : undefined)
    if (old && Object.hasOwn(links, old.id) && sameLoadout(old, build, kind)) kept[build.id] = links[old.id]
  }
  return kept
}
export function saveShelf(shelf: LoadoutShelf, kind: LoadoutKind) {
  // Avoid duplicating a complete build, inventory, notes or unit price history
  // for every preset. Use the same validated format as file import/export.
  return {
    entries: shelf.entries.map(({ id, build }) => ({ id, doc: publicDocumentFor(build, kind) })),
    links: shelf.links,
  }
}
export function readShelf(value: unknown, kind: LoadoutKind, b: Build): LoadoutShelf {
  if (value === undefined || value === null)
    return { entries: [{ id: 'example', build: exampleLoadout(b, kind) }], links: {} }
  const parsed: LoadoutShelf = { entries: [], links: {} }
  if (!value || typeof value !== 'object' || !('entries' in value) || !Array.isArray(value.entries)) return parsed
  const valid = (id: unknown): id is string =>
    typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id) && !Object.hasOwn(Object.prototype, id)
  for (const entry of value.entries.slice(0, loadoutLimit)) {
    if (
      !entry ||
      !valid(entry.id) ||
      [noneId, currentId, newId].includes(entry.id) ||
      parsed.entries.some((e) => e.id === entry.id)
    )
      continue
    const saved = readDocument(entry.doc)
    if (saved?.part === kind) parsed.entries.push({ id: entry.id, build: saved.build })
  }
  if ('links' in value && value.links && typeof value.links === 'object') {
    for (const [buildId, link] of Object.entries(value.links)) {
      if (valid(buildId) && valid(link) && parsed.entries.some((e) => e.id === link)) parsed.links[buildId] = link
    }
  }
  return parsed
}

export function upsertLoadout(shelf: LoadoutShelf, id: string, build: Build): LoadoutShelf | null {
  const index = shelf.entries.findIndex((e) => e.id === id)
  if (index < 0 && shelf.entries.length >= loadoutLimit) return null
  const entry = { id: index < 0 ? uniqueId() : id, build }
  return { ...shelf, entries: index < 0 ? [...shelf.entries, entry] : shelf.entries.toSpliced(index, 1, entry) }
}

export function removeLoadout(shelf: LoadoutShelf, id: string): LoadoutShelf {
  return {
    entries: shelf.entries.filter((e) => e.id !== id),
    links: Object.fromEntries(Object.entries(shelf.links).filter(([, link]) => link !== id)),
  }
}
