import type { Stats } from './stats'

export type Spec = 'Succession' | 'Awakening'
export type CombatRole = 'Vanguard' | 'Skirmisher' | 'Pulverizer'
// For a single-style class the two settings select a weapon column only.
const fixedStyle = new Map([
  ['Shai', 'Talent'],
  ...['Archer', 'Deadeye', 'Scholar', 'Wukong', 'Seraph'].map((n) => [n, 'Ascension'] as const),
])
// Class Settings restricts the selected style on six classes. Analysis
// tools still allow manual AP and AAP previews across both weapons.
export const plannerClassOrder = ["Berserker","Ranger","Sorceress","Tamer","Valkyrie","Warrior","Witch","Wizard","Musa","Maehwa","Ninja","Kunoichi","Dark Knight","Striker","Mystic","Lahn","Archer","Shai","Guardian","Hashashin","Nova","Sage","Corsair","Drakania","Woosa","Maegu","Scholar","Dosa","Deadeye","Wukong","Seraph","Agent"]
const styles:Partial<Record<string,Spec>>={
  Archer:'Awakening',Scholar:'Awakening',Wukong:'Awakening',
  Shai:'Succession',Deadeye:'Succession',Seraph:'Succession'
}
// A new Warrior starts in Awakening. Explicitly changing class starts a
// dual-style class in Succession, independent of the previous class.
export function preferredSpec(cls:string):Spec{
  return Object.hasOwn(styles,cls)?styles[cls]!:'Succession'
}
export function characterOptions(cls:string,selected:Spec) {
  // Retain a legacy or imported choice until the user explicitly changes it.
  if(Object.hasOwn(styles,cls)&&styles[cls]===selected)return [{label:selected,value:selected}]
  return specOptions(cls)
}
export function specLabel(cls: string, spec: Spec) {
  const name = fixedStyle.get(cls)
  return name ? name + ' · ' + (spec === 'Awakening' ? 'AAP' : 'AP') : spec
}
export function specOptions(cls: string) {
  return (['Awakening', 'Succession'] as const).map((value) => ({ value, label: specLabel(cls, value) }))
}
type Profile = [string, CombatRole, CombatRole, number?, number?]
const v = 'Vanguard',
  s = 'Skirmisher',
  p = 'Pulverizer',
  m = 'Melee',
  r = 'Ranged',
  g = 'Magic'
