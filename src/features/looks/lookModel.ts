import { z } from 'zod'
import { classNames } from '@/lib/classes'
import { idPattern, sizeOf, timestamp } from './common'
import { hexColor } from './tierModel'

export const equipment = {
  head: ['Circlet', 'Great helm', 'Antlers', 'Hood', 'Diadem', 'None'],
  shoulders: ['Plate', 'Leaves', 'Mantle', 'Spikes', 'None'],
  chest: ['Cuirass', 'Scale', 'Tunic', 'Wrap'],
  waist: ['Tassets', 'Split coat', 'Long robe', 'Short coat'],
  boots: ['Greaves', 'Leather', 'Wrapped'],
  cape: ['Royal', 'Travel', 'Divided', 'None'],
  weapon: ['Sword', 'Spear', 'Staff', 'Bow', 'Hammer', 'None'],
} as const
export const removable = ['head', 'shoulders', 'cape', 'weapon'] as const
export type Removable = (typeof removable)[number]
export const gearNames: Record<keyof typeof equipment, string> = {
  head: 'Headpiece',
  shoulders: 'Shoulders',
  chest: 'Chest',
  waist: 'Lower armor',
  boots: 'Boots',
  cape: 'Cape',
  weapon: 'Weapon',
}
export const dyeNames = {
  main: 'Primary',
  accent: 'Cloth',
  metal: 'Trim',
  leather: 'Leather',
  gem: 'Gems',
  hair: 'Hair',
  skin: 'Skin',
  eyes: 'Eyes',
}
export const hairStyles = ['Crop', 'Flowing', 'Braids', 'Topknot', 'Ponytail', 'Twin buns'] as const
export const earTypes = ['Round', 'Pointed'] as const
export const earrings = ['Drops', 'Studs', 'Rings', 'None'] as const
export const spectacles = ['None', 'Round', 'Half-rim', 'Monocle'] as const
export const markings = ['None', 'Freckles', 'Moonstones', 'Twin stripes'] as const
export const winks = ['None', 'Left eye', 'Right eye'] as const
export const faceRanges = {
  eyeSize: { label: 'Eye size', min: 75, max: 125, initial: 100, suffix: '%' },
  spacing: { label: 'Eye spacing', min: 85, max: 115, initial: 100, suffix: '%' },
  brows: { label: 'Brow angle', min: -20, max: 20, initial: 0, suffix: '°' },
  nose: { label: 'Nose width', min: 75, max: 130, initial: 100, suffix: '%' },
  smile: { label: 'Expression', min: -100, max: 100, initial: 0, suffix: '%' },
  lids: { label: 'Eye openness', min: 0, max: 145, initial: 100, suffix: '%' },
  gaze: { label: 'Side glance', min: -100, max: 100, initial: 0, suffix: '%' },
  mouth: { label: 'Mouth opening', min: 0, max: 100, initial: 0, suffix: '%' },
} as const
export const faceKeys = Object.keys(faceRanges) as (keyof typeof faceRanges)[]
const faceNumber = ({ min, max }: { min: number; max: number }) => z.number().int().min(min).max(max)
const faceSchema = z.object({
  eyeSize: faceNumber(faceRanges.eyeSize),
  spacing: faceNumber(faceRanges.spacing),
  brows: faceNumber(faceRanges.brows),
  nose: faceNumber(faceRanges.nose),
  smile: faceNumber(faceRanges.smile),
  lids: faceNumber(faceRanges.lids).optional(),
  gaze: faceNumber(faceRanges.gaze).optional(),
  mouth: faceNumber(faceRanges.mouth).optional(),
  wink: z.enum(winks).optional(),
  ears: z.enum(earTypes),
  earrings: z.enum(earrings),
  glasses: z.enum(spectacles),
  mark: z.enum(markings),
  lips: hexColor,
})
export type Face = Required<z.infer<typeof faceSchema>>
const neutral = { brows: 0, smile: 0, lids: 100, gaze: 0, mouth: 0, wink: 'None' } as const
export const expressions = {
  Neutral: neutral,
  Smile: { ...neutral, smile: 87, brows: -5, lids: 84, mouth: 31 },
  Focus: { ...neutral, smile: -46, brows: 17, lids: 67, gaze: -34 },
  Surprise: { ...neutral, lids: 145, brows: -13, smile: -15, mouth: 92 },
  Wink: { ...neutral, wink: 'Left eye', smile: 77, gaze: 36, brows: -7 },
  Serene: { ...neutral, lids: 0, smile: 39, brows: -3 },
} as const satisfies Record<string, Pick<Face, keyof typeof neutral>>
export const expressionNames = Object.keys(expressions) as (keyof typeof expressions)[]
export function expressionName(face: Face) {
  return expressionNames.find((name) =>
    (Object.keys(neutral) as (keyof typeof neutral)[]).every((k) => face[k] === expressions[name][k]),
  )
}
export const basicFace: Face = {
  ...neutral,
  eyeSize: 100,
  spacing: 100,
  nose: 100,
  ears: 'Round',
  earrings: 'Drops',
  glasses: 'None',
  mark: 'None',
  lips: '#884e4f',
}
export const facePresets = {
  Natural: basicFace,
  Resolute: {
    ...basicFace,
    brows: 15,
    smile: -25,
    eyeSize: 89,
    nose: 116,
    mark: 'Twin stripes',
    earrings: 'Studs',
  },
  Sylvan: {
    ...basicFace,
    eyeSize: 114,
    spacing: 105,
    nose: 89,
    smile: 36,
    ears: 'Pointed',
    mark: 'Moonstones',
    earrings: 'Rings',
  },
  Stargazer: {
    ...basicFace,
    eyeSize: 105,
    smile: 54,
    brows: -7,
    glasses: 'Round',
    mark: 'Freckles',
    lips: '#ac5c62',
    earrings: 'Studs',
  },
} as const satisfies Record<string, Face>
// Resolve defaults at render time so old files and backups round-trip unchanged.
export const facialFeatures = (look: Look): Face => (look.face ? { ...basicFace, ...look.face } : basicFace)
export const poses = ['Rest', 'Guard', 'Stride', 'Wave', 'Oath'] as const
const facing = { Rest: 0.08, Guard: -0.3, Stride: 0.24, Wave: 0.135, Oath: -0.12 }
const radians = Math.PI / 180
export const headAngles = (look: Look) => ({
  yaw: facing[look.pose] + (look.headTurn ?? 0) * radians,
  roll: (look.pose === 'Wave' ? -0.08 : 0) + (look.headTilt ?? 0) * radians,
  pitch: look.pose === 'Oath' ? 0.105 : 0,
})
export const headRanges = {
  headTurn: { label: 'Head turn', min: -35, max: 35 },
  headTilt: { label: 'Head tilt', min: -12, max: 12 },
} as const
export const headKeys = Object.keys(headRanges) as (keyof typeof headRanges)[]
export const scenery = {
  'Moonlit hall': ['#454f62', '#151b29', '#cddcff'],
  'Golden hour': ['#926446', '#2c1c24', '#ffd497'],
  'Pine mist': ['#526e6b', '#142426', '#beffe7'],
  Amethyst: ['#685575', '#231e32', '#efc4ff'],
  Daylight: ['#b2b6bf', '#5d6a80', '#fff6ef'],
}
export const views = ['Full', 'Upper', 'Face'] as const
export type View = (typeof views)[number]
export const sceneNames = Object.keys(scenery) as (keyof typeof scenery)[]
export const colorKeys = Object.keys(dyeNames) as (keyof typeof dyeNames)[]
export const gearKeys = Object.keys(equipment) as (keyof typeof equipment)[]
const equipmentSchema = z.object({
  head: z.enum(equipment.head),
  shoulders: z.enum(equipment.shoulders),
  chest: z.enum(equipment.chest),
  waist: z.enum(equipment.waist),
  boots: z.enum(equipment.boots),
  cape: z.enum(equipment.cape),
  weapon: z.enum(equipment.weapon),
})
const dyeSchema = z.object({
  main: hexColor,
  accent: hexColor,
  metal: hexColor,
  leather: hexColor,
  gem: hexColor,
  hair: hexColor,
  skin: hexColor,
  eyes: hexColor,
})
const className = z.string().refine((n) => classNames.includes(n))
// Verify an actual static WebP header before passing an imported data URI to
// the image decoder. Only the single-frame encodings produced by Canvas are accepted.
function safeWebP(url: string) {
  try {
    const b = atob(url.slice(url.indexOf(',') + 1))
    const byte = (i: number) => b.charCodeAt(i)
    const word = (i: number) => byte(i) + byte(i + 1) * 256
    if (
      b.length < 30 ||
      b.slice(0, 4) !== 'RIFF' ||
      b.slice(8, 12) !== 'WEBP' ||
      word(4) + word(6) * 65536 + 8 !== b.length
    )
      return false
    const type = b.slice(12, 16)
    let w: number, h: number
    if (type === 'VP8 ' && byte(23) === 157 && byte(24) === 1 && byte(25) === 42) {
      w = word(26) & 16383
      h = word(28) & 16383
    } else if (type === 'VP8L' && byte(20) === 47) {
      w = (word(21) & 16383) + 1
      h = (word(22) >> 6) + (byte(24) & 15) * 1024 + 1
    } else if (type === 'VP8X' && !(byte(20) & 2)) {
      w = word(24) + byte(26) * 65536 + 1
      h = word(27) + byte(29) * 65536 + 1
    } else return false
    return w > 0 && h > 0 && w <= 1024 && h <= 1024
  } catch {
    return false
  }
}
export const photoSchema = z
  .string()
  .min(60)
  .max(95000)
  .regex(/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/)
  .refine(safeWebP)
