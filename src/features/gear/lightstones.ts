import { combinations, type Combination } from './combinations'
import { add, type Stat, type Stats } from './stats'

// Grouped bonus facts from Pearl Abyss's Adventurer's Guide 250.
// The publisher lists the combat tiers. Flora and early artifact entries
// are curated tooltip values and are identified separately in the planner.
const table: [number, string, Stat | null, number, number?][] = [
  [758001, 'Lightstone of Fire: Rage', 'ap', 2, 4],
  [758002, 'Lightstone of Fire: Marked', 'accuracy', 4, 8],
  [758003, 'Lightstone of Fire: Predation', 'monster', 3, 5],
  [758004, 'Lightstone of Fire: Blight', 'human', 4, 6],
  [758005, 'Lightstone of Fire: Roar', 'demi', 5, 7],
  [758006, 'Lightstone of Fire: Fallen', 'kama', 5, 7],
  [758007, 'Lightstone of Fire: Frenzy', 'special', 0.5, 1],
  [758008, 'Lightstone of Fire: Ground', 'down', 1, 1.5],
  [758009, 'Lightstone of Fire: Aerial', 'air', 1, 1.5],
  [758010, 'Lightstone of Fire: Shadows', 'back', 1, 1.5],
  [758011, 'Lightstone of Fire: Strike', 'critDmg', 1, 1.5],
  [758017, 'Lightstone of Fire: Zeal', 'speedLevel', 1, 2],
  [758018, 'Lightstone of Fire: Rush', 'moveLevel', 1, 2],
  [758019, 'Lightstone of Fire: Claws', 'critLevel', 1, 2],
  [758020, 'Lightstone of Fire: Blade', 'crit', 2, 3],
  [758021, 'Lightstone of Fire: Twisted', 'edania', 5, 7],
  [760001, 'Lightstone of Earth: Iron Wall', 'dr', 3, 5],
  [760002, 'Lightstone of Earth: Waves', 'eva', 6, 10],
  [760003, 'Lightstone of Earth: Fitted', 'monsterDr', 5, 7],
  [760004, 'Lightstone of Earth: Veil', 'monsterReduction', 1, 1.5],
  [760006, 'Lightstone of Earth: Mountain', 'resist', 1, 2],
  [760007, 'Lightstone of Earth: Swamp', 'resistStun', 2, 4],
  [760009, 'Lightstone of Earth: Boulder', 'resistDown', 2, 4],
  [760010, 'Lightstone of Earth: Roots', 'resistFloat', 2, 4],
  [762001, 'Lightstone of Wind: Heart', 'hp', 50, 100],
  [762002, 'Lightstone of Wind: Mind', 'resource', 50, 100],
  [762003, 'Lightstone of Wind: Lungs', 'stamina', 25, 50],
  [762004, 'Lightstone of Wind: Alert (Combat)', 'combatExp', 25, 50],
  [762005, 'Lightstone of Wind: Alert (Skill)', 'skillExp', 5, 25],
  [762006, 'Lightstone of Wind: Feather', 'weight', 20, 30],
  [762007, 'Lightstone of Wind: Fortune', 'lucky', 1, 2],
  [764001, 'Lightstone of Flora: Wildlife', 'lifeExp', 3],
  [764002, 'Lightstone of Flora: Paradise', 'mastery', 5],
  [764003, 'Lightstone of Flora: Forest', 'gatheringMastery', 5],
  [764004, 'Lightstone of Flora: Patience', 'fishingMastery', 5],
  [764005, 'Lightstone of Flora: Track', 'huntingMastery', 5],
  [764006, 'Lightstone of Flora: Stir', 'cookingMastery', 5],
  [764007, 'Lightstone of Flora: Synthesis', 'alchemyMastery', 5],
  [764008, 'Lightstone of Flora: Deft', 'processingMastery', 5],
  [764009, 'Lightstone of Flora: Steed', 'trainingMastery', 5],
  [764010, 'Lightstone of Flora: Blue', 'sailingMastery', 5],
  [764011, 'Lightstone of Flora: Plains', 'gatheringExp', 5],
  [764012, 'Lightstone of Flora: Bite', 'fishingExp', 5],
  [764013, 'Lightstone of Flora: Trap', 'huntingExp', 5],
  [764014, 'Lightstone of Flora: Secret', 'cookingExp', 5],
  [764015, 'Lightstone of Flora: Time', 'alchemyExp', 5],
  [764016, 'Lightstone of Flora: Tool', 'processingExp', 5],
  [764017, 'Lightstone of Flora: Gallop', 'trainingExp', 5],
  [764018, 'Lightstone of Flora: Wagon', 'tradingExp', 5],
  [764019, 'Lightstone of Flora: Harvest', 'farmingExp', 5],
  [764020, 'Lightstone of Flora: Uncharted', 'sailingExp', 5],
  [764021, 'Lightstone of Flora: Haggler', 'barterExp', 5],
  [766101, 'Iridescent Lightstone', null, 0],
]
export type Lightstone = {
  id: number
  name: string
  short: string
  base: number
  family: string
  stats: Stats
  amplified: boolean
}
export const stones: Lightstone[] = table.flatMap(([id, name, key, v, b]) => {
  const effect = (n: number): Stats => (!key ? {} : key === 'human' ? { human: n, pvp: n } : { [key]: n })
  const base: Lightstone = {
    id,
    base: id,
    name,
    short: name.split(': ').at(-1)!.replace('Iridescent Lightstone', 'Iridescent'),
    family: name.split(':')[0].replace('Lightstone of ', '').replace('Iridescent Lightstone', 'Special'),
    stats: effect(v),
    amplified: false,
  }
  return b === undefined
    ? [base]
    : [base, { ...base, id: id + 200, name: 'Amplified ' + name, stats: effect(b), amplified: true }]
})
// The two gear builders also offer Disrupt, which has no market listing.
// Its internal key must never be treated as an icon or a regional price ID.
export const disruptId = -1
export const disrupt: Lightstone = { id:disruptId,base:disruptId,name:'Lightstone of Earth: Disrupt',short:'Disrupt',family:'Earth',stats:{},amplified:false }
export const stoneById: Record<number, Lightstone> = Object.fromEntries([...stones, disrupt].map((s) => [s.id, s]))
export function stoneIconId(id:number) {
  const stone=stoneById[id]
  if (stone === disrupt) return 760004
  return stone?.amplified && stone.family==='Wind' ? 762205 : id
}
export function stoneTier(id: number, amplified: boolean) {
  const base = stoneById[id]?.base ?? 0
  return amplified && stoneById[base + 200] ? base + 200 : base
}
const signature = (ids: number[]) =>
  ids
    .map((id) => stoneById[id]?.base)
    .filter(Boolean)
    .sort()
    .join(',')
