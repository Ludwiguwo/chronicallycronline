import { templates, templateBuild, type Build, type Library, type Template } from './build'
import { withoutPersonalData } from './presets'
import { readLibrary } from './validation'
import { editBuild } from './characterBuilds'

// A saved build always keeps its real ID, even when both columns select it.
// The @ prefix is reserved for examples and read-only imported originals.
export const sharedSource = '@shared'

export function newComparison() {
  return {
    chosen: undefined as string | undefined,
    detached: undefined as Library | undefined,
    imported: undefined as Build | undefined,
    drafts: new Map<string, Build>(),
  }
}
type Session = ReturnType<typeof newComparison>
type Action =
  | { type: 'select'; id: string; library?: Library }
  | { type: 'unlink'; id: string; library: Library }
  | { type: 'link' }
  | { type: 'edit'; id: string; build: Build }
  | { type: 'reset'; id: string }
  | { type: 'share'; build: Build; library: Library }

export function changeComparison(state: Session, action: Action): Session {
  // Library changes are immutable. Hold the original list while unlinked
  // so even changes on the left cannot alter a comparison in progress.
  if (action.type === 'link') return { ...newComparison(), chosen: state.detached?.active }
  if (action.type === 'unlink')
    return { ...state, chosen: action.id, detached: { ...action.library, active: action.id } }
  if (action.type === 'select')
    return {
      ...state,
      chosen: action.id,
      detached: state.detached ?? (action.id.startsWith('@') ? action.library : undefined),
    }
  const drafts = new Map(state.drafts)
  if (action.type === 'share') {
    drafts.delete(sharedSource)
    return {
      ...state,
      chosen: sharedSource,
      detached: state.detached ?? action.library,
      imported: withoutPersonalData(action.build),
      drafts,
    }
  }
  const snapshot = state.detached
  const original = snapshot?.builds.find(b=>b.id===action.id)
  if (snapshot && original && snapshot.characterGroups?.some(group=>group.includes(action.id))) {
    // The detached column represents the complete character, including
    // progress shared with its other builds. Never write into the saved side.
    const builds = snapshot.builds.map(b=>drafts.get(b.id)??b)
    const next = editBuild({...snapshot,builds},action.type==='reset'?original:action.build)
    for (const [index, build] of next.builds.entries()) {
      if (build===builds[index]) continue
      if (build===snapshot.builds[index]) drafts.delete(build.id)
      else drafts.set(build.id,build)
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
  const index = builds.findIndex((o) => o.id === b.id)
  const fallback = builds[index > 0 ? index - 1 : 1] ?? builds[0]
  const id = chosen && choices.some((o) => o.value === chosen) ? chosen : fallback.id
  const second =
    drafts.get(id) ??
    (id === sharedSource
      ? imported!
      : (builds.find((o) => o.id === id) ?? templateBuild(id.slice(1) as Template, 'comparison')))
  const linked = !detached && !id.startsWith('@')
  const toggle: Action = linked ? { type: 'unlink', id, library } : { type: 'link' }
  return {
    second, id, choices, edited: drafts.has(id), linked, toggle,
    library: { ...(detached ?? library), active: id, builds },
  }
}