// Order is Succession, Awakening. 10% is the publisher's standard
// Super Armor reduction unless overridden by the class guide.
const profiles: Record<string, Profile> = {
  Warrior: [m, v, s, 15, 20],
  Ranger: [r, p, s],
  Sorceress: [g, p, s],
  Berserker: [m, v, s, 15],
  Tamer: [g, p, s],
  Musa: [m, p, s, 10, 15],
  Maehwa: [m, p, s, 10, 15],
  Valkyrie: [m, v, v, 20, 15],
  Kunoichi: [m, p, s, 10, 15],
  Ninja: [m, p, s, 10, 15],
  Wizard: [g, p, s],
  Witch: [g, p, s, 10, 20],
  'Dark Knight': [g, s, p],
  Striker: [m, v, s, 25, 25],
  Mystic: [m, s, v, 25, 25],
  Lahn: [m, p, s],
  Archer: [r, p, p],
  Shai: [m, v, v, 20, 20],
  Guardian: [m, v, v, 15, 20],
  Hashashin: [g, p, s],
  Nova: [m, v, s, 15],
  Sage: [g, p, s],
  Corsair: [m, v, p, 20],
  Drakania: [m, v, s],
  Woosa: [g, s, p, 10, 15],
  Maegu: [g, s, p],
  Scholar: [m, v, v, 20, 20],
  Dosa: [g, s, p],
  Deadeye: [r, p, p],
  Wukong: [m, s, s, 15, 15],
  Seraph: [m, s, s, 20, 20],
}
export function combatProfile(cls: string, spec: Spec) {
  const data = profiles[cls]
  const awake = spec === 'Awakening'
  return {
    type: data?.[0] ?? (cls === 'Agent' ? 'Ranged' : undefined),
    role: data?.[awake ? 2 : 1] ?? (cls === 'Agent' && !awake ? 'Skirmisher' : undefined),
    armor: data ? (data[awake ? 4 : 3] ?? 10) : undefined,
  }
}
export function advantage(attacker?: CombatRole, defender?: CombatRole) {
  return attacker && ({ Vanguard: p, Skirmisher: v, Pulverizer: s } as const)[attacker] === defender ? 5 : 0
}
export function levelBonus(level: number): Stats {
  const bonus = Math.min(18, Math.max(0, level - 69) * 3)
  return { monster: bonus, monsterDr: bonus }
}
export { journals, journalBonuses, journalSchema } from './characterJournals'
export { fitnessBonuses } from './characterProgress'
export { guildRanks, passiveBonuses, passiveSchema } from './characterPassives'
export { characterItems, characterMaterials } from './characterItems'
export const guildFame: { name: string; min: number; stats: Stats }[] = [
  { name: '—', min: 50000, stats: {} },
  { name: 'Mercenary’s Resolve', min: 100000, stats: { combatExp: 100 } },
  { name: 'Energetic Hands', min: 200000, stats: { lifeExp: 50 } },
  { name: 'Enhanced State of Nothingness', min: 300000, stats: {} },
  { name: 'Enhanced Guru’s Touch', min: 400000, stats: {} },
  { name: 'Enhanced Blessing of Fortuna', min: 500000, stats: {} },
  { name: 'Fortune’s Guidance', min: 600000, stats: { drop: 20 } },
  { name: 'Skilled Hands', min: 700000, stats: { mastery: 50 } },
  { name: 'Light Footsteps', min: 800000, stats: { weight: 100 } },
  { name: 'Monster Specialist', min: 900000, stats: { monster: 8 } },
]
export const trades = [
  'Gathering',
  'Fishing',
  'Hunting',
  'Cooking',
  'Alchemy',
  'Processing',
  'Training',
  'Trading',
  'Farming',
  'Sailing',
  'Barter',
]
export const treasures = [
  {
    name: 'Ornette’s Spirit Essence',
    kind: 'PvE',
    pieces: [
      'Sherekhan’s Panacea',
      'Ash Halfmoon Kagtunak',
      'Ron’s Tintinnabulum',
      'Musical Spirit’s Sound Stone',
      'Gayak’s Courage Stone',
    ],
  },
  {
    name: 'Odore’s Spirit Essence',
    kind: 'PvE',
    pieces: [
      'Narc’s Crimson Tear',
      'Markthanan’s Gland',
      'Valtarra’s Clairvoyance',
      'Night Crow’s Dawn Stone',
      'Krogdalo’s Protection Stone',
    ],
  },
  {
    name: 'Lafi Bedmountain’s Upgraded Compass',
    kind: 'PvE',
    pieces: [
      'Aakman part',
      'Hystria · Elten part',
      'Hystria · Vodkhan part',
      'Blood Ruby',
      'Ocean Sapphire',
      'Gold Topaz',
    ],
  },
  {
    name: 'Archaeologist’s Map',
    kind: 'PvE',
    pieces: [
      'Sulfur · Lava Tukar',
      'Sulfur · Lava Devourer',
      'Pila Ku · Iron Fist Warder',
      'Pila Ku · Sordid Deportee',
      'Blood Ruby',
      'Ocean Sapphire',
      'Gold Topaz',
      'Forest Emerald',
    ],
  },
  {
    name: 'Rich Merchant’s Ring',
    kind: 'PvE',
    pieces: ['Ash Forest', 'Padix Island', 'Sycraia Ruins', 'Olun’s Valley', 'Crypt of Resting Thoughts'],
  },
  {
    name: 'Lafi Bedmountain’s Upgraded Telescope',
    kind: 'PvE',
    pieces: ['Ulukita part I', 'Ulukita part II', 'Ulukita part III or Ulubala exchange', 'Star Diamond', 'Gold Topaz'],
  },
  { name: 'Ebenruth’s Nol', kind: 'Life', pieces: ['Symbol-Engraved Nol', 'Ebenruth'] },
  {
    name: 'Krogdalo’s Sanctuary',
    kind: 'Life',
    pieces: ['Mythical Arduanatt', 'Mythical Diné', 'Mythical Doom', 'Merindora questline'],
  },
  { name: 'Remitaronsom’s Lumaloft Lamp', kind: 'Life', pieces: ['Faelight Fragment', 'Lumentrace'] },
  // Append only. Existing checklists use positional tokens.
  {
    name: 'Atanis’s Shining Bowl',
    kind: 'Life',
    pieces: [
      'Crystal of Flavor ×1,000 · Cooking',
      'Trace of Blessing ×1,000 · Alchemy',
      'Jar of Plenty · Simple Cooking',
      'Little Guests of the Forest · Obi Bellen',
      'Combine Obi Bellen’s Feed Bowl and Breath of Eternity',
    ],
  },
  {
    name: 'Star of Nostos',
    kind: 'Life',
    pieces: ['Terrashard', 'Eonwood Round', 'Essence of Life', 'Heartvein Crystal', 'Wildsoul', 'Naturewoven Hide'],
  },
  { name: 'Dream Horses (Tier 9)', kind: 'Life', pieces: ['Dream Arduanatt', 'Dream Diné', 'Dream Doom'] },
  { name: 'Dream Voltarion', kind: 'PvP', pieces: ['Dream Voltarion'] },
  { name: '[Combat] Trina Demolition Axe', kind: 'Other', pieces: ['TET', 'PEN'] },
  { name: 'Krogdalo - Earth', kind: 'Other', pieces: ['Full set'] },
  { name: 'Krogdalo - Wind', kind: 'Other', pieces: ['Full set'] },
  { name: 'Krogdalo - Sea', kind: 'Other', pieces: ['Full set'] },
  { name: 'Krogdalo - Donkey', kind: 'Other', pieces: ['Full set'] },
]
