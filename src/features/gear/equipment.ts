import { add, type Stat, type Stats } from './stats'
import { arenaByKey } from './solare'
import { weaponModels } from './weapons'
import catalogItems from './catalog/items.json'
import catalogProfiles from './catalog/profiles.json'
import setTables from './catalog/sets.json'
import { caphrasDetails } from './enhancing'
import { listingGroups } from './listingGroups'

export const slotNames = {
  main: 'Main weapon',
  awake: 'Awakening',
  sub: 'Sub-weapon',
  helmet: 'Helmet',
  chest: 'Armor',
  gloves: 'Gloves',
  shoes: 'Shoes',
  necklace: 'Necklace',
  belt: 'Belt',
  ring1: 'Ring I',
  ring2: 'Ring II',
  ear1: 'Earring I',
  ear2: 'Earring II',
  alchemy: 'Alchemy stone',
} as const
export type Slot = keyof typeof slotNames
export const slots = Object.keys(slotNames) as Slot[]
export const slotType = {
  main: 'main',
  awake: 'awake',
  sub: 'sub',
  helmet: 'helmet',
  chest: 'chest',
  gloves: 'gloves',
  shoes: 'shoes',
  necklace: 'necklace',
  belt: 'belt',
  ring1: 'ring',
  ring2: 'ring',
  ear1: 'ear',
  ear2: 'ear',
  alchemy: 'alchemy',
} as const
export type Category = (typeof slotType)[Slot] | 'book' | 'back' | 'outfit_armor'
export const categoryNames = {
  book: 'Book', back: 'Back', outfit_armor: 'Outfit armor',
  main: 'Main weapon',
  awake: 'Awakening weapon',
  sub: 'Sub-weapon',
  helmet: 'Helmet',
  chest: 'Armor',
  gloves: 'Gloves',
  shoes: 'Shoes',
  necklace: 'Necklace',
  belt: 'Belt',
  ring: 'Ring',
  ear: 'Earring',
  alchemy: 'Alchemy stone',
}
export const stages = ['Base', 'PRI', 'DUO', 'TRI', 'TET', 'PEN', 'HEX', 'SEP', 'OCT', 'NOV', 'DEC']
export const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
export const stageNames = ['Base', 'Desperate', 'Distorted', 'Silent', 'Wailing', 'Obliterating']
export type Family =
  | 'Sovereign'
  | 'Edana'
  | 'Kharazad'
  | 'Ekleta'
  | 'Apeiron'
  | 'Preonne'
  | 'Slumbering Origin'
  | 'Blackstar'
  | 'Boss'
  | 'Tuvala'
  | 'Deboreka'
  | 'Capotia'
  | 'Tungrad'
  | 'Gold'
  | 'Alchemy'
  | 'Shai'
  | 'Gear'
  | 'Godr-Ayed'
  | 'Arena of Solare'
  | 'Book'
  | 'Outfit'