export const photosSchema = z
  .array(photoSchema)
  .max(3)
  .refine((a) => a.reduce((s, p) => s + p.length, 0) <= 94000)
export const lookSchema = z.object({
  format: z.literal('cronline-look-1'),
  title: z
    .string()
    .min(1)
    .max(72)
    .refine((s) => !!s.trim()),
  description: z.string().max(540),
  character: className,
  gear: equipmentSchema,
  hidden: z
    .array(z.enum(removable))
    .max(removable.length)
    .refine((keys) => new Set(keys).size === keys.length)
    .optional(),
  dyes: dyeSchema,
  height: z.number().int().min(85).max(115),
  breadth: z.number().int().min(80).max(125),
  jaw: z.number().int().min(80).max(120),
  hair: z.enum(hairStyles),
  face: faceSchema.optional(),
  pose: z.enum(poses),
  headTurn: faceNumber(headRanges.headTurn).optional(),
  headTilt: faceNumber(headRanges.headTilt).optional(),
  scene: z.enum(sceneNames),
  photos: photosSchema,
})
export type Look = z.infer<typeof lookSchema>
export function attachPhoto(look: Look, photo: string): Look | null {
  const updated = photosSchema.safeParse([...look.photos, photo])
  return updated.success ? { ...look, photos: updated.data } : null
}
export type Gear = Look['gear']
export function visibleGear(look: Look): Gear {
  const gear = { ...look.gear }
  for (const key of look.hidden ?? []) gear[key] = 'None'
  return gear
}
export function setVisible(look: Look, key: Removable, visible: boolean): Look {
  const hidden = new Set(look.hidden)
  if (visible) hidden.delete(key)
  else if (look.gear[key] !== 'None') hidden.add(key)
  return { ...look, hidden: Array.from(hidden) }
}
export function gearLabel(look: Look, key: keyof Gear) {
  return look.gear[key] + (look.gear[key] !== 'None' && look.hidden?.some((item) => item === key) ? ' (hidden)' : '')
}
export type Dyes = Look['dyes']
export const lookRecord = z.object({
  id: z.string().regex(idPattern),
  updated: z.number().refine(timestamp),
  look: lookSchema,
})
export type LookRecord = z.infer<typeof lookRecord>
export type Palette = Pick<Dyes, 'main' | 'accent' | 'metal' | 'leather' | 'gem'>
function palette(main: string, accent: string, metal: string, leather: string, gem: string): Palette {
  return { main, accent, metal, leather, gem }
}
export const palettes = {
  Sunforge: palette('#354763', '#9e343c', '#e9b86e', '#4c3227', '#87ecf1'),
  Jade: palette('#1b5950', '#5f987a', '#debe74', '#392925', '#abfddb'),
  Orchid: palette('#4a3965', '#b55b89', '#f0c699', '#352935', '#ffb9f1'),
  Frost: palette('#bad2dc', '#4268a4', '#f2d592', '#344255', '#86dafa'),
  Ember: palette('#672f31', '#b74e2d', '#eebe86', '#3a2421', '#ffb06a'),
  Obsidian: palette('#282837', '#4b3b58', '#b3bdcc', '#28222c', '#e380af'),
  Highland: palette('#62513e', '#40696a', '#e4bc83', '#3c2923', '#b2e8dd'),
  Azure: palette('#233a63', '#2b7493', '#c1c8ce', '#352937', '#81ece1'),
  Pearl: palette('#e5dfcd', '#af8389', '#ca9b64', '#694438', '#8fe4dc'),
  Dusk: palette('#36354f', '#784067', '#c3acdb', '#282836', '#be9afa'),
}
export const paletteNames = Object.keys(palettes) as (keyof typeof palettes)[]
export const sets = {
  'Crown guard': {
    head: 'Great helm',
    shoulders: 'Plate',
    chest: 'Cuirass',
    waist: 'Tassets',
    boots: 'Greaves',
    cape: 'Royal',
    weapon: 'Sword',
  },
  'Briar ranger': {
    head: 'Antlers',
    shoulders: 'Leaves',
    chest: 'Scale',
    waist: 'Short coat',
    boots: 'Leather',
    cape: 'Travel',
    weapon: 'Bow',
  },
  'Star weaver': {
    head: 'Diadem',
    shoulders: 'Mantle',
    chest: 'Wrap',
    waist: 'Long robe',
    boots: 'Wrapped',
    cape: 'Divided',
    weapon: 'Staff',
  },
  'Dune scout': {
    head: 'Hood',
    shoulders: 'None',
    chest: 'Tunic',
    waist: 'Split coat',
    boots: 'Wrapped',
    cape: 'Travel',
    weapon: 'Sword',
  },
  'Frost warden': {
    head: 'Great helm',
    shoulders: 'Spikes',
    chest: 'Scale',
    waist: 'Tassets',
    boots: 'Greaves',
    cape: 'Divided',
    weapon: 'Hammer',
  },
  'Lotus lancer': {
    head: 'Circlet',
    shoulders: 'Plate',
    chest: 'Wrap',
    waist: 'Split coat',
    boots: 'Leather',
    cape: 'Royal',
    weapon: 'Spear',
  },
} as const satisfies Record<string, Gear>
export const setNames = Object.keys(sets) as (keyof typeof sets)[]
export function matchingSet(gear: Gear) {
  return setNames.find((name) => gearKeys.every((key) => gear[key] === sets[name][key]))
}

