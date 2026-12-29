import { gearItemUrl } from './itemArtwork'
import { statKeys, type Stat, type Stats } from './stats'

// The eleven disciplines appear in character mastery order. The utility page
// still stores its historical "Barter" label and ten supported tool groups.
export const lifeSkills = [
  'Gathering', 'Fishing', 'Hunting', 'Cooking', 'Alchemy', 'Processing', 'Training',
  'Trading', 'Farming', 'Sailing', 'Bartering',
] as const
export type LifeSkill = typeof lifeSkills[number]
export const gatheringTools = ['lumberingaxe', 'fluidcollector', 'hoe', 'pickaxe', 'tanningknife', 'butcherknife'] as const
export const lifeTools: Record<LifeSkill, readonly LifeSlot[]> = {
  Gathering: gatheringTools,
  Fishing: ['fishingrod', 'float', 'hapoon', 'fishingchair'],
  Hunting: ['matchlock', 'sniperrifle', 'huntingbag'],
  Cooking: ['ladle'], Alchemy: ['flask'], Processing: ['processingstone'], Training: ['ridingcrop'],
  Trading: [], Farming: [], Sailing: ['sailinglog'], Bartering: [],
}
export const lifeSlots = {
  armor:'Armor', artifact1:'Artifact 1', artifact2:'Artifact 2', back:'Back', outfit_armor:'Outfit armor',
  knot:'Knot', ring1:'Ring 1', ring2:'Ring 2', necklace:'Necklace', belt:'Belt',
  earring1:'Earring 1', earring2:'Earring 2', alchemy_stone:'Alchemy Stone', book:'Book', orb:'Orb',
  lumberingaxe:'Lumbering Axe', fluidcollector:'Fluid Collector', hoe:'Hoe', pickaxe:'Pickaxe',
  tanningknife:'Tanning Knife', butcherknife:'Butcher Knife', fishingrod:'Fishing Rod',
  float:'Float', hapoon:'Harpoon', fishingchair:'Fishing Chair', matchlock:'Matchlock',
  sniperrifle:'Sniper Rifle', huntingbag:'Hunting Bag', ladle:'Ladle', flask:'Flask',
  processingstone:'Processing Stone', ridingcrop:'Riding Crop', sailinglog:'Sailing Log',
} as const
export type LifeSlot = keyof typeof lifeSlots
export const sharedSlots: readonly LifeSlot[] = [
  'earring1','earring2','ring1','ring2','necklace','belt','alchemy_stone','book','orb',
]
export const isSharedSlot = (slot: LifeSlot) => sharedSlots.includes(slot)
export const lifeCategory = (slot: LifeSlot): LifeSlot =>
  slot==='earring2'?'earring1':slot==='ring2'?'ring1':slot==='artifact2'?'artifact1':slot
export const specialEffects = {
  'Gathering Time':' sec','Lumbering Axe Mastery':'','Fluid Collector Mastery':'','Hoe Mastery':'',
  'Pickaxe Mastery':'','Tanning Knife Mastery':'','Butcher Knife Mastery':'',
  'Horse Capture Rate':'%','Mount Skill EXP':'%',Durability:'',
  'Big Ship BreezySail Speed':'%','Max Big Ship Speed':'%',
  'Big Ship Auto-BreezySail Speed':'%','Max Big Ship Auto-sail Speed':'%',
  'Special Attack Evasion Rate':'%',
} as const
export type LifeEffect = Stat | keyof typeof specialEffects
export type LifeProfile = Partial<Record<LifeEffect,number|readonly number[]>>
export type LifeSet = 'Manos'|'Preonne'|'Loggia'|'Geranoa'
export interface LifeItem {
  key:string
  name:string
  slot: LifeSlot
  skill?: LifeSkill
  grade:number
  // Numeric keys identify bundled artwork. Other files are local item art.
  art:number|string
  id?:number
  max:number
  profile:LifeProfile
  popularity:number
  sets:LifeSet[]
}

export function lifeItemUrl(item:LifeItem){
  return typeof item.art==='number' ? gearItemUrl(item.art) : '/gear/life/'+item.art+'.webp'
}

export function lifeItemValues(item:LifeItem,level:number){
  const stats:Stats={}
  const effects:Record<string,number>={}
  for(const [key,curve] of Object.entries(item.profile)){
    const value=typeof curve==='number'?curve:curve[level]
    if(!value)continue
    if(statKeys.includes(key as Stat)) stats[key as Stat]=value
    else effects[key]=value
  }
  return {stats,effects}
}
export const lifeCatalog:LifeItem[]=[]
type Row=[name:string,grade:number,art:number|string,market:number,max:number,rank:number,profile:LifeProfile,sets?:LifeSet[]]

