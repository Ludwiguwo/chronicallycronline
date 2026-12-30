/** Item bonuses are intentionally separate from displayed AP/AAP/DP. */
export const statNames = {
  sheet: 'AP & AAP',
  main: 'Main AP',
  awake: 'Awakening AP',
  dp: 'DP',
  ap: 'All AP',
  meleeAp: 'Melee AP',
  rangedAp: 'Ranged AP',
  magicAp: 'Magic AP',
  meleeAccuracy: 'Melee Accuracy',
  rangedAccuracy: 'Ranged Accuracy',
  magicAccuracy: 'Magic Accuracy',
  meleeDr: 'Melee Damage Reduction (PvP)',
  rangedDr: 'Ranged Damage Reduction (PvP)',
  magicDr: 'Magic Damage Reduction (PvP)',
  meleeEva: 'Melee Evasion',
  rangedEva: 'Ranged Evasion',
  magicEva: 'Magic Evasion',
  monster: 'Extra AP Against Monsters',
  pvp: 'Extra AP Against Adventurers',
  human: 'Extra AP Against Humans',
  demi: 'Extra Damage to Demihumans',
  kama: 'Extra Damage to Kamasylvian Monsters',
  edania: 'Extra AP Against Edanian Monsters',
  species: 'All species damage',
  accuracy: 'All Accuracy',
  accuracyRate: 'Accuracy rate',
  crit: 'Critical Hit Rate',
  critDmg: 'Critical Hit Damage',
  special: 'Extra All Special Attack Damage',
  speedAttack: 'Additional Speed Attack Damage',
  counterAttack: 'Additional Counter Attack Damage',
  back: 'Back Attack Damage',
  down: 'Down Attack Damage',
  air: 'Air Attack Damage',
  dr: 'All Damage Reduction',
  eva: 'All Evasion',
  hiddenDr: 'Hidden Damage Reduction',
  hiddenEva: 'Hidden Evasion',
  evaRate: 'Evasion rate',
  monsterDr: 'Monster Damage Reduction',
  monsterReduction: 'Monster Damage Reduction Rate',
  hp: 'Max HP',
  resource: 'Max MP/WP/SP',
  stamina: 'Max Stamina',
  weight: 'Weight Limit',
  resist: 'All Resistance',
  ignoreResist: 'Ignore all resistance',
  ignoreStun: 'Ignore Stun/Stiffness/Freezing Resistance',
  underwater: 'Underwater Breathing',
  resistMonsters: 'Debuff Resistance Against Monsters',
  resistGrapple: 'Grapple Resistance',
  resistStun: 'Stun/Stiffness/Freezing Resistance',
  resistDown: 'Knockdown/Bound Resistance',
  resistFloat: 'Knockback/Floating Resistance',
  bSr: "Black Spirit's Rage",
  rage: "Black Spirit's Rage Recovery",
  speed: 'Attack/Casting Speed',
  move: 'Movement Speed',
  speedLevel: 'Attack/Casting Speed level',
  attackLevel: 'Attack Speed Level',
  castLevel: 'Casting Speed Level',
  attackSpeed: 'Attack Speed',
  castSpeed: 'Casting Speed',
  delusiveLight: 'Delusive Light movement speed reduction',
  sunMoonStars: 'Sun, Moon, Stars speed increase',
  mistyHaze: 'Misty Haze evasion rate reduction',
  moveLevel: 'Movement Speed level',
  critLevel: 'Critical Hit level',
  lucky: 'Luck',
  jump: 'Jump Height',
  jumpMeters: 'Jump Height (m)',
  fall: 'Fall Damage',
  hpRegen: 'HP Recovery',
  resourceRegen: 'MP/WP/SP Recovery',
  animal: 'Extra AP Against Animals',
  climateResist: 'Heatstroke/Hypothermia Resistance',
  deathResist: 'Death Penalty Resistance',
  durabilityResist: 'Durability Reduction Resistance',
  amity: 'Amity',
  vision: 'Vision Range',
  strengthExp: 'Strength EXP',
  breathExp: 'Breath EXP',
  healthExp: 'Health EXP',
  energy: 'Energy',
  energyRecovery: 'Energy Recovery',
  nullifyBack: 'Defense Nullifying Damage per Back Attack',
  nullifyCrit: 'Defense Nullifying Damage per Critical Hit',
  hpOnCrit: 'HP per Critical Hit',
  recovery: 'HP per hit',
  mpRecovery: 'MP per hit',
  targetDr: 'Enemy DP',
  targetAccuracyFlat: 'Enemy accuracy',
  targetEvaFlat: 'Enemy evasion',
  targetEva: 'Enemy evasion rate',
  targetSpeed: 'Enemy attack speed',
  targetAccuracy: 'Enemy accuracy rate',
  targetPvp: 'Enemy PvP AP',
  targetMove: 'Enemy movement speed',
  bleed: 'Bleeding damage',
  smash: 'Down smash chance',
  airSmash: 'Air smash chance',
  combatExp: 'Combat EXP',
  skillExp: 'Skill EXP',
  drop: 'Item Drop Rate',
  karma: 'Karma Recovery',
  knowledge: 'Chance to Gain Knowledge',
  rareKnowledge: 'Chance to Gain Higher-grade Knowledge',
  lifeExp: 'Life EXP',
  mastery: 'Life Skill Mastery',
  gatherRate: 'Gathering Item Drop Rate',
  gather: 'Gathering',
  autoFish: 'Auto-fishing Time',
  fishing: 'Fishing',
  fishRate: 'Chance to Catch High-Quality Fish',
  rareFish: 'Chance to Catch Rare Fish',
  reload: 'Matchlock Reload Speed',
  huntingDamage: 'Hunting weapon damage',
  cookTime: 'Cooking Time',
  alchemyTime: 'Alchemy Time',
  processRate: 'Processing Success Rate',
  mountExp: 'Mount EXP',
  mermaid: "Mermaid's Wish III",
  gatheringExp: 'Gathering EXP',
  gatheringMastery: 'Gathering Mastery',
  fishingExp: 'Fishing EXP',
  fishingMastery: 'Fishing Mastery',
  huntingExp: 'Hunting EXP',
  huntingMastery: 'Hunting Mastery',
  cookingExp: 'Cooking EXP',
  cookingMastery: 'Cooking Mastery',
  alchemyExp: 'Alchemy EXP',
  alchemyMastery: 'Alchemy Mastery',
  processingExp: 'Processing EXP',
  processingMastery: 'Processing Mastery',
  trainingExp: 'Training EXP',
  trainingMastery: 'Training Mastery',
  tradingExp: 'Trading EXP',
  farmingExp: 'Farming EXP',
  farmingMastery: 'Farming Mastery',
  harvestTime: 'Harvest and breeding time',
  sailingExp: 'Sailing EXP',
  sailingMastery: 'Sailing Mastery',
  barterExp: 'Barter EXP',
  barterMastery: 'Barter Mastery',
} as const
export type Stat = keyof typeof statNames
export type Stats = Partial<Record<Stat, number>>
export type StatBlock = Record<Stat, number>
export const statKeys = Object.keys(statNames) as Stat[]
const percent = new Set<Stat>([
  'accuracyRate',
  'crit',
  'climateResist', 'deathResist', 'durabilityResist', 'amity',
  'critDmg',
  'special',
  'speedAttack',
  'counterAttack',
  'back',
  'down',
  'air',
  'evaRate',
  'monsterReduction',
  'resist',
  'ignoreResist',
  'ignoreStun',
  'resistMonsters',
  'resistGrapple',
  'resistStun',
  'resistDown',
  'resistFloat',
  'bSr',
  'rage',
  'speed', 'attackSpeed', 'castSpeed', 'delusiveLight', 'sunMoonStars', 'mistyHaze',
  'move',
  'fall',
  'targetEva',
  'targetSpeed',
  'targetAccuracy',
  'targetMove',
  'smash',
  'airSmash',
  'drop',
  'karma',
  'knowledge',
  'rareKnowledge',
  'gatherRate',
  'autoFish',
  'fishRate',
  'rareFish',
  'reload',
  'processRate',
])
export function unit(key: Stat) {
  if (percent.has(key) || key.endsWith('Exp')) return '%'
  if (key === 'vision' || key === 'jumpMeters') return 'm'
  if (key === 'jump') return ' Up'
  if (key === 'weight') return ' LT'
  if (key === 'underwater' || key === 'cookTime' || key === 'alchemyTime' || key === 'harvestTime') return 's'
  return ''
}
export const amount = (key: Stat, n: number, sign = true) =>
  (sign && n > 0 ? '+' : '') + Number(n.toFixed(2)).toLocaleString('en-US') + unit(key)
