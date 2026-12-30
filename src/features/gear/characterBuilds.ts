import { arrayMove } from '@dnd-kit/sortable'
import { initialLibrary, withClass, type Build, type Library } from './build'

// Group membership belongs to the local library. A build shared as JSON or
// imported by another user never contains references to any other save.
export function characterBuilds(library: Library, id: string) {
  const group = library.characterGroups?.find((ids) => ids.includes(id))
  return library.builds.filter((b) => (group ? group.includes(b.id) : b.id === id))
}

function progression(b: Build) {
  const {
    character,
    cls,
    spec,
    level,
    passives,
    blessings,
    journal,
    fame,
    fitness,
    fitnessOn,
    lifeRanks,
    life,
    treasures,
  } = b
  return {
    character,
    cls,
    spec,
    level,
    passives,
    blessings,
    journal,
    fame,
    fitness,
    fitnessOn,
    lifeRanks,
    life,
    treasures,
  }
}
export function sameProgress(a: Build, b: Build) {
  return JSON.stringify(progression(a)) === JSON.stringify(progression(b))
}
function onCharacter(other: Build, source: Build): Build {
  // Resolve class-specific weapons and reset that build's own invalid skills
  // before carrying over the character fields. Keep its equipment and presets.
  const converted = other.cls === source.cls ? other : withClass(other, source.cls)
  return { ...converted, ...progression(source) }
}
export function addBuild(library: Library, build: Build, characterOf?: string | Build): Library {
  // An unlinked copy uses the visible draft's character progress while the
  // original stored in the library remains its immutable reset point.
  const id = typeof characterOf === 'string' ? characterOf : characterOf?.id
  const saved = library.builds.find((x) => x.id === id)
  const source = saved && typeof characterOf === 'object' ? characterOf : saved
  const next = source ? onCharacter(build, source) : build
  const result = { ...library, active: next.id, builds: [...library.builds, next] }
  if (!source) return result
  const groups = library.characterGroups ?? []
  const found = groups.find((group) => group.includes(source.id))
  const characterGroups = found
    ? groups.map((g) => (g === found ? [...g, build.id] : g))
    : [...groups, [source.id, build.id]]
  return { ...result, characterGroups }
}
export function detachCharacter(library: Library, id: string): Library {
  const { characterGroups, ...rest } = library
  if (!characterGroups) return library
  const kept = characterGroups.map((group) => group.filter((key) => key !== id)).filter((group) => group.length > 1)
  return kept.length ? { ...rest, characterGroups: kept } : rest
}

// Default names describe the position in the list. A custom name stays with
// the same build when it moves, even if it happens to contain a number.
function atPosition(build: Build, oldIndex: number, index: number) {
  if (oldIndex < 0 || index === oldIndex || build.name !== 'Build #' + (oldIndex + 1)) return build
  return { ...build, name: 'Build #' + (index + 1) }
}
function numbered(previous: Build[], next: Build[]) {
  return next.map((build, index) => atPosition(build, previous.indexOf(build), index))
}
export function reorderBuilds(library: Library, from: string, to: string): Library {
  const a = library.builds.findIndex((o) => o.id === from)
  const z = library.builds.findIndex((o) => o.id === to)
  if (a < 0 || z < 0 || a === z) return library
  return { ...library, builds: numbered(library.builds, arrayMove(library.builds, a, z)) }
}
export function removeBuild(library: Library, id: string): Library {
  const index = library.builds.findIndex((build) => build.id === id)
  if (index < 0) return library
  if (library.builds.length === 1) return initialLibrary
  const builds = numbered(library.builds, library.builds.toSpliced(index, 1))
  const active = library.active === id ? builds[Math.min(index, builds.length - 1)].id : library.active
  return { ...detachCharacter(library, id), active, builds }
}
export function editBuild(library: Library, value: Build): Library {
  const original = library.builds.find((b) => b.id === value.id)
  if (!original) return library
  const group = library.characterGroups?.find((ids) => ids.includes(value.id))
  const propagate = group && !sameProgress(value, original)
  return {
    ...library,
    builds: library.builds.map((other) => {
      if (other.id === value.id) return value
      return propagate && group.includes(other.id) ? onCharacter(other, value) : other
    }),
  }
}

// Capture just the changed builds. Restoring a batch must preserve unrelated
// saves, the active selection and any intervening reordering.
export type Revision = Pick<Library, 'builds' | 'characterGroups'> & { order: string[] }
export function revision(before: Library, after: Library): Revision {
  return {
    builds: before.builds.filter((b) => !after.builds.includes(b)),
    characterGroups: before.characterGroups,
    order: before.builds.map((b) => b.id),
  }
}
export function restoreRevision(library: Library, revision: Revision): Library {
  const { characterGroups, ...rest } = library
  return {
    ...rest,
    ...(revision.characterGroups ? { characterGroups: revision.characterGroups } : {}),
    builds: library.builds.map((b, index) => {
      const previous = revision.builds.find((o) => o.id === b.id)
      return previous ? atPosition(previous, revision.order.indexOf(b.id), index) : b
    }),
  }
}