// These are original mannequin designs. Class names serve as collection tags.
type Inspiration = [keyof typeof sets, keyof typeof palettes, Look['hair'], string, number?]
const inspirations: Record<string, Inspiration> = {
  Warrior: ['Crown guard', 'Sunforge', 'Crop', 'Red standard', 113],
  Ranger: ['Briar ranger', 'Jade', 'Braids', 'Greenwood'],
  Sorceress: ['Star weaver', 'Dusk', 'Flowing', 'Twilight veil'],
  Berserker: ['Frost warden', 'Highland', 'Topknot', 'Peak breaker', 124],
  Tamer: ['Dune scout', 'Orchid', 'Topknot', 'Rosewood'],
  Musa: ['Lotus lancer', 'Ember', 'Topknot', 'Saffron wind', 108],
  Maehwa: ['Lotus lancer', 'Pearl', 'Braids', 'First bloom'],
  Valkyrie: ['Crown guard', 'Frost', 'Flowing', 'Pale dawn'],
  Kunoichi: ['Dune scout', 'Obsidian', 'Topknot', 'Smoke veil'],
  Ninja: ['Dune scout', 'Sunforge', 'Crop', 'Scarlet smoke', 106],
  Wizard: ['Star weaver', 'Azure', 'Flowing', 'Azure sky', 105],
  Witch: ['Star weaver', 'Frost', 'Braids', 'North star'],
  'Dark Knight': ['Crown guard', 'Dusk', 'Flowing', 'Night watch'],
  Striker: ['Frost warden', 'Ember', 'Crop', 'Iron fist', 116],
  Mystic: ['Lotus lancer', 'Azure', 'Braids', 'Ocean mist'],
  Lahn: ['Lotus lancer', 'Orchid', 'Flowing', 'Silk orchid'],
  Archer: ['Briar ranger', 'Frost', 'Flowing', 'Snow pine', 104],
  Shai: ['Briar ranger', 'Highland', 'Braids', 'Hazel grove'],
  Guardian: ['Frost warden', 'Frost', 'Braids', 'Winter oath', 112],
  Hashashin: ['Dune scout', 'Highland', 'Crop', 'Sunlit dune', 111],
  Nova: ['Crown guard', 'Pearl', 'Topknot', 'Ivory oath'],
  Sage: ['Star weaver', 'Sunforge', 'Crop', 'Solar tide', 108],
  Corsair: ['Dune scout', 'Azure', 'Braids', 'Blue horizon'],
  Drakania: ['Frost warden', 'Obsidian', 'Flowing', 'Storm keep', 111],
  Woosa: ['Star weaver', 'Pearl', 'Topknot', 'Cloud spire'],
  Maegu: ['Lotus lancer', 'Sunforge', 'Flowing', 'Copper willow'],
  Scholar: ['Frost warden', 'Sunforge', 'Braids', 'Brass echo'],
  Dosa: ['Star weaver', 'Jade', 'Topknot', 'Silent summit', 108],
  Deadeye: ['Dune scout', 'Ember', 'Flowing', 'Rust canyon'],
  Wukong: ['Lotus lancer', 'Highland', 'Topknot', 'Amber sun', 110],
  Seraph: ['Crown guard', 'Orchid', 'Braids', 'Rose sentinel'],
  Agent: ['Crown guard', 'Obsidian', 'Crop', 'Black herald', 112],
}
const skinTones = ['#c6906d', '#e0ab89', '#bc7857', '#8d583f', '#f3c9ac', '#633f35', '#c78e6a']
const hairTones = ['#3c2a22', '#dbc592', '#302638', '#241f1f', '#b25d35', '#685748', '#dfd8cc', '#302324']
export const skinChoices = skinTones
export const hairChoices = hairTones
export function template(character: string): Look {
  const tag = classNames.includes(character) ? character : classNames[0]
  const [set, scheme, hair, title, breadth = 100] = inspirations[tag] ?? inspirations.Warrior
  const i = classNames.indexOf(tag)
  return {
    format: 'cronline-look-1',
    title,
    character: tag,
    description: '',
    gear: { ...sets[set] },
    dyes: {
      ...palettes[scheme],
      hair: hairTones[i % hairTones.length],
      skin: skinTones[i % skinTones.length],
      eyes: palettes[scheme].gem,
    },
    height: 100,
    breadth,
    jaw: 100,
    hair,
    pose: 'Rest',
    scene:
      scheme === 'Jade' || scheme === 'Highland'
        ? 'Pine mist'
        : scheme === 'Sunforge' || scheme === 'Ember'
          ? 'Golden hour'
          : scheme === 'Dusk' || scheme === 'Orchid'
            ? 'Amethyst'
            : 'Moonlit hall',
    photos: [],
  }
}
export const defaultLook = () => template('Ranger')
export const geometryKey = (look: Look) =>
  JSON.stringify([
    visibleGear(look),
    look.dyes,
    look.hair,
    look.pose,
    look.headTurn ?? 0,
    look.headTilt ?? 0,
    look.breadth,
    look.height,
    look.jaw,
    facialFeatures(look),
  ])