function register(slot:LifeSlot, skill:LifeSkill|undefined, items:Row[]){
  for(const [name,grade,art,market,max,popularity,profile,sets=[]] of items){
    // Several stones have the same display name at different rarities.
    const key=(skill?skill.toLowerCase()+'-':'')+name.toLowerCase().replaceAll("'",'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+grade
    // Preserve stored keys ending in -0. The white grade in the actual
    // item list, wheel and selection border is rarity 1.
    lifeCatalog.push({key,name,slot,skill,grade:grade||1,art,id:market||undefined,max,profile,popularity,sets})
  }
}

// The curves below come from selecting each visible enhancement level in the
// desktop life planner. Values include hidden evasion, split back out in the UI.
// Several unrelated items share an image but have different market IDs.
const blueMastery = [4,8,12,16,20,24,28,32,36,40,44,50,58,66,74,80,95,125,180,250,330] as const
const manosMastery = [5,10,15,20,25,30,35,40,45,50,55,60,70,80,90,100,120,160,220,300,400] as const
const loggiaMastery = [3,6,9,12,15,18,21,24,27,30,33,39,45,51,57,63,70,90,130,200,280] as const
const blueExp = [4,4,4,4,8,8,8,8,8,8,8,12,12,12,12,12,16,16,20,25,33] as const
const silverDP = [16,18,20,23,26,29] as const
const silverDR = [10,11,12,14,16,18] as const
const silverEva = [24,28,32,36,40,44] as const
const silverHiddenEva = [18,21,24,27,30,33] as const
const silverMovement = [1,1,2,2,3,4] as const
const loggiaExp = [3,3,3,3,6,6,6,6,6,6,6,9,9,9,9,9,12,12,15,20,28] as const
const manosExp = [5,5,5,5,10,10,10,10,10,10,10,15,15,15,15,15,20,20,25,30,40] as const
const basicMovement = [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,2,2,2,2] as const
const manosMovement = [1,1,1,1,1,1,2,2,2,2,2,2,2,2,2,2,3,3,3,3,3] as const
const silverExp = [0,10,15,20,25,40] as const
const productionSpeed = [-1,-1,-1,-1,-2,-2,-2,-2,-2,-2,-2,-3,-3,-3,-3,-3,-4,-4,-5,-5,-7] as const
const preonneExp = [8,8,8,10,10,10,12,12,12,12,12] as const
const fishingSpeed = [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,2,2,2,2,2] as const
const rodDurability = [50,55,60,65,70,75,80,85,90,95,100] as const
const silverStartingExp = [5,10,15,20,25,40] as const
const manosAccessoryExp = [2,4,6,8,10,12] as const
const geranoaExp = [1,2,3,4,5,6] as const
const loggiaAccessoryExp = [1,1,2,2,3,3] as const
const manosDP = [21,32,42,51,59,67,77,87,97,107,117,127,137,147,157,167,187,207,239,259,279] as const
const manosDR = [9,16,22,27,31,35,41,47,53,59,65,71,77,83,89,95,107,119,143,155,167] as const
const manosEva = [12,16,20,24,28,32,36,40,44,48,52,56,60,64,68,72,80,88,96,104,112] as const
const silverSpeed = [1,1,2,2,2,3] as const
const blueDP = [11,22,32,41,49,57,67,77,87,97,107,117,127,137,147,157,177,197,229,249,269] as const
const blueDR = [4,11,17,22,26,30,36,42,48,54,60,66,72,78,84,90,102,114,138,150,162] as const
const blueEva = [7,11,15,19,23,27,31,35,39,43,47,51,55,59,63,67,75,83,91,99,107] as const
const loggiaDP = [6,17,27,36,44,52,62,72,82,92,102,112,122,132,142,152,172,192,224,244,264] as const
const loggiaDR = [2,9,15,20,24,28,34,40,46,52,58,64,70,76,82,88,100,112,136,148,160] as const
const loggiaEva = [4,8,12,16,20,24,28,32,36,40,44,48,52,56,60,64,72,80,88,96,104] as const
const preonneLarge = [75,85,95,105,115,130,150,175,200,225,250] as const
const manosLarge = [15,30,50,75,105,150] as const
const geranoaLarge = [8,14,26,45,70,110] as const
const loggiaLarge = [5,10,18,28,40,60] as const
const preonneSmall = [65,70,80,90,100,110,125,150,175,200,225] as const
const manosSmall = [10,25,40,65,90,125] as const
const geranoaSmall = [6,12,22,36,55,95] as const
const loggiaSmall = [4,8,16,24,32,50] as const
const bigFish = [1,2,3,4,5,6,7,8,9,10,11] as const
const rareFish = [1,1,1,2,2,2,3,3,3,4,5] as const
const masterMatchlock = [1650,1950,2250,2550,2850,3150,3450,3750,4050,4350,4650] as const
const marniRifle = [1500,1785,2070,2355,2640,2925,3210,3495,3780,4065,4350] as const
const silverTime = [-1,-2,-3,-4,-5,-7] as const
const loggiaTime = [0,0,0,0,-1,-1,-1,-1,-1,-1,-1,-2,-2,-2,-2,-2,-3,-3,-3,-3,-4] as const

// Name, rarity, art, market ID (0 when unlisted), max stage, popularity order, effects, sets.

// prettier-ignore
register("alchemy_stone", undefined, [
  ["Shining Khan's Heart: Life", 6, "761850", 0, 0, 4, {fishing: 3, gather: 3, weight: 120, processRate: 25, gatherRate: 25, mastery: 25, alchemyTime: -2.5, cookTime: -2.5, lifeExp: 30}],
  ["Khan's Heart: Life", 5, 45514, 45514, 0, 0, {fishing: 2, gather: 2, weight: 70, processRate: 13, gatherRate: 12, mastery: 25, alchemyTime: -1.3, cookTime: -1.3}],
  ["Treant's Tear", 5, "721092", 0, 0, 1, {fishing: 2, gather: 2, weight: 50, processRate: 10, gatherRate: 10, alchemyTime: -1, cookTime: -1, lifeExp: 30}],
  ["Splendid Khan's Heart: Life", 5, "761849", 0, 0, 6, {fishing: 3, gather: 3, weight: 105, processRate: 20, gatherRate: 20, mastery: 25, alchemyTime: -2, cookTime: -2, lifeExp: 30}],
  ["Imperfect Alchemy Stone of Life", 4, "45268", 0, 0, 10, {fishing: 1, gather: 1, weight: 15, processRate: 5, gatherRate: 3, alchemyTime: -0.5, cookTime: -0.5}],
  ["Rough Alchemy Stone of Life", 4, "45272", 0, 0, 14, {fishing: 1, gather: 1, weight: 30, processRate: 7, gatherRate: 5, alchemyTime: -0.5, cookTime: -0.5}],
  ["Polished Alchemy Stone of Life", 4, "45276", 0, 0, 18, {fishing: 1, gather: 1, weight: 45, processRate: 9, gatherRate: 7, alchemyTime: -0.9, cookTime: -0.9}],
  ["Sturdy Alchemy Stone of Life", 4, 45280, 45280, 0, 5, {fishing: 2, gather: 2, weight: 60, processRate: 11, gatherRate: 10, alchemyTime: -1.1, cookTime: -1.1}],
  ["Sharp Alchemy Stone of Life", 4, 45284, 45284, 0, 25, {fishing: 2, gather: 2, weight: 75, processRate: 14, gatherRate: 13, alchemyTime: -1.4, cookTime: -1.4}],
  ["Resplendent Alchemy Stone of Life", 4, 45288, 45288, 0, 29, {fishing: 2, gather: 2, weight: 90, processRate: 17, gatherRate: 16, alchemyTime: -1.7, cookTime: -1.7}],
  ["Splendid Alchemy Stone of Life", 4, 45292, 45292, 0, 33, {fishing: 3, gather: 3, weight: 105, processRate: 20, gatherRate: 20, alchemyTime: -2, cookTime: -2}],
  ["Shining Alchemy Stone of Life", 4, 45296, 45296, 0, 37, {fishing: 3, gather: 3, weight: 120, processRate: 25, gatherRate: 25, alchemyTime: -2.5, cookTime: -2.5}],
  ["[Event] Stella's Spirit Stone (7 Days)", 4, "750472", 0, 0, 2, {fishing: 2, gather: 2, weight: 60, processRate: 11, gatherRate: 10, mastery: 100, alchemyTime: -1.1, cookTime: -1.1}],
  ["Resplendent Khan's Heart: Life", 4, "761848", 0, 0, 3, {fishing: 2, gather: 2, weight: 90, processRate: 16, gatherRate: 17, mastery: 25, alchemyTime: -1.7, cookTime: -1.7, lifeExp: 30}],
  ["Imperfect Alchemy Stone of Life", 3, "45267", 0, 0, 9, {fishing: 1, gather: 1, weight: 15, processRate: 5, alchemyTime: -0.5, cookTime: -0.5}],
  ["Rough Alchemy Stone of Life", 3, "45271", 0, 0, 13, {fishing: 1, gather: 1, weight: 30, processRate: 7, alchemyTime: -0.5, cookTime: -0.5}],
  ["Polished Alchemy Stone of Life", 3, "45275", 0, 0, 17, {fishing: 1, gather: 1, weight: 45, processRate: 9, alchemyTime: -0.9, cookTime: -0.9}],
  ["Sturdy Alchemy Stone of Life", 3, "45279", 0, 0, 21, {fishing: 2, gather: 2, weight: 60, processRate: 11, alchemyTime: -1.1, cookTime: -1.1}],
  ["Sharp Alchemy Stone of Life", 3, "45283", 0, 0, 24, {fishing: 2, gather: 2, weight: 75, processRate: 14, alchemyTime: -1.4, cookTime: -1.4}],
  ["Resplendent Alchemy Stone of Life", 3, "45287", 0, 0, 28, {fishing: 2, gather: 2, weight: 90, processRate: 17, alchemyTime: -1.7, cookTime: -1.7}],
  ["Splendid Alchemy Stone of Life", 3, "45291", 0, 0, 32, {fishing: 3, gather: 3, weight: 105, processRate: 20, alchemyTime: -2, cookTime: -2}],
  ["Shining Alchemy Stone of Life", 3, "45295", 0, 0, 36, {fishing: 3, gather: 3, weight: 120, processRate: 25, alchemyTime: -2.5, cookTime: -2.5}],
  ["Life Spirit Stone", 3, 45302, 45302, 0, 39, {fishing: 2, gather: 2, processRate: 11, gatherRate: 10, alchemyTime: -1.1, cookTime: -1.1}],
  ["Imperfect Alchemy Stone of Life", 2, "45266", 0, 0, 8, {weight: 15, processRate: 5, alchemyTime: -0.5, cookTime: -0.5}],
  ["Rough Alchemy Stone of Life", 2, "45270", 0, 0, 12, {weight: 30, processRate: 7, alchemyTime: -0.5, cookTime: -0.5}],
  ["Polished Alchemy Stone of Life", 2, "45274", 0, 0, 16, {weight: 45, processRate: 9, alchemyTime: -0.9, cookTime: -0.9}],
  ["Sturdy Alchemy Stone of Life", 2, "45278", 0, 0, 20, {weight: 60, processRate: 11, alchemyTime: -1.1, cookTime: -1.1}],
  ["Sharp Alchemy Stone of Life", 2, "45282", 0, 0, 23, {weight: 75, processRate: 14, alchemyTime: -1.4, cookTime: -1.4}],
  ["Resplendent Alchemy Stone of Life", 2, "45286", 0, 0, 27, {weight: 90, processRate: 17, alchemyTime: -1.7, cookTime: -1.7}],
  ["Splendid Alchemy Stone of Life", 2, "45290", 0, 0, 31, {weight: 105, processRate: 20, alchemyTime: -2, cookTime: -2}],
  ["Shining Alchemy Stone of Life", 2, "45294", 0, 0, 35, {weight: 120, processRate: 25, alchemyTime: -2.5, cookTime: -2.5}],
  ["Life Spirit Stone", 2, "45301", 0, 0, 38, {fishing: 2, gather: 2, processRate: 11, alchemyTime: -1.1, cookTime: -1.1}],
  ["Imperfect Alchemy Stone of Life", 0, 45265, 45265, 0, 7, {processRate: 5, alchemyTime: -0.5, cookTime: -0.5}],
  ["Rough Alchemy Stone of Life", 0, "45269", 0, 0, 11, {processRate: 7, alchemyTime: -0.5, cookTime: -0.5}],
  ["Polished Alchemy Stone of Life", 0, "45273", 0, 0, 15, {processRate: 9, alchemyTime: -0.9, cookTime: -0.9}],
  ["Sturdy Alchemy Stone of Life", 0, "45277", 0, 0, 19, {processRate: 11, alchemyTime: -1.1, cookTime: -1.1}],
  ["Sharp Alchemy Stone of Life", 0, "45281", 0, 0, 22, {processRate: 14, alchemyTime: -1.4, cookTime: -1.4}],
  ["Resplendent Alchemy Stone of Life", 0, "45285", 0, 0, 26, {processRate: 17, alchemyTime: -1.7, cookTime: -1.7}],
  ["Splendid Alchemy Stone of Life", 0, "45289", 0, 0, 30, {processRate: 20, alchemyTime: -2, cookTime: -2}],
  ["Shining Alchemy Stone of Life", 0, "45293", 0, 0, 34, {processRate: 25, alchemyTime: -2.5, cookTime: -2.5}],
])

// prettier-ignore
register("armor", "Gathering", [
  ["Manos Gatherer's Clothes", 5, "705010_1", 705517, 20, 0, {dp: manosDP, dr: manosDR, eva: manosEva, moveLevel: manosMovement, gatheringExp: manosExp, gatheringMastery: manosMastery}],
  ["Silver Embroidered Gatherer's Clothes", 3, 14048, 0, 5, 1, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, gather: silverSpeed, moveLevel: silverMovement, gatheringExp: silverExp}],
  ["Carta Gatherer's Clothes", 3, "705059", 705515, 20, 5, {dp: blueDP, dr: blueDR, eva: blueEva, moveLevel: basicMovement, gatheringExp: blueExp, gatheringMastery: blueMastery}],
  ["Loggia Gatherer's Clothes", 2, "705060", 705513, 20, 4, {dp: loggiaDP, dr: loggiaDR, eva: loggiaEva, moveLevel: basicMovement, gatheringExp: loggiaExp, gatheringMastery: loggiaMastery}],
  ["Skilled Gatherer's Uniform", 0, 14049, 0, 0, 2, {dp: 1, dr: 1, gather: 1, gatheringExp: 5}],
  ["Professional Gatherer's Uniform", 0, 14050, 0, 0, 3, {dp: 1, dr: 1, gather: 1, gatheringExp: 10}],
])

