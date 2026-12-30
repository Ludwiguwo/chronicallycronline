import { readSaved } from '@/lib/state'
import { initialLibrary, type Build, type Library } from './build'
import {
  applyShelf,
  loadoutKey,
  loadoutKinds,
  readShelf,
  reconcileLinks,
  saveShelf,
  type LoadoutKind,
  type LoadoutShelf,
  type LoadoutShelves,
} from './loadoutPresets'

export type ShelfChange = { key: string; before: unknown; after: unknown }

export function snapshotShelves(b: Build) {
  const shelves: LoadoutShelves = {}
  for (const kind of loadoutKinds) shelves[kind] = readShelf(readSaved(loadoutKey(kind), null), kind, b)
  return shelves
}

export function shelfEdit(library: Library, b: Build, kind: LoadoutKind, value: LoadoutShelf, patch?: Partial<Build>) {
  const key = loadoutKey(kind)
  const before = readSaved<unknown>(key, null)
  const result = applyShelf({ ...library, active: b.id }, kind, readShelf(before, kind, b), value, patch)
  return {
    next: { ...result.library, active: library.active },
    change: { key, before, after: saveShelf(result.shelf, kind) },
  }
}

// Keep links outside the portable build documents. Most edits affect
// equipment only. Avoid validating or serializing the preset library then.
export function changedLinks(previous: Library, next: Library, cloneOf?: string) {
  const changes: ShelfChange[] = []
  for (const kind of loadoutKinds) {
    const key = loadoutKey(kind)
    const before = readSaved<ReturnType<typeof saveShelf> | null>(key, null)
    if (!before?.links || typeof before.links !== 'object') continue
    const links = next === initialLibrary ? {} : reconcileLinks(previous, next, before.links, kind, cloneOf)
    if (
      Object.keys(links).length === Object.keys(before.links).length &&
      Object.entries(links).every(([id, value]) => before.links[id] === value)
    )
      continue
    changes.push({ key, before, after: { ...before, links } })
  }
  return changes
}

export function reverseChanges(changes: ShelfChange[]) {
  return changes.map(({ key, before, after }) => ({ key, before: after, after: before }))
}
export function isCurrent(changes: ShelfChange[]) {
  return changes.every(({ key, before }) => JSON.stringify(readSaved(key, null)) === JSON.stringify(before))
}