export interface Gear {
  key: string
  type: Category
  family: Family
  name: string
  levels: Record<number, Stats>
  id?: number
  grade: number
  grades?: Record<string,number>
  icon: number
  models?: Record<string, WeaponModel>
  sets?: string[]
  sockets?: boolean
  variants?: boolean
  reformed?: boolean
  caphras?: boolean
  ranges?: Record<number, [number, number]>
  active?: Stats
  // True when stats come from a curated tooltip rather than publisher level tables.
  tooltip?: boolean
}
export interface Piece {
  key: string
  // Extra market items use the raw Central Market enhancement number.
  listing?: number
  level: number
  // Source enhancement ordinal if the current class cannot equip that grade.
  returnEnhancement?: number
  custom?: Stats
  name?: string
  reforges?: number[]
  reforgeSlots?: number[]
  solare?: [number, number]
  cup?: number
  caphras?: number
  price?: number
}
export type Equipment = Partial<Record<Slot, Piece>>
// Keys remain stable across regional markets and catalog refreshes. The model
// tuple indexes the exact art and stat table exposed for this class. Bound
// equipment has no market quotation even when its art has a numeric filename.
type WeaponModel = [name: string, artwork: number, market: number, profile: number, order: number]
type Profile = Pick<Gear, 'levels' | 'ranges' | 'active'>
type CatalogItem = Omit<Gear, 'levels'> & { profile: number }
const profiles = catalogProfiles as unknown as Profile[]
const gear: Gear[] = (catalogItems as unknown as CatalogItem[]).map(({profile,...item}) => ({
  ...item, ...profiles[profile],
}))
export const equipment = gear
export const pieceByKey = new Map(gear.map((g) => [g.key, g]))
// Berserker has a separate catalog record for the same two-handed weapon.
// The off-hand silhouette on the wheel never contributes a second item.
export function isTrinaAxe(piece?: Pick<Piece, 'key'>) {
  return !!piece && pieceByKey.get(piece.key)?.name === '[Combat] Trina Demolition Axe'
}
export const isWeapon = (type: Category) => type === 'main' || type === 'sub' || type === 'awake'
export function available(g: Gear, cls: string) {
  return !g.models || Object.hasOwn(g.models, cls)
}
export function equipmentName(g: Gear, cls: string) {
  return g.models?.[cls]?.[0] ?? g.name
}
export function marketId(g: Gear, cls: string) {
  return g.models ? g.models[cls]?.[2] || undefined : g.id
}
export function profileFor(g: Gear, cls?: string): Profile {
  const model = cls && g.models?.[cls]
  return model ? profiles[model[3]] : g
}
// Stats, Caps and damage use the upper half point for Tuvala awakening
// weapons (including Shai's Sol) and one less AP for three Sovereign ranges.
// The sheet and bracket still use the unadjusted weapon values.
export function awakeningOffset(piece: Piece | undefined, cls: string) {
  if (!piece) return 0
  const gear = pieceByKey.get(piece.key)
  if (gear?.type !== 'awake') return 0
  if (gear.family === 'Tuvala' || (gear.family === 'Shai' && gear.name === 'Tuvala Sol')) return 0.5
  if (gear.family !== 'Sovereign' || piece.level < 8 || piece.level > 10) return 0
  const range = profileFor(gear, cls).ranges?.[piece.level]
  return range && range[0] === 128 + 2 * piece.level && range[1] === range[0] + 11 ? -1 : 0
}
export function equipmentFor(type:Category, cls:string){
  const rows=gear.filter(g=>g.type===type&&available(g,cls))
  if (isWeapon(type)) rows.sort((a,b)=>(a.models?.[cls]?.[4]??0)-(b.models?.[cls]?.[4]??0))
  return rows
}
export const listingById = new Map(
  Object.entries(listingGroups).flatMap(([group, listings]) =>
    listings.map(([id, name]) => [id, { id, name, group }] as const),
  ),
)
export const huntingWeapons = listingGroups.hunting
export const isHunting = (id?: number) => !!id && listingById.get(id)?.group === 'hunting'
export const isMatchlock = (id?: number) => !!id && isHunting(id) && !!listingById.get(id)?.name.endsWith('Matchlock')
export function huntingStats(id?: number): Stat[] {
  if (!isHunting(id)) return []
  return isMatchlock(id)
    ? ['huntingDamage', 'huntingMastery', 'huntingExp', 'reload']
    : ['huntingDamage', 'huntingMastery', 'huntingExp']
}
// A Blackstar weapon identifies the correct market subcategory. In particular
// a Berserker's Axe and a Guardian's Battle Axe cannot be matched by suffix.
export function extraListings(slot: Slot, cls: string) {
  const type = slotType[slot]
  const weapon = ['main', 'awake', 'sub'].indexOf(type)
  const group = weapon < 0 ? type : (weaponModels[cls]?.ids[weapon] ?? 0)
  const known = new Set(equipmentFor(type, cls).map((g) => marketId(g, cls)))
  const items = (listingGroups[group] ?? []).filter(([id]) => !known.has(id))
  return slot === 'main' ? [...items, ...huntingWeapons] : items
}
export function validListing(p: Piece, slot: Slot, cls: string) {
  const max = slot === 'alchemy' ? 0 : ['necklace', 'belt', 'ring', 'ear'].includes(slotType[slot]) ? 5 : 20
  if (p.level < 0 || p.level > max || !p.listing) return false
  // Older exports may carry user-entered stats for items now in the catalog.
  // Legacy catalog keys were never accepted as custom market listings.
  // Only newly profiled items (item-…) need the compatibility exception.
  if (equipment.some(g=>g.type===slotType[slot] && !g.key.startsWith('item-') && marketId(g,cls)===p.listing))return false
  const type = slotType[slot]
  const weapon = ['main', 'awake', 'sub'].indexOf(type)
  const group = weapon < 0 ? type : (weaponModels[cls]?.ids[weapon] ?? 0)
  return (slot === 'main' && isHunting(p.listing)) || !!listingGroups[group]?.some(([id]) => id === p.listing)
}
export function listingStage(id: number, level: number) {
  const group = listingById.get(id)?.group
  if (!level) return 'Base'
  if (group === 'hunting') return '+' + level
  if (group && ['necklace', 'belt', 'ear', 'ring'].includes(group)) return stages[level] ?? '+' + level
  return level > 15 ? stages[level - 15] : '+' + level
}
export function pieceIcon(p: Piece, cls: string): number {
  const g = pieceByKey.get(p.key)
  if (!g) return p.listing ?? 0
  if (p.cup && canUseCup(g)) {
    const variant = cupVariant.get(g.key)
    if (variant) return variant.icon
  }
  return gearIcon(g, cls)
}
export function gearGrade(g:Gear|undefined, cls:string){
  return g?.grades?.[cls]??g?.grade
}
export function gearIcon(g: Gear, cls: string): number {
  return g.models ? g.models[cls]?.[1] ?? 0 : g.icon
}
// Existing builds use levels 1…10 for PRI…DEC. Store pre-PRI +1…+15 as
// -15…-1 so previously saved grades need no migration or change of meaning.
export function marketLevel(g: Gear, level: number) {
  // Legacy saves encode the fixed Primordial Sol as level 5. The public
  // selector treats it as ungraded when switching to another weapon.
  if (g.key === 'psol') return 0
  if (level < 0) return 16 + level
  return level > 0 && Object.hasOwn(g.levels, -1) ? level + 15 : level
}
export function levelChoices(item: Gear, cls?:string) {
  return Object.keys(profileFor(item,cls).levels).map(Number).sort((a,b)=>marketLevel(item,a)-marketLevel(item,b))
}
export function stageLabel(g: Gear, n: number) {
  if (n < 0) return '+' + (16+n)
  return g.family === 'Slumbering Origin' && n
    ? stages[n] + ' · ' + stageNames[n]
    : n ? stages[n] + ' (' + roman[n] + ')' : 'Base'
}
const reforgeLabels=['All AP','All Accuracy','All Damage Reduction','All Evasion','Max HP','Critical Hit Rate','Back Attack Extra Damage','Down Attack Extra Damage','Air Attack Extra Damage','Critical Hit Extra Damage',"Black Spirit's Rage Recovery"]
export function reforgeName(id:number){
  return (id>=11?'HAN ':'')+'Reforge Stone - '+reforgeLabels[id%11]
}
export function reforgeIcon(id:number){
  const stat=id%11
  return (id>=11?821259:820953)+(stat<2?0:stat<5?2:5)
}
export const reforgeRows: [Stat, number, number][] = [
  ['ap', 3, 5],
  ['accuracy', 6, 9],
  ['dr', 5, 7],
  ['eva', 10, 13],
  ['hp', 200, 300],
  ['crit', 5, 6],
  ['back', 2, 2.5],
  ['down', 2, 2.5],
  ['air', 2, 2.5],
  ['critDmg', 1, 1.5],
  ['rage', 0.5, 0.6],
]
export const canReforge = (g: Gear) => !!g.sockets && (g.family === 'Sovereign' || g.family === 'Shai')
export const canUseCup = (g: Gear) => ['Kharazad', 'Ekleta', 'Apeiron'].includes(g.family)
export function reforgeBonus(id: number): Stats {
  const [k, v, han] = reforgeRows[id % 11]
  const value = id >= 11 ? han : v
  // Equipment totals include hidden defense. The Stats breakdown separates
  // it from ordinary DR and evasion without adding it a second time.
  if (k === 'dr') return { dr: value, hiddenDr: value }
  if (k === 'eva') return { eva: value, hiddenEva: value }
  return { [k]: value }
}
export function reforgeEffect(id: number): Stats {
  const bonus = reforgeBonus(id)
  if (bonus.hiddenDr) return { hiddenDr: bonus.hiddenDr }
  if (bonus.hiddenEva) return { hiddenEva: bonus.hiddenEva }
  return bonus
}
export const cups: { type: Category; name: string; id: number; stats: Stats }[] = [
  { type: 'necklace', name: 'Cup of Destined Dawn', id: 820974, stats: { hp: 300 } },
  { type: 'ring', name: 'Cup of Callous Sun', id: 820975, stats: { hp: 125, critDmg: 3 } },
  { type: 'belt', name: 'Cup of Burgeoning Dusk', id: 820976, stats: { ap: 3, dr: 6, hiddenDr: 6 } },
  { type: 'ear', name: 'Cup of Reticent Moonbeams', id: 820977, stats: { ap: 3, stamina: 100 } },
]
const cupPrefixes: Partial<Record<Category,string>> = {necklace:'Dawnbound',ear:'Moonhushed',belt:'Duskborne',ring:'Sunstarved'}
export const cupVariant = new Map(gear.filter(canUseCup).flatMap(item=>{
  const variant = gear.find(g=>g.type===item.type&&g.name===cupPrefixes[item.type]+' '+item.name)
  return variant ? [[item.key,variant] as const] : []
}))
const cupBases = new Map([...cupVariant].map(([key,variant])=>[variant.key,key]))
// A named reformed accessory and its base plus cup represent the same item.
// Normalize before pricing, socket checks, optimization or restoring a save.
export function canonicalPiece(p:Piece):Piece{
  const key=cupBases.get(p.key)
  if(!key) return p
  const type=pieceByKey.get(key)!.type
  return {...p,key,cup:cups.find(c=>c.type===type)!.id}
}
export function pieceStats(p: Piece | undefined, cls?:string) {
  if (!p) return {}
  const g = pieceByKey.get(p.key)
  return add(
    g ? profileFor(g,cls).levels[p.level] : undefined,
    p.custom,
    p.caphras ? caphrasDetails(g, p)?.stats : undefined,
    cups.find((c) => c.id === p.cup)?.stats,
    ...(p.reforges ?? []).map(reforgeBonus),
    ...(p.solare??[]).map(n=>arenaByKey.get(n)?.stats),
  )
}
export function familyCount(inventory: Equipment, family: string) {
  return Object.values(inventory).filter(p=>pieceByKey.get(p.key)?.sets?.includes(family)).length
}
export const armorSets = Object.entries(setTables).flatMap(([family, thresholds])=>
  Object.entries(thresholds).map(([threshold,stats])=>({family,size:Number(threshold),stats:stats as Stats})))