// prettier-ignore
register("artifact1", undefined, [
  ["Margahan's Artifact", 5, "933501", 933501, 0, 24, {processRate: 10, mountExp: 5, gatherRate: 3, mastery: 25, lifeExp: 15}],
  ["Sethra's Artifact - Life EXP", 4, 91000023, 0, 0, 3, {lifeExp: 3}],
  ["Sethra's Artifact - Life Skill Mastery", 4, 91000024, 0, 0, 0, {mastery: 7}],
  ["Sethra's Artifact - Gathering Item Drop Rate", 4, 91000025, 0, 0, 2, {gatherRate: 2}],
  ["Sethra's Artifact - Processing Success Rate", 4, 91000026, 0, 0, 9, {processRate: 5}],
  ["Sethra's Artifact - Mount EXP", 4, 91000027, 0, 0, 10, {mountExp: 3}],
  ["Sethra's Artifact - Gathering EXP", 4, 91000028, 0, 0, 11, {gatheringExp: 5}],
  ["Sethra's Artifact - Fishing EXP", 4, 91000029, 0, 0, 5, {fishingExp: 5}],
  ["Sethra's Artifact - Hunting EXP", 4, 91000030, 0, 0, 12, {huntingExp: 5}],
  ["Sethra's Artifact - Cooking EXP", 4, 91000031, 0, 0, 6, {cookingExp: 5}],
  ["Sethra's Artifact - Alchemy EXP", 4, 91000032, 0, 0, 13, {alchemyExp: 5}],
  ["Sethra's Artifact - Processing EXP", 4, 91000033, 0, 0, 14, {processingExp: 5}],
  ["Sethra's Artifact - Training EXP", 4, 91000034, 0, 0, 15, {trainingExp: 5}],
  ["Sethra's Artifact - Trading EXP", 4, 91000035, 0, 0, 16, {tradingExp: 5}],
  ["Sethra's Artifact - Farming EXP", 4, 91000036, 0, 0, 17, {farmingExp: 5}],
  ["Sethra's Artifact - Sailing EXP", 4, 91000037, 0, 0, 7, {sailingExp: 5}],
  ["Sethra's Artifact - Barter EXP", 4, 91000038, 0, 0, 8, {barterExp: 5}],
  ["Sethra's Artifact - Gathering Mastery", 4, 91000039, 0, 0, 4, {gatheringMastery: 10}],
  ["Sethra's Artifact - Fishing Mastery", 4, 91000040, 0, 0, 1, {fishingMastery: 10}],
  ["Sethra's Artifact - Hunting Mastery", 4, 91000041, 0, 0, 18, {huntingMastery: 10}],
  ["Sethra's Artifact - Cooking Mastery", 4, 91000042, 0, 0, 19, {cookingMastery: 10}],
  ["Sethra's Artifact - Alchemy Mastery", 4, 91000043, 0, 0, 20, {alchemyMastery: 10}],
  ["Sethra's Artifact - Processing Mastery", 4, 91000044, 0, 0, 21, {processingMastery: 10}],
  ["Sethra's Artifact - Training Mastery", 4, 91000045, 0, 0, 22, {trainingMastery: 10}],
  ["Sethra's Artifact - Sailing Mastery", 4, 91000046, 0, 0, 23, {sailingMastery: 10}],
])