export function entries(stats: Stats) {
  return (Object.entries(stats) as [Stat, number][]).filter(([, n]) => n !== 0)
}
export function describe(stats: Stats) {
  return entries(stats)
    .map(([k, v]) => (k === 'mermaid' ? statNames[k] : statNames[k] + ' ' + amount(k, v)))
    .join(' · ')
}
export function add(...sources: (Stats | undefined)[]): Stats {
  const values: Stats = {}
  for (const src of sources) if (src) for (const [k, v] of entries(src)) values[k] = (values[k] ?? 0) + v
  return values
}
export function totals(...sources: (Stats | undefined)[]): StatBlock {
  const stats = add(...sources)
  for (const k of statKeys) stats[k] ??= 0
  return stats as StatBlock
}
export function groupKey(k: Stat) {
  if (statKeys.indexOf(k) <= statKeys.indexOf('air')) return 'Offense'
  if (statKeys.indexOf(k) <= statKeys.indexOf('resistFloat')) return 'Defense & resources'
  if (statKeys.indexOf(k) <= statKeys.indexOf('airSmash')) return 'Combat effects'
  return 'Experience & life skills'
}
export function matches(query: string, ...values: (string | undefined)[]) {
  const haystack = values.join(' ').toLowerCase().replaceAll('’', "'")
  return query
    .toLowerCase()
    .trim()
    .replaceAll('’', "'")
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}
