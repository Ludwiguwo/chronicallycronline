import type { GrindClock } from '../features/grind/clock'
import { newSession, type Activity, type Region } from '../features/grind/session'
import { keepLife } from './activities'
import { carryCharacter } from './combat'
import { resetObjectives } from './goals'
import { emptyDraft, sessionFor, type Draft } from './loot'
import { stopSupplies } from './supplies'

export function hasProgress(draft: Draft) {
  return !!(
    draft.loot.length ||
    draft.supplies?.length ||
    draft.observations?.length ||
    draft.trash ||
    draft.silver ||
    draft.costs ||
    draft.notes ||
    draft.combat?.kills ||
    draft.combat?.agris ||
    draft.combat?.exp ||
    draft.life?.energy ||
    draft.life?.agris
  )
}

export function clearedDraft(draft: Draft, price = draft.price): Draft {
  const { character, className, spot, tax } = draft
  return {
    ...emptyDraft,
    character,
    className,
    spot,
    tax,
    price,
    ...resetObjectives(draft),
    life: keepLife(draft.life),
    combat: carryCharacter(draft.combat),
  }
}
export function detachedDraft(draft: Draft, seconds: number): Draft {
  const { runId: _, ...rest } = draft
  return { ...rest, seconds: 0, supplies: stopSupplies(draft.supplies ?? [], seconds) }
}

// Separate a draft opened for this run from one left over from an older
// stopwatch. The latter is offered only by explicit opt-in for the same spot.
export function timerLink(clock: GrindClock, region: Region, mode: Activity, draft: Draft) {
  const ctx = clock.context
  if (!ctx || ctx.mode !== mode || (ctx.region && ctx.region !== region)) return 'none'
  const linked = clock.runId !== 'new' && draft.runId === clock.runId
  if (!linked && !hasProgress(draft) && !draft.seconds) return 'none'
  if (ctx.spot && draft.spot && ctx.spot !== draft.spot) return 'mismatch'
  return linked ? 'current' : 'available'
}

export function timedSession(clock: GrindClock, region: Region, mode: Activity, draft: Draft) {
  const link = timerLink(clock, region, mode, draft)
  if (clock.startedAt !== null || !clock.context || (link !== 'current' && link !== 'available')) return
  return sessionFor(
    newSession(region, mode, clock.context.date),
    { ...draft, spot: clock.context.spot || draft.spot },
    Math.floor(clock.elapsed / 1000),
  )
}

// A settings or alarm edit may be kept. A resumed, reset or moved run makes
// the original review stale, even if it is paused again before the save.
export function sameRun(previous: GrindClock, current: GrindClock) {
  const a = previous.context,
    b = current.context
  return (
    previous.runId === current.runId &&
    previous.elapsed === current.elapsed &&
    previous.startedAt === current.startedAt &&
    a?.region === b?.region &&
    a?.mode === b?.mode &&
    a?.date === b?.date &&
    a?.spot === b?.spot &&
    a?.trackerSpot === b?.trackerSpot
  )
}
export function sameDraft(previous: unknown, current: unknown) {
  return previous === current || JSON.stringify(previous) === JSON.stringify(current)
}