// prettier-ignore
register("back", undefined, [
  ["Lil' Otter Fishing Carrier", 5, "830150_3", 0, 0, 0, {durabilityResist: 10, fishingExp: 20, fishingMastery: 100}],
  ["Lil' Papu Cookchemy Carrier", 5, "830349_5", 0, 0, 1, {alchemyExp: 20, cookingExp: 20, alchemyMastery: 100, cookingMastery: 100, alchemyTime: -1, cookTime: -1}],
])

// prettier-ignore
register("belt", undefined, [
  ["Preonne Belt", 6, 705536, 705536, 10, 0, {weight: [140,150,160,170,175,180,185,190,200,210,220], mastery: preonneLarge, lifeExp: preonneExp}, ["Manos","Preonne"]],
  ["Floramos Belt", 5, "697208", 0, 0, 1, {weight: 140, mastery: 75}, ["Manos"]],
  ["Manos Belt", 5, "705004", 705512, 5, 3, {weight: [50,80,110,140,170,200], mastery: manosLarge}, ["Manos"]],
  ["Geranoa Belt", 3, "705085", 705508, 5, 4, {weight: [50,65,80,100,120,150], mastery: geranoaLarge}, ["Geranoa"]],
  ["Loggia Belt", 2, "705131", 705504, 5, 2, {weight: [30,40,55,70,90,120], mastery: loggiaLarge}, ["Loggia"]],
])

// prettier-ignore
register("book", undefined, [
  ["Caphras - Journal of Nature", 5, "12810", 0, 0, 0, {lifeExp: 10}],
])

// prettier-ignore
register("butcherknife", "Gathering", [
  ["Manos Butcher Knife", 5, 16487, 16487, 20, 0, {gatherRate: 30, "Butcher Knife Mastery": manosMastery, "Gathering Time": 11}],
  ["Dostter Steel Butcher Knife", 3, 720511, 720511, 20, 1, {gatherRate: 30, "Butcher Knife Mastery": blueMastery, "Gathering Time": 11}],
  ["Loggia Butcher Knife", 2, 720511, 720523, 20, 2, {gatherRate: 30, "Butcher Knife Mastery": loggiaMastery, "Gathering Time": 11}],
])

// prettier-ignore
register("earring1", undefined, [
  ["Preonne Earring", 6, 705534, 705534, 10, 0, {mastery: preonneSmall, lifeExp: preonneExp}, ["Manos","Preonne"]],
  ["Floramos Earring", 5, "697206", 0, 0, 1, {mastery: 65, lifeExp: 8}, ["Manos"]],
  ["Manos Earring", 5, "705002", 705510, 5, 2, {mastery: manosSmall, lifeExp: manosAccessoryExp}, ["Manos"]],
  ["Geranoa Earring", 3, "705083", 705506, 5, 4, {mastery: geranoaSmall, lifeExp: geranoaExp}, ["Geranoa"]],
  ["Loggia Earring", 2, "705129", 705502, 5, 3, {mastery: loggiaSmall, lifeExp: loggiaAccessoryExp}, ["Loggia"]],
])

// prettier-ignore
register("fluidcollector", "Gathering", [
  ["Manos Fluid Collector", 5, 16482, 16482, 20, 0, {gatherRate: 30, "Fluid Collector Mastery": manosMastery, "Gathering Time": 11}],
  ["Dostter Steel Fluid Collector", 3, 720509, 720509, 20, 1, {gatherRate: 30, "Fluid Collector Mastery": blueMastery, "Gathering Time": 11}],
  ["Loggia Fluid Collector", 2, 720509, 720521, 20, 2, {gatherRate: 30, "Fluid Collector Mastery": loggiaMastery, "Gathering Time": 11}],
])