const setIndex = new Map(combinations.map((c) => [signature(c.ids), c]))
export function findSet(ids: number[]): Combination | undefined {
  const equipped = ids.filter((id) => stoneById[id])
  const match = setIndex.get(signature(equipped))
  if (match || equipped.length !== 4) return match
  for (let i = 0; i < 4; i++) {
    const three = setIndex.get(signature(equipped.toSpliced(i, 1)))
    if (three) return three
  }
}
export function stoneEffects(ids: number[]) {
  return add(...ids.map((id) => stoneById[id]?.stats), findSet(ids)?.stats)
}

export interface Artifact {
  key: string
  name: string
  id?: number
  icon?: number
  stats: Stats
  life?: boolean
  source: string
}
// Item IDs are used for market quotes. Nontradeable and reformed artifacts
// get separate artwork keys, including icons with the same base filename.
export const artifactArtwork: Record<number, string> = {
  91000001: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00930611.webp',
  91000002: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00930612.webp',
  91000003: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00930613.webp',
  91000004: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735201_1.webp',
  91000005: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735202_1.webp',
  91000006: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735203_1.webp',
  91000007: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735204_1.webp',
  91000008: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735205_1.webp',
  91000009: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735206_1.webp',
  91000010: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735207_1.webp',
  91000011: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735251_1.webp',
  91000012: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735252_1.webp',
  91000013: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735253_1.webp',
  91000014: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735254_1.webp',
  91000015: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735255_1.webp',
  91000016: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735256_1.webp',
  91000017: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735257_1.webp',
  91000018: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735258_1.webp',
  91000019: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735259_1.webp',
  91000020: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735301_1.webp',
  91000021: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735203.webp',
  91000022: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735303_1.webp',
  91000023: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735351_1.webp',
  91000024: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735352_1.webp',
  91000025: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735353_1.webp',
  91000026: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735354_1.webp',
  91000027: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735355_1.webp',
  91000028: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735356_1.webp',
  91000029: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735357_1.webp',
  91000030: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735358_1.webp',
  91000031: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735359_1.webp',
  91000032: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735360_1.webp',
  91000033: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735361_1.webp',
  91000034: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735362_1.webp',
  91000035: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735363_1.webp',
  91000036: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735364_1.webp',
  91000037: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735365_1.webp',
  91000038: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735366_1.webp',
  91000039: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735367_1.webp',
  91000040: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735368_1.webp',
  91000041: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735369_1.webp',
  91000042: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735370_1.webp',
  91000043: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735371_1.webp',
  91000044: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735372_1.webp',
  91000045: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735373_1.webp',
  91000046: 'img/new_icon/06_pc_equipitem/00_common/00_etc/00735374_1.webp',
}
// PC combat and life artifact choices. Common Life EXP is +3%. The individual
// skill EXP variants grant +5% only to their specified skill.
// prettier-ignore
export const artifacts: Artifact[] = [
  {"key":"kabua-h","name":"Kabua's Heralding Artifact","icon":91000001,"stats":{"monster":10,"monsterDr":25,"hp":350,"stamina":75},"source":"Reform with a Flawless Herald’s Crystal"},
  {"key":"dehkia-dr-h","name":"Dehkia's Heralding Artifact - All Damage Reduction","icon":91000002,"stats":{"dr":12,"hp":500,"stamina":50,"ap":6},"source":"Reform with a Flawless Herald’s Crystal"},
  {"key":"dehkia-eva-h","name":"Dehkia's Heralding Artifact - All Evasion","icon":91000003,"stats":{"eva":24,"hp":500,"stamina":50,"ap":6},"source":"Reform with a Flawless Herald’s Crystal"},
  {"key":"kabua","name":"Kabua's Artifact","id":742269,"stats":{"monster":7,"monsterDr":20,"hp":100,"stamina":75},"source":"Darkseekers’ Retreat or Yzrahid Highlands"},
  {"key":"dehkia-dr","name":"Dehkia's Artifact - All Damage Reduction","id":748021,"stats":{"dr":12,"hp":250,"stamina":50},"source":"Manufacture with Dehkia’s Fragments"},
  {"key":"dehkia-eva","name":"Dehkia's Artifact - All Evasion","id":748022,"stats":{"eva":24,"hp":250,"stamina":50},"source":"Manufacture with Dehkia’s Fragments"},
  {"key":"marsh-meleeAp","name":"Marsh's Artifact - Melee AP","icon":91000004,"stats":{"meleeAp":4},"source":"World bosses and monster zones"},
  {"key":"marsh-rangedAp","name":"Marsh's Artifact - Ranged AP","icon":91000005,"stats":{"rangedAp":4},"source":"World bosses and monster zones"},
  {"key":"marsh-magicAp","name":"Marsh's Artifact - Magic AP","icon":91000006,"stats":{"magicAp":4},"source":"World bosses and monster zones"},
  {"key":"marsh-meleeAccuracy","name":"Marsh's Artifact - Melee Accuracy","icon":91000007,"stats":{"meleeAccuracy":8},"source":"World bosses and monster zones"},
  {"key":"marsh-rangedAccuracy","name":"Marsh's Artifact - Ranged Accuracy","icon":91000008,"stats":{"rangedAccuracy":8},"source":"World bosses and monster zones"},
  {"key":"marsh-magicAccuracy","name":"Marsh's Artifact - Magic Accuracy","icon":91000009,"stats":{"magicAccuracy":8},"source":"World bosses and monster zones"},
  {"key":"marsh","name":"Marsh's Artifact - Extra AP Against Monsters","icon":91000010,"stats":{"monster":6},"source":"World bosses and monster zones"},
  {"key":"lesha-meleeDr","name":"Lesha's Artifact - Melee Damage Reduction","icon":91000011,"stats":{"meleeDr":6},"source":"Field bosses and monster zones"},
  {"key":"lesha-meleeEva","name":"Lesha's Artifact - Melee Evasion","icon":91000012,"stats":{"meleeEva":12},"source":"Field bosses and monster zones"},
  {"key":"lesha-rangedDr","name":"Lesha's Artifact - Ranged Damage Reduction","icon":91000013,"stats":{"rangedDr":6},"source":"Field bosses and monster zones"},
  {"key":"lesha-rangedEva","name":"Lesha's Artifact - Ranged Evasion","icon":91000014,"stats":{"rangedEva":12},"source":"Field bosses and monster zones"},
  {"key":"lesha-magicDr","name":"Lesha's Artifact - Magic Damage Reduction","icon":91000015,"stats":{"magicDr":6},"source":"Field bosses and monster zones"},
  {"key":"lesha-magicEva","name":"Lesha's Artifact - Magic Evasion","icon":91000016,"stats":{"magicEva":12},"source":"Field bosses and monster zones"},
  {"key":"lesha-dr","name":"Lesha's Artifact - All Damage Reduction","icon":91000017,"stats":{"dr":3},"source":"Field bosses and monster zones"},
  {"key":"lesha-eva","name":"Lesha's Artifact - All Evasion","icon":91000018,"stats":{"eva":6},"source":"Field bosses and monster zones"},
  {"key":"lesha","name":"Lesha's Artifact - Monster Damage Reduction","icon":91000019,"stats":{"monsterDr":9},"source":"Field bosses and monster zones"},
  {"key":"kehelle","name":"Kehelle's Artifact - Max HP","icon":91000020,"stats":{"hp":75},"source":"World bosses and monster zones"},
  {"key":"kehelle-stamina","name":"Kehelle's Artifact - Max Stamina","icon":91000021,"stats":{"stamina":50},"source":"World bosses and monster zones"},
  {"key":"kehelle-rage","name":"Kehelle's Artifact - Black Spirit's Rage Max Increase","icon":91000022,"stats":{"bSr":10},"source":"World bosses and monster zones"},
  {"key":"sethra-exp","name":"Sethra's Artifact - Life EXP","icon":91000023,"stats":{"lifeExp":3},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra","name":"Sethra's Artifact - Life Skill Mastery","icon":91000024,"stats":{"mastery":7},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-drop","name":"Sethra's Artifact - Gathering Item Drop Rate","icon":91000025,"stats":{"gatherRate":2},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-process","name":"Sethra's Artifact - Processing Success Rate","icon":91000026,"stats":{"processRate":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-mount","name":"Sethra's Artifact - Mount EXP","icon":91000027,"stats":{"mountExp":3},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Gathering-exp","name":"Sethra's Artifact - Gathering EXP","icon":91000028,"stats":{"gatheringExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Fishing-exp","name":"Sethra's Artifact - Fishing EXP","icon":91000029,"stats":{"fishingExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Hunting-exp","name":"Sethra's Artifact - Hunting EXP","icon":91000030,"stats":{"huntingExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Cooking-exp","name":"Sethra's Artifact - Cooking EXP","icon":91000031,"stats":{"cookingExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Alchemy-exp","name":"Sethra's Artifact - Alchemy EXP","icon":91000032,"stats":{"alchemyExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Processing-exp","name":"Sethra's Artifact - Processing EXP","icon":91000033,"stats":{"processingExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Training-exp","name":"Sethra's Artifact - Training EXP","icon":91000034,"stats":{"trainingExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Trading-exp","name":"Sethra's Artifact - Trading EXP","icon":91000035,"stats":{"tradingExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Farming-exp","name":"Sethra's Artifact - Farming EXP","icon":91000036,"stats":{"farmingExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Sailing-exp","name":"Sethra's Artifact - Sailing EXP","icon":91000037,"stats":{"sailingExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Barter-exp","name":"Sethra's Artifact - Barter EXP","icon":91000038,"stats":{"barterExp":5},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Gathering","name":"Sethra's Artifact - Gathering Mastery","icon":91000039,"stats":{"gatheringMastery":10},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Fishing","name":"Sethra's Artifact - Fishing Mastery","icon":91000040,"stats":{"fishingMastery":10},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Hunting","name":"Sethra's Artifact - Hunting Mastery","icon":91000041,"stats":{"huntingMastery":10},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Cooking","name":"Sethra's Artifact - Cooking Mastery","icon":91000042,"stats":{"cookingMastery":10},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Alchemy","name":"Sethra's Artifact - Alchemy Mastery","icon":91000043,"stats":{"alchemyMastery":10},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Processing","name":"Sethra's Artifact - Processing Mastery","icon":91000044,"stats":{"processingMastery":10},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Training","name":"Sethra's Artifact - Training Mastery","icon":91000045,"stats":{"trainingMastery":10},"life":true,"source":"Life skills and imperial delivery"},
  {"key":"sethra-Sailing","name":"Sethra's Artifact - Sailing Mastery","icon":91000046,"stats":{"sailingMastery":10},"life":true,"source":"Life skills and imperial delivery"},
]
export const artifactByKey = new Map(artifacts.map((a) => [a.key, a]))
export function artifactGrade(item:Artifact) {
  return item.key.endsWith('-h')?6:item.id?5:4
}
const combatArtifacts=artifacts.filter(item=>!item.life)
const popularity=[0,3,1,12,2,4,24,20,9,5,11,6,22,19,21,8,14,23,10,13,7,18,17,16,15]
export const orderedArtifacts=(sort:string)=>sort==='Popularity'?popularity.map(i=>combatArtifacts[i]):combatArtifacts

// Sort related choices together without summing buffs that apply to
// different attack types or life skills.
const artifactCategories: Partial<Record<Stat, Stat[]>> = {
  ap: ['meleeAp', 'rangedAp', 'magicAp'],
  accuracy: ['meleeAccuracy', 'rangedAccuracy', 'magicAccuracy'],
  dr: ['meleeDr', 'rangedDr', 'magicDr'],
  eva: ['meleeEva', 'rangedEva', 'magicEva'],
  mastery: [
    'gatheringMastery',
    'fishingMastery',
    'huntingMastery',
    'cookingMastery',
    'alchemyMastery',
    'processingMastery',
    'trainingMastery',
    'sailingMastery',
  ],
  lifeExp: [
    'gatheringExp',
    'fishingExp',
    'huntingExp',
    'cookingExp',
    'alchemyExp',
    'processingExp',
    'trainingExp',
    'tradingExp',
    'farmingExp',
    'sailingExp',
    'barterExp',
  ],
}
export function artifactSortValue(item: Pick<Artifact, 'stats'>, stat: Stat) {
  return Math.max(item.stats[stat] ?? 0, ...(artifactCategories[stat] ?? []).map((k) => item.stats[k] ?? 0))
}
