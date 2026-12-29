import { spotIndex } from './catalog'
import { findCustom, type CustomSpot } from './community'
import { newSession, type Session } from './session'
import type { EditorRequest } from './state'
import { presetDefaults, type LifePreset, type priceTools } from './dropModel'

type Lookup = ReturnType<typeof priceTools>['lookup']

export function vendorRule(draft: Pick<Session, 'mode' | 'region' | 'spot'>, spots: CustomSpot[], lookup?: Lookup) {
  if (!lookup) return undefined
  const vendor =
    (draft.mode === 'pve' ? spotIndex.get(draft.spot)?.trash?.name : undefined) ??
    findCustom(
      spots.filter((s) => s.region === draft.region),
      draft.mode,
      draft.spot,
    )?.vendor
  return vendor ? lookup(0, vendor) : undefined
}

export function lifeDefaults(template: LifePreset, region: Session['region'], spots: CustomSpot[], lookup?: Lookup) {
  const fields = presetDefaults(template, region)
  if (!fields) return null
  const rule = vendorRule({ mode: 'life', region, spot: fields.spot }, spots, lookup)
  return { ...fields, price: rule?.price ?? fields.price }
}

/** Suggestions are deliberately limited to location, skill and unit price.
 * A player's recorded price takes precedence over any reference or imported template. */
export function spotDefaults(draft: Session, spot: string, history: Session[], spots: CustomSpot[], lookup?: Lookup) {
  const definition = findCustom(
    spots.filter((s) => s.region === draft.region),
    draft.mode,
    spot,
  )
  const skill = definition?.skill ?? draft.skill
  const lastPrice = history.find(
    (s) =>
      s.region === draft.region &&
      s.mode === draft.mode &&
      s.spot === spot &&
      (draft.mode !== 'life' || s.skill === skill) &&
      s.price > 0,
  )?.price
  const official = draft.mode === 'pve' ? spotIndex.get(spot)?.trash?.price : undefined
  const rule = vendorRule({ ...draft, spot }, spots, lookup)
  return { spot, skill, price: rule?.price ?? lastPrice ?? official ?? definition?.price ?? 0 }
}

export function createDraft(
  request: EditorRequest,
  region: Session['region'],
  history: Session[],
  spots: CustomSpot[],
  lookup?: Lookup,
) {
  if (request.fromCompanion?.region === region) return request.fromCompanion
  if (request.session) {
    if (request.duplicate) return { ...request.session, id: crypto.randomUUID(), date: Date.now() }
    return request.session
  }
  const preset = request.lifePreset && lifeDefaults(request.lifePreset, region, spots, lookup)
  const draft = newSession(region, preset ? 'life' : request.mode, request.date)
  const recent = history[0]
  const prior = history.find((s) => s.mode === draft.mode)
  if (recent) draft.tax = recent.tax
  if (prior) {
    for (const key of [
      'character',
      'className',
      'spec',
      'ap',
      'dp',
      'level',
      'mastery',
      'skill',
      'expBonus',
      'scroll',
      'dropRate',
    ] as const) {
      Object.assign(draft, { [key]: prior[key] })
    }
  }
  if (preset) Object.assign(draft, preset)
  if (request.seconds) draft.seconds = request.seconds
  if (request.spot) Object.assign(draft, spotDefaults(draft, request.spot, history, spots, lookup))
  return draft
}