// prettier-ignore
register("hoe", "Gathering", [
  ["Manos Hoe", 5, 16479, 16479, 20, 0, {gatherRate: 30, "Hoe Mastery": manosMastery, "Gathering Time": -11}],
  ["Dostter Steel Hoe", 3, 16540, 16540, 20, 1, {gatherRate: 30, "Hoe Mastery": blueMastery, "Gathering Time": -11}],
  ["Loggia Hoe", 2, 16540, 720519, 20, 2, {gatherRate: 30, "Hoe Mastery": loggiaMastery, "Gathering Time": -11}],
])

// prettier-ignore
register("lumberingaxe", "Gathering", [
  ["Manos Lumbering Axe", 5, 16481, 16481, 20, 0, {gatherRate: 30, "Lumbering Axe Mastery": manosMastery, "Gathering Time": 11}],
  ["Dostter Steel Lumbering Axe", 3, 720508, 720508, 20, 1, {gatherRate: 30, "Lumbering Axe Mastery": blueMastery, "Gathering Time": 11}],
  ["Loggia Lumbering Axe", 2, 720508, 720520, 20, 2, {gatherRate: 30, "Lumbering Axe Mastery": loggiaMastery, "Gathering Time": 11}],
])

// prettier-ignore
register("necklace", undefined, [
  ["Preonne Necklace", 6, 705533, 705533, 10, 0, {mastery: preonneLarge, lifeExp: preonneExp}, ["Manos","Preonne"]],
  ["Floramos Necklace", 5, "697205", 0, 0, 1, {mastery: 75, lifeExp: 8}, ["Manos"]],
  ["Manos Necklace", 5, "705001", 705509, 5, 3, {mastery: manosLarge, lifeExp: manosAccessoryExp}, ["Manos"]],
  ["Geranoa Necklace", 3, "705082", 705505, 5, 4, {mastery: geranoaLarge, lifeExp: geranoaExp}, ["Geranoa"]],
  ["Loggia Necklace", 2, "705128", 705501, 5, 2, {mastery: loggiaLarge, lifeExp: loggiaAccessoryExp}, ["Loggia"]],
])

// prettier-ignore
register("orb", undefined, [
  ["Evergreen Orb", 5, 933601, 933601, 15, 0, {lifeExp: [4,8,12,16,20,24,30,36,42,48,55,62,69,76,83,90]}],
])

// prettier-ignore
register("outfit_armor", undefined, [
  ["Professional Sailor's Clothes (Costume)", 5, "14029", 0, 0, 9, {lucky: 1, sailingExp: 10}],
  ["Alchemist's Clothes (Costume)", 5, "14001", 0, 0, 4, {alchemyExp: 10}],
  ["Craftsman's Clothes (Costume)", 5, "14004", 0, 0, 10, {processingExp: 10}],
  ["Cook's Clothes (Costume)", 5, "14007", 0, 0, 2, {cookingExp: 10}],
  ["Trainer's Clothes (Costume)", 5, "14010", 0, 0, 1, {"Horse Capture Rate": 15, mountExp: 15, "Mount Skill EXP": 15, trainingExp: 10}],
  ["Hunter's Clothes (Costume)", 5, 14013, 0, 0, 0, {fall: -50, vision: 10, huntingExp: 10}],
  ["Professional Trader's Clothes (Costume)", 5, "14018", 0, 0, 11, {lucky: 1, tradingExp: 10}],
  ["Professional Gatherer's Uniform (Costume)", 5, 14050, 0, 0, 6, {gather: 1, gatheringExp: 10}],
  ["Professional Fisher's Uniform (Costume)", 5, "14071", 0, 0, 7, {fishing: 1, fishingExp: 10}],
  ["Farmer's Clothes (Costume)", 5, "14072", 0, 0, 13, {gather: 1, farmingExp: 10}],
  ["Venecil Dress", 5, "20127", 0, 0, 3, {processRate: 3}],
  ["[Dark Knight] Venia Riding Attire", 5, "20110", 0, 0, 12, {mountExp: 20}],
  ["Canape Clothes", 5, "22228", 0, 0, 8, {amity: 10, deathResist: 10, combatExp: 10, cookingExp: 15, skillExp: 10, cookTime: -2}],
  ["Pavilla Clothes", 5, "410024", 0, 0, 5, {alchemyExp: 15, alchemyTime: -2}],
])

// prettier-ignore
register("pickaxe", "Gathering", [
  ["Manos Pickaxe", 5, 16847, 16847, 20, 0, {gatherRate: 30, "Pickaxe Mastery": manosMastery, "Gathering Time": 11}],
  ["Dostter Steel Pickaxe", 3, 720512, 720512, 20, 1, {gatherRate: 30, "Pickaxe Mastery": blueMastery, "Gathering Time": 11}],
  ["Loggia Pickaxe", 2, 720512, 720524, 20, 2, {gatherRate: 30, "Pickaxe Mastery": loggiaMastery, "Gathering Time": 11}],
])

// prettier-ignore
register("ring1", undefined, [
  ["Preonne Ring", 6, 705535, 705535, 10, 0, {mastery: preonneSmall, lifeExp: preonneExp}, ["Manos","Preonne"]],
  ["Floramos Ring", 5, "697207", 0, 0, 1, {mastery: 65, lifeExp: 8}, ["Manos"]],
  ["Manos Ring", 5, "705003", 705511, 5, 3, {mastery: manosSmall, lifeExp: manosAccessoryExp}, ["Manos"]],
  ["Geranoa Ring", 3, "705084", 705507, 5, 4, {mastery: geranoaSmall, lifeExp: geranoaExp}, ["Geranoa"]],
  ["Loggia Ring", 2, "705130", 705503, 5, 2, {mastery: loggiaSmall, lifeExp: loggiaAccessoryExp}, ["Loggia"]],
])

// prettier-ignore
register("tanningknife", "Gathering", [
  ["Manos Tanning Knife", 5, 16486, 16486, 20, 0, {gatherRate: 30, "Tanning Knife Mastery": manosMastery, "Gathering Time": 11}],
  ["Dostter Steel Tanning Knife", 3, 720510, 720510, 20, 1, {gatherRate: 30, "Tanning Knife Mastery": blueMastery, "Gathering Time": 11}],
  ["Loggia Tanning Knife", 2, 720510, 720522, 20, 2, {gatherRate: 30, "Tanning Knife Mastery": loggiaMastery, "Gathering Time": 11}],
])

