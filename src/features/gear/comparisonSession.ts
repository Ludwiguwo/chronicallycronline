import { maxBuilds, templates, templateBuild, type Build, type Library, type Template } from './build'
import { withoutPersonalData } from './presets'
import { readLibrary } from './validation'
import { addBuild, editBuild, removeBuild, reorderBuilds } from './characterBuilds'
import {
  applyShelf,
  linkedLoadout,
  loadoutKinds,
  readShelf,
  type LoadoutKind,
  type LoadoutShelf,
  type LoadoutShelves,
} from './loadoutPresets'

// A saved build always keeps its real ID, even when both columns select it.
// The @ prefix is reserved for examples and read-only imported originals.
export const sharedSource = '@shared'

export function newComparison() {
  return {
    chosen: undefined as string | undefined,
    detached: undefined as Library | undefined,
    imported: undefined as Build | undefined,
    drafts: new Map<string, Build>(),
    shelves: {} as LoadoutShelves,
  }
}
type Session = ReturnType<typeof newComparison>
type Action =
  | { type: 'select'; id: string; library?: Library; shelves?: LoadoutShelves }
  | { type: 'unlink'; id: string; library: Library; shelves?: LoadoutShelves }
  | { type: 'link' }
  | { type: 'edit'; id: string; build: Build }
  | { type: 'reset'; id: string }
  | { type: 'clone'; id: string; copy: Build }
  | { type: 'remove'; id: string }
  | { type: 'reorder'; from: string; to: string }
  | { type: 'shelf'; kind: LoadoutKind; value: LoadoutShelf; patch?: Partial<Build> }
  | { type: 'share'; build: Build; library: Library; shelves?: LoadoutShelves }

// A public document can contain the ID of an existing local build. Virtual
// models get independent keys for preset links, drafts and editor state.
function virtualId(key: string, library: Library) {
  let id = 'preview-' + key.slice(1)
  while (library.builds.some((row) => row.id === id)) id += '-'
  return id
}

function changeLinks(shelves: LoadoutShelves, id: string, original?: Build) {
  const next = { ...shelves }
  for (const kind of loadoutKinds) {
    const shelf = shelves[kind]
    if (!shelf) continue
    const links = { ...shelf.links }
    const attached = original && linkedLoadout(shelf, original, kind)
    if (attached) links[id] = attached.id
    else delete links[id]
    next[kind] = { ...shelf, links }
  }
  return next
}

