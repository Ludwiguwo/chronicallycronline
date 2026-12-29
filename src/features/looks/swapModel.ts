import {
  clamp,
  compareLooks,
  facePresets,
  facialFeatures,
  readLook,
  swapAppearance,
  template,
  visibleGear,
  type Face,
  type Look,
} from './lookModel'
import type { Card } from './albumModel'

export const transfers = ['Face regions', 'Outfit', 'Appearance', 'Dyes', 'Everything'] as const
export type Transfer = (typeof transfers)[number]
export const regionNames = {
  eyes: 'Eye shape',
  iris: 'Eye color',
  gaze: 'Gaze & eyelids',
  brows: 'Brows',
  nose: 'Nose',
  jaw: 'Jawline',
  mouth: 'Mouth',
  lips: 'Lip color',
  ears: 'Ear shape',
  earrings: 'Earrings',
  mark: 'Cheek detail',
  glasses: 'Eyewear',
  hair: 'Hair style',
  hairDye: 'Hair color',
  skin: 'Skin tone',
}
export type Region = keyof typeof regionNames
export const allRegions = Object.keys(regionNames) as Region[]
export const faceRegions = allRegions.filter((k) => !['hair', 'hairDye', 'skin'].includes(k))
export const shapedRegions: Region[] = ['eyes', 'gaze', 'brows', 'nose', 'jaw', 'mouth']

// The class collection shares one neutral sculpt. These local studies make
// the four editor faces available without changing any collection designs.
export const studies: Card[] = (
  [
    ['Stargazer', 'Sorceress', 88],
    ['Resolute', 'Musa', 119],
    ['Sylvan', 'Ranger', 84],
    ['Natural', 'Maehwa', 100],
  ] as const
).map(([name, tag, jaw]) => ({
  id: 'study-' + name,
  data: { ...template(tag), face: { ...facePresets[name] }, jaw, title: name },
}))

export function swapSource(value: unknown, id: string): Card | undefined {
  const look = readLook(value)
  if (look) return { id, data: { ...look, photos: [] } }
}

export function initialSwap(cards: Card[], incoming: unknown) {
  const picked = swapSource(incoming, 'picked')
  const saved = cards.find((c) => c.record)
  let base = saved ?? cards.find((c) => c.id === 'class-ranger') ?? cards[0]
  // Keep the latest personal look as the starting point when possible. A
  // saved copy of the incoming preset would otherwise open an empty swap.
  if (picked && (!saved || !previewSwap(base, picked, 'Face regions').changed.length)) {
    base = studies.find((c) => previewSwap(c, picked, 'Face regions').changed.length) ?? base
  }
  const source = picked ?? studies.find((c) => previewSwap(base, c, 'Face regions').changed.length) ?? studies[0]
  return { picked, base: base.id, donor: source.id }
}

// Copy only the selected dimensions. Integer sliders blend in native units.
// Named styles, material colors and wink side are discrete selections.
export function transferRegions(onto: Look, from: Look, regions: readonly Region[], strength: number): Look {
  const active = new Set(regions)
  const weight = Number.isFinite(strength) ? clamp(strength, 0, 100) / 100 : 0
  const mix = (a: number, b: number) => Math.round(a + (b - a) * weight)
  const face: Face = { ...facialFeatures(onto) }
  const donor = facialFeatures(from)
  const dyes = { ...onto.dyes }
  const next = { ...onto, dyes, face }
  if (active.has('eyes')) {
    face.eyeSize = mix(face.eyeSize, donor.eyeSize)
    face.spacing = mix(face.spacing, donor.spacing)
  }
  if (active.has('iris')) dyes.eyes = from.dyes.eyes
  if (active.has('gaze')) {
    face.lids = mix(face.lids, donor.lids)
    face.gaze = mix(face.gaze, donor.gaze)
    face.wink = donor.wink
  }
  if (active.has('brows')) face.brows = mix(face.brows, donor.brows)
  if (active.has('nose')) face.nose = mix(face.nose, donor.nose)
  if (active.has('jaw')) next.jaw = mix(onto.jaw, from.jaw)
  if (active.has('mouth')) {
    face.smile = mix(face.smile, donor.smile)
    face.mouth = mix(face.mouth, donor.mouth)
  }
  if (active.has('lips')) face.lips = donor.lips
  if (active.has('ears')) face.ears = donor.ears
  if (active.has('earrings')) face.earrings = donor.earrings
  if (active.has('mark')) face.mark = donor.mark
  if (active.has('glasses')) face.glasses = donor.glasses
  if (active.has('hair')) next.hair = from.hair
  if (active.has('hairDye')) dyes.hair = from.dyes.hair
  if (active.has('skin')) dyes.skin = from.dyes.skin
  return next
}

export function previewSwap(
  origin: Card,
  source: Card,
  transfer: Transfer,
  regions: readonly Region[] = faceRegions,
  strength = 100,
) {
  const onto = origin.data,
    from = source.data
  const partial = transfer === 'Face regions'
  const next = partial ? transferRegions(onto, from, regions, strength) : swapAppearance(onto, from, transfer)
  const changed = compareLooks(onto, next)
  let issue = ''
  if (origin.id === source.id) issue = 'Choose a different source. Both selectors point to the same preset.'
  else if (partial && !regions.length) issue = 'Select at least one region to transfer.'
  else if (!changed.length)
    issue = partial
      ? 'No change in these regions. Try another face study, a different region or a stronger blend.'
      : 'These settings already match. Choose another preset or transfer.'
  const result: Look = {
    ...next,
    title: issue ? onto.title : (onto.title.trim() + ' · ' + from.title.trim()).slice(0, 72).trim(),
    photos: [],
  }
  const head = visibleGear(result).head
  const face = facialFeatures(result)
  const covered = transfer !== 'Outfit' && (head === 'Great helm' || head === 'Hood')
  const closed =
    face.lids === 0 && (partial ? regions.some((key) => key === 'iris' || key === 'gaze') : transfer !== 'Outfit')
  return { result, issue, closed, covered, changed }
}

export function swapNotices(preview: ReturnType<typeof previewSwap>, reveal: boolean) {
  const { issue, result, covered, closed } = preview
  if (issue) return [issue]
  const notices: string[] = []
  if (covered) {
    if (reveal) notices.push('Headpieces are hidden in the preview and PNG only. Saved looks keep their equipment.')
    else if (visibleGear(result).head === 'Great helm')
      notices.push('The great helm covers the face and hair. Hide it in the preview to inspect your changes.')
    else notices.push('The hood tucks away long hair and can conceal ears or accessories.')
  }
  if (closed) notices.push('Closed eyes hide eye color and gaze. Adjust eye openness in the dressing room.')
  return notices
}