// prettier-ignore
register("armor", "Fishing", [
  ["Manos Fisher's Clothes", 5, 705052, 705052, 20, 0, {fishing: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,2,3,3], moveLevel: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,2,3,3,3], fishingExp: manosExp, fishingMastery: manosMastery}],
  ["Silver Embroidered Fisher's Clothes", 3, 14069, 0, 5, 2, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, fishing: silverSpeed, moveLevel: silverMovement, fishingExp: silverExp}],
  ["Crio Fisher's Clothes", 3, 705074, 705074, 20, 1, {fishing: fishingSpeed, moveLevel: fishingSpeed, fishingExp: blueExp, fishingMastery: blueMastery}],
  ["Gorgath Alchemist's Clothes", 3, 705081, 705081, 20, 5, {fishingExp: blueExp, alchemyMastery: blueMastery, alchemyTime: productionSpeed}],
  ["Loggia Fisher's Clothes", 2, 705074, 705107, 20, 6, {fishing: fishingSpeed, moveLevel: fishingSpeed, fishingExp: loggiaExp, fishingMastery: loggiaMastery}],
  ["Skilled Fisher's Uniform", 0, "14070", 0, 0, 3, {dp: 1, dr: 1, fishing: 1, fishingExp: 5}],
  ["Professional Fisher's Uniform", 0, "14071", 0, 0, 4, {dp: 1, dr: 1, fishing: 1, fishingExp: 10}],
])

// prettier-ignore
register("fishingchair", "Fishing", [
  ["Manos Fishing Chair", 5, 705539, 705539, 20, 3, {autoFish: -10, fishingExp: 30, fishingMastery: manosMastery}],
  ["Crio Fisher's Chair", 3, 705538, 705538, 20, 2, {autoFish: -7, fishingExp: 20, fishingMastery: blueMastery}],
  ["Crio's Fishing Chair (3 Days)", 2, "12831", 0, 0, 0, {fishingMastery: 100}],
  ["Loggia Fishing Chair", 2, 705537, 705537, 20, 1, {autoFish: -5, fishingExp: 10, fishingMastery: loggiaMastery}],
])

// prettier-ignore
register("fishingrod", "Fishing", [
  ["Terrmian Fishing Rod", 5, "16441", 0, 0, 12, {fishing: 5, Durability: 150, fishRate: 15, rareFish: 10}],
  ["Grandpa Cron's Fishing Rod", 5, "760976", 0, 0, 0, {fishingMastery: 100}],
  ["Cool Wind Fishing Rod", 5, "767187", 0, 0, 14, {autoFish: -80, Durability: 1000, fishRate: 11, rareFish: 5, fishingMastery: 100}],
  ["Dreamy Starlight Fishing Rod (30 Days)", 5, "767277", 0, 0, 15, {autoFish: -80, Durability: 2000, fishRate: 11, rareFish: 5, fishingMastery: 100}],
  ["Crio's Miraculous Fishing Rod", 5, "760976", 0, 0, 16, {autoFish: -80, Durability: 2000, fishRate: 11, rareFish: 5, fishingMastery: 100}],
  ["Golden Fishing Rod", 4, 16152, 16152, 0, 5, {fishing: 3, Durability: 100}],
  ["Triple-Float Fishing Rod", 4, 16152, 16153, 0, 6, {Durability: 30, fishRate: 5, rareFish: 2}],
  ["Fughar's Fishing Rod", 4, 16162, 0, 0, 17, {fishing: 2, Durability: 150}],
  ["Steel Fishing Rod", 3, 16151, 16151, 0, 4, {fishing: 2, Durability: 65}],
  ["Balenos Fishing Rod", 3, 16162, 16162, 10, 7, {autoFish: [-10,-11,-12,-13,-14,-15,-16,-18,-20,-22,-25], Durability: rodDurability}],
  ["Epheria Fishing Rod", 3, 16163, 16163, 10, 8, {Durability: [50,60,70,80,90,100,110,120,130,140,150]}],
  ["Calpheon Fishing Rod", 3, 16164, 16164, 10, 9, {Durability: 50, fishRate: bigFish}],
  ["Mediah Fishing Rod", 3, 16165, 16165, 10, 10, {Durability: 50, rareFish: rareFish}],
  ["Florin Fishing Rod", 3, "16166", 0, 10, 11, {Durability: 50}],
  ["Thick Fishing Rod", 2, 16147, 16147, 0, 2, {fishing: 1, Durability: 40}],
  ["Adventurer's Fishing Rod", 2, "16150", 0, 0, 13, {fishing: 5, autoFish: -10, Durability: 100}],
  ["Fishing Rod", 0, "16141", 0, 0, 1, {Durability: 30}],
  ["Old Fishing Rod", 0, "16150", 0, 0, 3, {Durability: 10}],
])

// prettier-ignore
register("float", "Fishing", [
  ["Ash Tree Float", 3, 16167, 16167, 10, 0, {Durability: rodDurability, fishRate: bigFish}],
  ["Maple Float", 3, 16168, 16168, 10, 1, {Durability: rodDurability, rareFish: rareFish}],
  ["Cedar Float", 3, "16169", 0, 10, 2, {Durability: rodDurability}],
  ["Palm tree Float", 3, "16170", 0, 0, 3, {Durability: 70, rareFish: 5}],
])

// prettier-ignore
register("armor", "Hunting", [
  ["Manos Hunter's Clothes", 5, 705022, 705022, 20, 0, {dp: manosDP, dr: manosDR, eva: manosEva, moveLevel: manosMovement, huntingExp: manosExp, huntingMastery: manosMastery}],
  ["Robeau Hunter's Clothes", 3, 705076, 705076, 20, 2, {dp: blueDP, dr: blueDR, eva: blueEva, moveLevel: basicMovement, huntingExp: blueExp, huntingMastery: blueMastery}],
  ["Loggia Hunter's Clothes", 2, 705076, 705109, 20, 3, {dp: loggiaDP, dr: loggiaDR, eva: loggiaEva, moveLevel: basicMovement, huntingExp: loggiaExp, huntingMastery: loggiaMastery}],
  ["Hunter's Clothes", 0, 14013, 0, 0, 1, {dp: 1, dr: 1, fall: -50, vision: 10, huntingExp: 10}],
])

// prettier-ignore
register("huntingbag", "Hunting", [
  ["Manos Hunting Bag", 5, 705542, 705542, 20, 2, {weight: 100, huntingExp: 30, huntingMastery: manosMastery}],
  ["Robeau Hunting Bag", 3, 705541, 705541, 20, 1, {weight: 50, huntingExp: 20, huntingMastery: blueMastery}],
  ["Loggia Hunting Bag", 2, 705540, 705540, 20, 0, {weight: 30, cookingExp: 10, huntingMastery: loggiaMastery}],
])

// prettier-ignore
register("knot", "Hunting", [
  ["Bear Necessities Knot", 5, "860358", 0, 0, 0, {huntingExp: 30}],
])