export function activeGearSets(gear: Equipment) {
  const counts = new Map<string,number>()
  for (const piece of Object.values(gear)) {
    for(const family of pieceByKey.get(piece.key)?.sets ?? []) counts.set(family,(counts.get(family)??0)+1)
  }
  return armorSets.filter(s => (counts.get(s.family)??0)>=s.size)
}
export function pieceLabel(p: Piece | undefined, cls: string) {
  if (!p) return 'Empty'
  if (p.listing) {
    const name = listingById.get(p.listing)?.name ?? 'Market item'
    return p.level ? listingStage(p.listing, p.level) + ': ' + name : name
  }
  const g = pieceByKey.get(p.key)
  if (!g) return p.name || 'Custom item'
  const shown = p.cup ? cupVariant.get(g.key) ?? g : g
  const grade = pieceGrade(p)
  return (grade ? grade + ': ' : '') + equipmentName(shown, cls) + (p.caphras ? ' C' + p.caphras : '')
}

export function pieceGrade(piece:Pick<Piece,'key'|'level'>) {
  if (!piece.level || piece.key === 'psol') return ''
  return piece.level < 0 ? '+' + (16 + piece.level) : stages[piece.level]
}

export function enhanceMark(piece?:Piece) {
  if (!piece?.level || piece.key==='psol') return ''
  if (piece.listing) return piece.level > 15 ? roman[piece.level - 15] : '+' + piece.level
  if (piece.level < 0) return '+' + (16+piece.level)
  return roman[piece.level] ?? '+' + piece.level
}
