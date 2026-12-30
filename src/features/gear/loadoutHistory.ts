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
} from './loadoutPresets'

export type ShelfChange = { key: string; before: unknown; after: unknown }

export function shelfEdit(library: Library, b: Build, kind: LoadoutKind, value: LoadoutShelf, patch?: Partial<Build>) {
  const key = loadoutKey(kind)
  const before = readSaved<unknown>(key, null)
  const result = applyShelf(library, kind, readShelf(before, kind, b), value, patch)
  return { next: result.library, change: { key, before, after: saveShelf(result.shelf, kind) } }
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