// prettier-ignore
register("matchlock", "Hunting", [
  ["[Hunting] Master Matchlock", 4, 16157, 56220, 10, 0, {huntingDamage: masterMatchlock}],
  ["Vahmalkea Matchlock", 4, "56230", 0, 0, 8, {dp: 30, dr: 30}],
  ["[Hunting] Gauche Master Matchlock", 4, 16157, 0, 10, 9, {huntingDamage: masterMatchlock}],
  ["[Hunting] Artisan Matchlock", 3, 16157, 16161, 10, 1, {huntingDamage: [1350,1620,1890,2160,2430,2700,2970,3240,3510,3780,4050]}],
  ["Verti Matchlock", 3, "43962", 0, 0, 6, {huntingDamage: 3600}],
  ["[Hunting] Skilled Matchlock", 2, 16157, 16159, 10, 4, {huntingDamage: [1050,1260,1470,1680,1890,2100,2310,2520,2730,2940,3150]}],
  ["[Hunting] Professional Matchlock", 2, 16157, 16160, 10, 5, {huntingDamage: [1200,1440,1680,1920,2160,2400,2640,2880,3120,3360,3600]}],
  ["Lando's Matchlock", 2, 16157, 0, 0, 10, {huntingDamage: 750}],
  ["Adventurer's Matchlock", 2, 16157, 0, 0, 11, {huntingDamage: 750}],
  ["[Hunting] Beginner Matchlock", 0, 16157, 16157, 10, 2, {huntingDamage: [750,900,1050,1200,1350,1500,1650,1800,1950,2100,2250]}],
  ["[Hunting] Apprentice Matchlock", 0, 16157, 16158, 10, 3, {huntingDamage: [900,1080,1260,1440,1620,1800,1980,2160,2340,2520,2700]}],
  ["Delphe Knight Matchlock", 0, "16142", 0, 0, 7, {}],
])

// prettier-ignore
register("sniperrifle", "Hunting", [
  ["[Hunting] Marni Sniper Rifle", 4, 56519, 56519, 10, 0, {huntingDamage: marniRifle}],
  ["[Hunting] Gauche Marni Sniper Rifle", 4, 56519, 0, 10, 1, {huntingDamage: marniRifle}],
])

// prettier-ignore
register("armor", "Cooking", [
  ["Manos Cook's Clothes", 5, 705037, 705037, 20, 0, {moveLevel: manosMovement, cookingExp: manosExp, cookingMastery: manosMastery, cookTime: productionSpeed}],
  ["Silver Embroidered Cook's Clothes", 3, "14007", 0, 5, 2, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, moveLevel: silverMovement, cookingExp: silverExp, cookTime: silverTime}],
  ["Roroju Cook's Clothes", 3, 705086, 705086, 20, 3, {moveLevel: manosMovement, cookingExp: blueExp, cookingMastery: blueMastery, cookTime: productionSpeed}],
  ["Loggia Cook's Clothes", 2, 705086, 705119, 20, 4, {moveLevel: manosMovement, cookingExp: loggiaExp, cookingMastery: loggiaMastery, cookTime: loggiaTime}],
  ["Cook's Clothes", 0, "14007", 0, 0, 1, {dp: 1, dr: 1, cookingExp: 10}],
])

// prettier-ignore
register("knot", "Cooking", [
  ["Canape Knot", 5, "860362", 0, 0, 0, {cookingExp: 15, cookTime: -2}],
])

// prettier-ignore
register("ladle", "Cooking", [
  ["Manos Ladle", 5, 705545, 705545, 20, 2, {weight: 100, cookingExp: 30, cookingMastery: manosMastery, cookTime: -1}],
  ["Roroju Ladle", 3, 705544, 705544, 20, 1, {weight: 50, cookingExp: 20, cookingMastery: blueMastery, cookTime: -0.7}],
  ["Loggia Ladle", 2, 705543, 705543, 20, 0, {weight: 30, cookingExp: 10, cookingMastery: loggiaMastery, cookTime: -0.4}],
])

// prettier-ignore
register("armor", "Alchemy", [
  ["Manos Alchemist's Clothes", 5, 705047, 705047, 20, 0, {alchemyExp: manosExp, alchemyMastery: manosMastery, alchemyTime: productionSpeed}],
  ["Silver Embroidered Alchemist's Clothes", 3, "14001", 0, 5, 2, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, moveLevel: silverMovement, alchemyExp: silverExp, alchemyTime: silverTime}],
  ["Gorgath Alchemist's Clothes", 3, 705081, 705081, 20, 3, {fishingExp: blueExp, alchemyMastery: blueMastery, alchemyTime: productionSpeed}],
  ["Loggia Alchemist's Clothes", 2, 705081, 705114, 20, 4, {alchemyExp: loggiaExp, alchemyMastery: loggiaMastery, alchemyTime: loggiaTime}],
  ["Alchemist's Clothes", 0, "14001", 0, 0, 1, {dp: 1, dr: 1, alchemyExp: 10}],
])

// prettier-ignore
register("flask", "Alchemy", [
  ["Manos Flask", 5, 705548, 705548, 20, 2, {weight: 100, alchemyExp: 30, alchemyMastery: manosMastery, alchemyTime: -1}],
  ["Gorgath Flask", 3, 705547, 705547, 20, 1, {weight: 50, alchemyExp: 20, alchemyMastery: blueMastery, alchemyTime: -0.7}],
  ["Loggia Flask", 2, 705546, 705546, 20, 0, {weight: 30, alchemyExp: 10, alchemyMastery: loggiaMastery, alchemyTime: -0.4}],
])

// prettier-ignore
register("knot", "Alchemy", [
  ["Pavilla Knot", 5, "860360", 0, 0, 0, {alchemyExp: 15, alchemyTime: -2}],
])

// prettier-ignore
register("armor", "Processing", [
  ["Manos Craftsman's Clothes", 5, "14082", 705518, 20, 0, {processRate: manosExp, processingExp: manosExp, processingMastery: manosMastery}],
  ["Silver Embroidered Craftsman's Clothes", 3, "14004", 0, 5, 2, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, moveLevel: silverMovement, processRate: [6,12,16,22,28,40], processingExp: silverStartingExp}],
  ["Carta Craftsman's Clothes", 3, "705073", 705516, 20, 4, {processRate: blueExp, processingExp: blueExp, processingMastery: blueMastery}],
  ["Loggia Craftsman's Clothes", 2, "705069", 705514, 20, 3, {processRate: loggiaExp, processingExp: loggiaExp, processingMastery: loggiaMastery}],
  ["Craftsman's Clothes", 0, "14004", 0, 0, 1, {dp: 1, dr: 1, processingExp: 10}],
])

// prettier-ignore
register("knot", "Processing", [
  ["Venecil (Karki) Knot", 5, "860361", 0, 0, 0, {processRate: 3}],
])