export function changeComparison(state: Session, action: Action): Session {
  // Library changes are immutable. Hold the original list while unlinked
  // so even changes on the left cannot alter a comparison in progress.
  if (action.type === 'link') return newComparison()
  if (action.type === 'unlink')
    return {
      ...state,
      chosen: action.id,
      detached: { ...action.library, active: action.id },
      shelves: action.shelves ?? {},
    }
  if (action.type === 'select')
    return {
      ...state,
      chosen: action.id,
      detached: state.detached ?? (action.id.startsWith('@') ? action.library : undefined),
      shelves: state.detached ? state.shelves : (action.shelves ?? state.shelves),
    }
  const drafts = new Map(state.drafts)
  if (action.type === 'share') {
    drafts.delete(sharedSource)
    const snapshot = state.detached ?? action.library
    const id = virtualId(sharedSource, snapshot)
    return {
      ...state,
      chosen: sharedSource,
      detached: snapshot,
      shelves: changeLinks(state.detached ? state.shelves : (action.shelves ?? {}), id),
      imported: { ...withoutPersonalData(action.build), id },
      drafts,
    }
  }
  const snapshot = state.detached
  if (action.type === 'shelf') {
    if (!snapshot) return state
    const { id, second, library } = comparisonSource(state, snapshot.builds[0], snapshot)
    // Include any previously edited examples so editing a linked preset
    // works across temporary builds as well as the visible column.
    const models = new Map([...drafts].filter(([key]) => key.startsWith('@')))
    if (id.startsWith('@')) models.set(id, second)
    const builds = [...library.builds, ...models.values()]
    const keys = [...library.builds.map((row) => row.id), ...models.keys()]
    const before = state.shelves[action.kind] ?? readShelf(null, action.kind, second)
    const result = applyShelf(
      { ...library, active: second.id, builds },
      action.kind,
      before,
      action.value,
      action.patch,
    )
    result.library.builds.forEach((build, i) => {
      if (build !== builds[i]) drafts.set(keys[i], build)
    })
    return { ...state, drafts, shelves: { ...state.shelves, [action.kind]: result.shelf } }
  }
  if (action.type === 'clone') {
    if (
      !snapshot ||
      snapshot.builds.length >= maxBuilds ||
      snapshot.builds.some((b) => b.id === action.copy.id) ||
      !snapshot.builds.some((b) => b.id === action.id)
    )
      return state
    // A copy begins with the edits currently visible on the right, and has
    // its own reset point. Keep the other drafts and the saved side intact.
    const original = drafts.get(action.id) ?? snapshot.builds.find((row) => row.id === action.id)
    const next = addBuild(snapshot, action.copy, original)
    return {
      ...state,
      chosen: action.copy.id,
      detached: next,
      shelves: changeLinks(state.shelves, action.copy.id, original),
    }
  }
  if (action.type === 'remove' || action.type === 'reorder') {
    if (!snapshot) return state
    const id = state.chosen
    const selected = id && snapshot.builds.some((b) => b.id === id) ? { ...snapshot, active: id } : snapshot
    const next =
      action.type === 'remove' ? removeBuild(selected, action.id) : reorderBuilds(selected, action.from, action.to)
    if (next === selected) return state
    if (action.type === 'remove') drafts.delete(action.id)
    for (const row of next.builds) {
      const edit = drafts.get(row.id)
      const original = snapshot.builds.find((b) => b.id === row.id)
      if (edit && edit.name === original?.name && edit.name !== row.name)
        drafts.set(row.id, { ...edit, name: row.name })
    }
    const chosen = action.type === 'remove' && action.id === id ? next.active : id
    const shelves = action.type === 'remove' ? changeLinks(state.shelves, action.id) : state.shelves
    return { ...state, detached: next, chosen, drafts, shelves }
  }
  const original = snapshot?.builds.find((b) => b.id === action.id)
  if (snapshot && original && snapshot.characterGroups?.some((group) => group.includes(action.id))) {
    // The detached column represents the complete character, including
    // progress shared with its other builds. Never write into the saved side.
    const builds = snapshot.builds.map((b) => drafts.get(b.id) ?? b)
    const next = editBuild({ ...snapshot, builds }, action.type === 'reset' ? original : action.build)
    for (const [index, build] of next.builds.entries()) {
      if (build === builds[index]) continue
      if (build === snapshot.builds[index]) drafts.delete(build.id)
      else drafts.set(build.id, build)
    }
  } else if (action.type === 'reset') drafts.delete(action.id)
  else if (snapshot) drafts.set(action.id, action.build)
  return { ...state, chosen: action.id, drafts }
}

// Keep the comparison ID stable even when an editor returns a complete
// build. The common schema validates the full result and clones nested data.
export function comparisonDraft(source: Build, patch: Partial<Build>) {
  return readLibrary({ active: source.id, builds: [{ ...source, ...patch, id: source.id }] })?.builds[0]
}

export function comparisonSource(session: Session, b: Build, library: Library) {
  const { chosen, detached, imported, drafts } = session
  const builds = (detached ?? library).builds.map((o) => drafts.get(o.id) ?? o)
  const choices = [
    ...builds.map((o) => ({ value: o.id, label: o.name })),
    ...(imported ? [{ value: sharedSource, label: 'Shared · ' + imported.name }] : []),
    ...Object.entries(templates).map(([id, name]) => ({
      value: '@' + id,
      label: id === 'empty' ? name : 'Example · ' + name,
    })),
  ]
  // On first entry and relink the guest comparison selects the second
  // build, including when the active column already shows that build.
  const fallback = builds[1] ?? builds[0]
  const id = chosen && choices.some((o) => o.value === chosen) ? chosen : fallback.id
  const second =
    drafts.get(id) ??
    (id === sharedSource
      ? imported!
      : (builds.find((o) => o.id === id) ?? templateBuild(id.slice(1) as Template, virtualId(id, detached ?? library))))
  const linked = !detached && !id.startsWith('@')
  const toggle: Action = linked ? { type: 'unlink', id, library } : { type: 'link' }
  return {
    second,
    id,
    choices,
    edited: drafts.has(id),
    linked,
    toggle,
    library: { ...(detached ?? library), active: id, builds },
  }
}