export function swapAppearance(onto: Look, from: Look, part: 'Outfit' | 'Appearance' | 'Dyes' | 'Everything'): Look {
  const appearance = part === 'Appearance' || part === 'Everything'
  const outfit = part === 'Outfit' || part === 'Everything'
  return {
    ...onto,
    ...(outfit ? { gear: { ...from.gear }, hidden: [...(from.hidden ?? [])] } : {}),
    ...(appearance
      ? {
          height: from.height,
          breadth: from.breadth,
          jaw: from.jaw,
          hair: from.hair,
          face: { ...facialFeatures(from) },
        }
      : {}),
    dyes: {
      ...onto.dyes,
      ...(appearance ? { skin: from.dyes.skin, hair: from.dyes.hair, eyes: from.dyes.eyes } : {}),
      ...(part === 'Dyes' || part === 'Everything' ? from.dyes : {}),
    },
  }
}
export function readLook(value: unknown) {
  const decoded = lookSchema.safeParse(value)
  if (!decoded.success || sizeOf(decoded.data) > 100 * 1024) return null
  return decoded.data
}
export const cameraDefaults = { angle: -20, zoom: 100, tilt: 4, view: 'Full' as View }
export type CameraSettings = typeof cameraDefaults
export function portraitCamera(look: Look): CameraSettings {
  return { view: 'Face', angle: Math.round(headAngles(look).yaw / radians), tilt: 1, zoom: 145 }
}
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const wrapAngle = (value: number) => ((((value + 180) % 360) + 360) % 360) - 180
export const moveCamera = (camera: CameraSettings, dx: number, dy: number): CameraSettings => ({
  ...camera,
  angle: wrapAngle(camera.angle + dx * 0.6),
  tilt: clamp(camera.tilt + dy * 0.2, -20, 26),
})
export function frameCamera(look: Look, settings: CameraSettings, aspect: number, comparison?: Look) {
  // Both panels use the same scale. In full view the feet share a baseline.
  const ratio = Math.max(look.height, comparison?.height ?? 0) / 100
  const breadth = Math.max(look.breadth, comparison?.breadth ?? 0) / 100
  const portrait = settings.view === 'Face'
  const upper = settings.view === 'Upper'
  const center = portrait || upper ? (portrait ? 1.755 : 1.46) * (look.height / 100) : 1.04 * ratio
  const ideal = (portrait ? 0.62 : upper ? 1.33 : 2.4) * ratio
  const wave = look.pose === 'Wave' || comparison?.pose === 'Wave'
  const minWidth = portrait ? 0.49 : upper && !wave ? 1.04 : 1.42
  const height = (Math.max(ideal, (minWidth * breadth) / aspect) * 100) / settings.zoom
  return { center, height, width: height * aspect }
}