// prettier-ignore
register("processingstone", "Processing", [
  ["Manos Processing Stone", 5, 768086, 768086, 20, 0, {processingMastery: manosMastery}],
  ["Techthon Processing Stone", 3, 768087, 768087, 20, 1, {processingMastery: blueMastery}],
  ["Loggia Processing Stone", 2, 768088, 768088, 20, 2, {processingMastery: loggiaMastery}],
])

// prettier-ignore
register("armor", "Training", [
  ["Manos Trainer's Clothes", 5, "705015_1", 705015, 20, 0, {moveLevel: manosMovement, mountExp: manosExp, trainingExp: manosExp, trainingMastery: manosMastery}],
  ["Silver Embroidered Trainer's Clothes", 3, "14010", 0, 5, 2, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, moveLevel: silverMovement, mountExp: silverStartingExp}],
  ["Fine Horse Trainer's Clothes", 3, "14027", 0, 5, 3, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, moveLevel: silverMovement, mountExp: [7,13,19,25,31,40]}],
  ["Izaro Trainer's Clothes", 3, 705153, 705153, 20, 5, {moveLevel: basicMovement, "Mount Skill EXP": blueExp, trainingExp: blueExp, trainingMastery: blueMastery}],
  ["Loggia Trainer's Clothes", 2, 705148, 705148, 20, 4, {moveLevel: basicMovement, "Mount Skill EXP": loggiaExp, trainingExp: loggiaExp, trainingMastery: loggiaMastery}],
  ["Trainer's Clothes", 0, "14010", 0, 0, 1, {dp: 1, dr: 1, "Horse Capture Rate": 15, mountExp: 15, skillExp: 15, trainingExp: 10}],
])

// prettier-ignore
register("knot", "Training", [
  ["Venia Knot", 5, "860363", 0, 0, 0, {mountExp: 50}],
])

// prettier-ignore
register("ridingcrop", "Training", [
  ["Manos Riding Crop", 5, 705156, 705156, 20, 2, {trainingMastery: manosMastery}],
  ["Izaro Riding Crop", 3, 705155, 705155, 20, 1, {trainingMastery: blueMastery}],
  ["Loggia Riding Crop", 2, 705154, 705154, 20, 0, {trainingMastery: loggiaMastery}],
])

// prettier-ignore
register("armor", "Trading", [
  ["Professional Trader's Clothes", 3, "14018", 0, 0, 1, {dp: 1, dr: 1, lucky: 1, tradingExp: 10}],
  ["Silver Embroidered Trader's Clothes", 3, 14016, 14021, 5, 2, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, moveLevel: silverMovement, weight: [100,150,200,250,300,400], tradingExp: silverExp}],
  ["Skilled Trader's Clothes", 2, "14017", 0, 0, 0, {dp: 1, dr: 1, lucky: 1, tradingExp: 5}],
])

// prettier-ignore
register("armor", "Farming", [
  ["Silver Embroidered Farmer's Clothes", 3, 14028, 14028, 5, 0, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, moveLevel: silverMovement, farmingExp: silverStartingExp}],
  ["Farmer's Clothes", 0, "14072", 0, 0, 1, {dp: 1, dr: 1, gather: 1, farmingExp: 10}],
])

// prettier-ignore
register("knot", "Farming", [
  ["Agris Knot", 5, "860359", 0, 0, 0, {farmingExp: 30}],
])

// prettier-ignore
register("armor", "Sailing", [
  ["Manos Sailor's Clothes", 5, 705032, 705032, 20, 0, {moveLevel: manosMovement, sailingExp: 6, sailingMastery: manosMastery}],
  ["Silver Embroidered Sailor's Clothes", 3, "14029", 0, 5, 1, {dp: silverDP, dr: silverDR, eva: silverEva, hiddenEva: silverHiddenEva, moveLevel: silverMovement, sailingExp: silverStartingExp, mermaid: [1,2,2,2,2,1]}],
  ["Srulk Sailor's Clothes", 3, 705075, 705075, 20, 5, {moveLevel: basicMovement, sailingExp: blueExp, sailingMastery: blueMastery}],
  ["Loggia Sailor's Clothes", 2, 705075, 705108, 20, 6, {moveLevel: basicMovement, sailingExp: loggiaExp, sailingMastery: loggiaMastery}],
  ["Apprentice Sailor's Clothes", 0, "14029", 0, 0, 2, {dp: 1, dr: 1, sailingExp: 10}],
  ["Skilled Sailor's Clothes", 0, "14029", 0, 0, 3, {dp: 1, dr: 1, sailingExp: 10, mermaid: 1}],
  ["Professional Sailor's Clothes", 0, "14029", 0, 0, 4, {dp: 1, dr: 1, sailingExp: 10, mermaid: 2}],
])

// prettier-ignore
register("sailinglog", "Sailing", [
  ["Manos Sailing Log", 5, 760943, 760943, 20, 2, {"Big Ship BreezySail Speed": 15, "Max Big Ship Speed": 15, "Big Ship Auto-BreezySail Speed": 15, "Max Big Ship Auto-sail Speed": 15, sailingExp: 10, sailingMastery: manosMastery}],
  ["Srulk Sailing Log", 3, 760943, 760942, 20, 1, {"Big Ship BreezySail Speed": 15, "Max Big Ship Speed": 15, "Big Ship Auto-BreezySail Speed": 15, "Max Big Ship Auto-sail Speed": 15, sailingExp: 10, sailingMastery: blueMastery}],
  ["Loggia Sailing Log", 2, 760943, 760941, 20, 0, {"Big Ship BreezySail Speed": 15, "Max Big Ship Speed": 15, "Big Ship Auto-BreezySail Speed": 15, "Max Big Ship Auto-sail Speed": 15, sailingExp: 10, sailingMastery: loggiaMastery}],
])

export const lifeItemByKey = new Map(lifeCatalog.map(item=>[item.key,item]))
export const lifeOrb = lifeCatalog.find(item=>item.slot==='orb')!
export const khanVariants = lifeCatalog.filter(item=>item.name.includes("Khan's Heart")).sort((a,b)=>Number(a.profile.weight)-Number(b.profile.weight))
export const isLifeFit = (item:LifeItem, slot:LifeSlot, skill:LifeSkill) =>
  lifeCategory(slot)===item.slot && (!item.skill || item.skill===skill)
export function lifeOptions(slot:LifeSlot, skill:LifeSkill, sort='rarity') {
  const list=lifeCatalog.filter(item=>isLifeFit(item,slot,skill))
  if (sort==='sorting') list.sort((a,b)=>a.popularity-b.popularity)
  // Silver Embroidered and Fine Horse Trainer clothes have hidden evasion.
  if (sort==='ev') list.sort((a,b)=>Number(!!b.profile.hiddenEva)-Number(!!a.profile.hiddenEva))
  return list
}