export function compareLooks(current: Look, reference: Look) {
  const changes: { label: string; current: string; reference: string; dye?: boolean }[] = []
  function compare(label: string, left: string, right: string, dye = false) {
    if (dye ? left.toLowerCase() === right.toLowerCase() : left === right) return
    changes.push({ label, current: left, reference: right, dye })
  }
  compare('Class', current.character, reference.character)
  for (const key of gearKeys) compare(gearNames[key], gearLabel(current, key), gearLabel(reference, key))
  for (const key of colorKeys) compare(dyeNames[key] + ' dye', current.dyes[key], reference.dyes[key], true)
  compare('Hair style', current.hair, reference.hair)
  compare('Height', current.height + '%', reference.height + '%')
  compare('Build', current.breadth + '%', reference.breadth + '%')
  compare('Jaw width', current.jaw + '%', reference.jaw + '%')
  const left = facialFeatures(current),
    right = facialFeatures(reference)
  for (const key of faceKeys) {
    const { label, suffix } = faceRanges[key]
    compare(label, left[key] + suffix, right[key] + suffix)
  }
  compare('Ears', left.ears, right.ears)
  compare('Wink', left.wink, right.wink)
  compare('Earrings', left.earrings, right.earrings)
  compare('Eyewear', left.glasses, right.glasses)
  compare('Face detail', left.mark, right.mark)
  compare('Lip color', left.lips, right.lips, true)
  compare('Pose', current.pose, reference.pose)
  for (const key of headKeys) compare(headRanges[key].label, (current[key] ?? 0) + '°', (reference[key] ?? 0) + '°')
  compare('Lighting', current.scene, reference.scene)
  return changes
}
