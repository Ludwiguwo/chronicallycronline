import { add, type Stats } from './stats'
import {
  canUseCup,
  canonicalPiece,
  pieceByKey,
  slotNames,
  slotType,
  type Equipment,
  type Piece,
  type Slot,
} from './equipment'

export interface Crystal {
  id: number
  name: string
  group: string
  stats: Stats
  max: number
  /** Other tooltip effects outside the shared stat model. */
  detail?: string
}
// Bound crystals share base image numbers with unrelated tradeable items.
// The reserved art range is only for ItemIcon. Never ask the market for it.
export const crystalArtwork: Record<number, string> = {
  [-44]: '00015276_1',
  [-45]: '00015277_1',
  [-46]: '00015278_1',
  [-18]: '00045005_2',
  [-19]: '00045004_2',
  [-20]: '00015661_2',
  [-21]: '00015712_8',
  [-22]: '00015852_5',
  [-23]: '00015718_3',
  [-24]: '00015851_3',
  [-25]: '00015240_2',
  [-26]: '00015241_2',
  [-27]: '00015245_2',
  [-28]: '00015239_2',
  [-29]: '00015242_2',
  [-30]: '00015228_2',
  [-31]: '00015246_2',
  [-32]: '00015236_2',
  [-33]: '00015229_2',
  [-34]: '00015230_2',
  [-35]: '00015231_2',
  [-36]: '00015232_2',
  [-37]: '00015233_2',
  [-38]: '00015234_2',
  [-39]: '00015235_2',
  [-40]: '00015237_2',
  [-41]: '00015238_2',
  [-42]: '00015243_2',
  [-43]: '00015244_2',
  [-10]: '00015286_1',
  [-14]: '00015294_1',
  [-11]: '00015290_1',
  [-15]: '00015295_1',
  [-12]: '00015287_1',
  [-16]: '00015296_1',
  [-13]: '00015291_1',
  [-17]: '00015297_1',
  [-1]: '00015637_11',
  [-2]: '00015652_11',
  [-3]: '00045013_11',
  [-4]: '00015281_1',
  [-5]: '00015282_1',
  [-6]: '00015283_1',
  [-7]: '00015284_1',
  [-8]: '00015285_1',
}
export const crystalIconId = (id: number) => (id < 0 && crystalArtwork[id] ? 90_000_000 + Math.abs(id) : id)
export type Unlocks = { quest: number; heart: 0 | 1 | 2; outfit: boolean; numberedDawn?: true }
export const dawnSlots: Slot[] = ['necklace', 'belt', 'ring1', 'ring2', 'ear1', 'ear2']
export const crystalCount = 17 + dawnSlots.length
// Socket indices in saves are stable. The full editor and the small wheel
// share the displayed columns and rows, including the two upper Heart slots.
export const crystalPositions = [
  [14, 1, 1],
  [0, 3, 1],
  [15, 5, 1],
  [1, 2, 2],
  [2, 3, 2],
  [3, 4, 2],
  [4, 1, 3],
  [5, 2, 3],
  [16, 3, 3],
  [6, 4, 3],
  [7, 5, 3],
  [8, 2, 4],
  [9, 3, 4],
  [10, 4, 4],
  [12, 1, 5],
  [11, 3, 5],
  [13, 5, 5],
] as const
// The hover list follows the builder’s numbered slots (1–17, 30–35).
export const crystalOrder = [
  14,
  15,
  0,
  1,
  2,
  3,
  4,
  5,
  11,
  6,
  7,
  8,
  9,
  10,
  16,
  12,
  13,
  ...dawnSlots.map((_, i) => i + 17),
]
// Positive IDs matched by exact name against the local market directory.
// Distinguish single-speed effects from combined attack/casting speed bonuses.
// prettier-ignore
const additionalCrystals: Crystal[] = [
  {"id":-18,"name":"Magic Crystal of Infinity - Counter Attack","group":"Special attack","stats":{"counterAttack":10},"max":2},
  {"id":-19,"name":"Magic Crystal of Infinity - Speed Attack","group":"Special attack","stats":{"speedAttack":10},"max":2},
  {"id":-20,"name":"Spirit Crystal","group":"Spirit","stats":{"hp":50,"ap":3},"max":2},
  {"id":-21,"name":"Ancient Magic Crystal of Nature - Sturdiness","group":"Resistance I","stats":{"resistGrapple":25},"max":2},
  {"id":-22,"name":"Kydict's Crystal - Giant","group":"Resistance","stats":{"dr":2,"hp":100,"resistStun":10},"max":2},
  {"id":-23,"name":"Resplendent Kydict's Crystal - Adventure","group":"Unlimited","stats":{"hp":50,"hpRegen":5,"combatExp":20,"skillExp":10},"max":17},
  {"id":-24,"name":"Kydict's Crystal - Adventure","group":"Unlimited","stats":{"hp":50,"hpRegen":5,"combatExp":10},"max":17},
  {"id":-25,"name":"Vital Crystal: Fishing","group":"Unlimited","stats":{"fishingMastery":10},"max":17},
  {"id":-26,"name":"Vital Crystal: Hunting","group":"Unlimited","stats":{"huntingMastery":10},"max":17},
  {"id":-27,"name":"Vital Crystal: Training","group":"Unlimited","stats":{"trainingMastery":10},"max":17},
  {"id":-28,"name":"Vital Crystal: Gathering","group":"Unlimited","stats":{"gatheringMastery":10},"max":17},
  {"id":-29,"name":"Vital Crystal: Cooking","group":"Unlimited","stats":{"cookingMastery":10},"max":17},
  {"id":-30,"name":"Life Crystal: Gathering","group":"Unlimited","stats":{"gatheringExp":5},"max":17},
  {"id":-31,"name":"Vital Crystal: Sailing","group":"Unlimited","stats":{"sailingMastery":10},"max":17},
  {"id":-32,"name":"Life Crystal: Sailing","group":"Unlimited","stats":{"sailingExp":5},"max":17},
  {"id":-33,"name":"Life Crystal: Fishing","group":"Unlimited","stats":{"fishingExp":5},"max":17},
  {"id":-34,"name":"Life Crystal: Hunting","group":"Unlimited","stats":{"huntingExp":5},"max":17},
  {"id":-35,"name":"Life Crystal: Cooking","group":"Unlimited","stats":{"cookingExp":5},"max":17},
  {"id":-36,"name":"Life Crystal: Alchemy","group":"Unlimited","stats":{"alchemyExp":5},"max":17},
  {"id":-37,"name":"Life Crystal: Processing","group":"Unlimited","stats":{"processingExp":5},"max":17},
  {"id":-38,"name":"Life Crystal: Training","group":"Unlimited","stats":{"trainingExp":5},"max":17},
  {"id":-39,"name":"Life Crystal: Trade","group":"Unlimited","stats":{"tradingExp":5},"max":17},
  {"id":-40,"name":"Life Crystal: Farming","group":"Unlimited","stats":{"farmingExp":5},"max":17},
  {"id":-41,"name":"Life Crystal: Barter","group":"Unlimited","stats":{"barterExp":5},"max":17},
  {"id":-42,"name":"Vital Crystal: Alchemy","group":"Unlimited","stats":{"alchemyMastery":10},"max":17},
  {"id":-43,"name":"Vital Crystal: Processing","group":"Unlimited","stats":{"processingMastery":10},"max":17},
  {"id":15741,"name":"Corrupted Gluttony Crystal","group":"Special attack","stats":{"ap":5,"dr":-2,"hiddenDr":-2,"critDmg":10},"max":2},
  {"id":15254,"name":"Crystal of Mysterious Darkness","group":"Special attack","stats":{"accuracy":3,"ap":2,"back":12},"max":2},
  {"id":15633,"name":"Red Spirit Crystal","group":"Spirit","stats":{"hp":100,"ap":5,"human":3,"pvp":3},"max":2},
  {"id":15279,"name":"Crystal of Void - Ah'krad","group":"Ah'krad","stats":{"accuracy":3,"speed":1,"monster":9},"max":2},
  {"id":15280,"name":"Crystal of Void Destruction","group":"Destruction","stats":{"accuracy":3,"critLevel":3,"monster":8},"max":2},
  {"id":15714,"name":"Ancient Magic Crystal of Nature - Giant","group":"Resistance I","stats":{"resistStun":25},"max":2},
  {"id":15712,"name":"Ancient Magic Crystal of Nature - Fighting Spirit","group":"Resistance I","stats":{"resistFloat":25},"max":2},
  {"id":15258,"name":"Crystal of Stalwart Fortitude","group":"Resistance","stats":{"resistDown":10,"monsterDr":5,"monster":5},"max":2},
  {"id":15259,"name":"Crystal of Dogged Patience","group":"Resistance","stats":{"monsterDr":5,"monster":5,"resistStun":10},"max":2},
  {"id":15260,"name":"Crystal of Unyielding Spirit","group":"Resistance","stats":{"resistFloat":10,"monsterDr":5,"monster":5},"max":2},
  {"id":15224,"name":"Black Magic Crystal - Agility","group":"Resistance","stats":{"eva":8,"resistDown":5},"max":2},
  {"id":15222,"name":"Black Magic Crystal - Intimidation","group":"Resistance","stats":{"resistDown":10,"resistStun":5},"max":2},
  {"id":15206,"name":"Black Magic Crystal - Armor","group":"Resistance","stats":{"monsterDr":3,"resistStun":10},"max":2},
  {"id":15219,"name":"Black Magic Crystal - Ensnare","group":"Resistance","stats":{"resistGrapple":5,"accuracy":8},"max":2},
  {"id":15211,"name":"Black Magic Crystal - Swiftness","group":"Resistance","stats":{"moveLevel":2,"resistFloat":5},"max":2},
  {"id":15218,"name":"Black Magic Crystal - Valor","group":"Resistance","stats":{"resistGrapple":5,"critLevel":2},"max":2},
  {"id":15207,"name":"Black Magic Crystal - Vigor","group":"Resistance","stats":{"hp":50,"resistStun":10},"max":2},
  {"id":15216,"name":"Black Magic Crystal - Assault","group":"Resistance","stats":{"resistGrapple":5,"attackLevel":2},"max":2},
  {"id":15221,"name":"Black Magic Crystal - Memory","group":"Resistance","stats":{"resistDown":5,"castLevel":2},"max":2},
  {"id":15733,"name":"Haetae's Tear","group":"Primordial","stats":{"resist":3,"dr":10,"eva":15,"hp":350,"hpRegen":25,"stamina":50,"resource":50},"max":1},
  {"id":15720,"name":"Bonghwang's Tear","group":"Primordial","stats":{"resist":2,"dr":5,"eva":7,"hp":115,"accuracy":5,"ap":4,"drop":5,"monsterDr":2,"monster":2,"stamina":50,"special":0.5,"combatExp":30,"skillExp":30,"resource":50},"max":1},
  {"id":15729,"name":"Bonghwang's Fragment","group":"Primordial","stats":{"dr":5,"eva":7,"accuracy":5,"ap":4},"max":1},
  {"id":15730,"name":"Bonghwang's Crystal","group":"Primordial","stats":{"dr":5,"eva":7,"hp":75,"accuracy":5,"ap":4,"monsterDr":2,"monster":2,"stamina":50,"resource":50},"max":1},
  {"id":15732,"name":"Haetae's Crystal","group":"Primordial","stats":{"dr":10,"eva":15,"hp":200,"stamina":50,"resource":50},"max":1},
  {"id":15731,"name":"Haetae's Fragment","group":"Primordial","stats":{"dr":10,"eva":15},"max":1},
  {"id":15252,"name":"Ultimate Combined Magic Crystal - Macalod","group":"Ultimate Macalod","stats":{"ap":3,"stamina":30,"combatExp":3},"max":4},
  {"id":15691,"name":"Glorious Crystal of Gallantry - Olucas","group":"Olucas","stats":{"accuracy":3,"speed":1,"human":7,"pvp":7},"max":2},
  {"id":15253,"name":"Ultimate Combined Magic Crystal - Hoom","group":"Ultimate Hoom","stats":{"resist":1,"dr":3,"eva":5,"hp":75,"accuracy":2},"max":4},
  {"id":15688,"name":"BON Glorious Crystal of Honor - Max HP","group":"HP","stats":{"hp":800},"max":2},
  {"id":15687,"name":"WON Glorious Crystal of Honor - Max HP","group":"HP","stats":{"hp":780},"max":2},
  {"id":15636,"name":"Red Battlefield Crystal: Viper","group":"RBF I","stats":{"speedLevel":1,"human":10,"pvp":10},"max":2},
  {"id":15635,"name":"Red Battlefield Crystal: Cobelinus","group":"RBF I","stats":{"hp":100,"weight":20,"human":5,"pvp":5},"max":2},
  {"id":15639,"name":"Red Battlefield Crystal: Power","group":"RBF I","stats":{"ap":5,"human":3,"pvp":3},"max":2},
  {"id":15805,"name":"BON Magic Crystal - Cobelinus","group":"Defense","stats":{"dr":3,"hp":150,"weight":20},"max":2},
  {"id":15610,"name":"Ancient Magic Crystal of Abundance - Armor","group":"Defense","stats":{"dr":5},"max":2},
  {"id":15806,"name":"WON Magic Crystal - Cobelinus","group":"Defense","stats":{"dr":3,"hp":100,"weight":50},"max":2},
  {"id":15629,"name":"Black Magic Crystal - Cobelinus","group":"Defense","stats":{"dr":2,"hp":100,"weight":20},"max":2},
  {"id":15638,"name":"Red Battlefield Crystal: Carmae","group":"RBF II","stats":{"critLevel":1,"human":8,"pvp":8,"attackLevel":1},"max":2},
  {"id":15651,"name":"Red Battlefield Crystal: Addis","group":"RBF II","stats":{"critLevel":1,"human":8,"pvp":8,"castLevel":1},"max":2},
  {"id":15634,"name":"Red Battlefield Crystal: Harphia","group":"RBF II","stats":{"hp":75,"hpRegen":5,"human":5,"pvp":5},"max":2},
  {"id":15637,"name":"Red Battlefield Crystal: Hystria","group":"RBF II","stats":{"moveLevel":1,"weight":20,"human":7,"pvp":7},"max":2},
  {"id":15740,"name":"Visionary Crystal of Elkarr","group":"Accuracy","stats":{"accuracy":30},"max":2},
  {"id":15803,"name":"WON Magic Crystal - Harphia","group":"Evasion","stats":{"eva":12,"hp":50,"hpRegen":10},"max":2},
  {"id":15624,"name":"Ancient Magic Crystal of Enchantment - Agility","group":"Evasion","stats":{"eva":20},"max":2},
  {"id":15802,"name":"BON Magic Crystal - Harphia","group":"Evasion","stats":{"eva":12,"hp":75,"hpRegen":5},"max":2},
  {"id":15628,"name":"Black Magic Crystal - Harphia","group":"Evasion","stats":{"eva":8,"hp":50,"hpRegen":5},"max":2},
  {"id":15663,"name":"Combined Magic Crystal - Macalod","group":"HAN Macalod","stats":{},"max":17},
  {"id":15811,"name":"BON Magic Crystal - Hystria","group":"Hystria","stats":{"moveLevel":1,"weight":50,"stamina":275},"max":2},
  {"id":15812,"name":"WON Magic Crystal - Hystria","group":"Hystria","stats":{"moveLevel":2,"weight":20,"stamina":275},"max":2},
  {"id":15631,"name":"Black Magic Crystal - Hystria","group":"Hystria","stats":{"moveLevel":1,"weight":20,"stamina":275},"max":2},
  {"id":15630,"name":"Black Magic Crystal - Viper","group":"Viper","stats":{"speedLevel":1,"accuracy":8},"max":2},
  {"id":15809,"name":"WON Magic Crystal - Viper","group":"Viper","stats":{"accuracy":12,"attackLevel":1,"castLevel":2},"max":2},
  {"id":15664,"name":"Combined Magic Crystal - Hoom","group":"HAN Hoom","stats":{},"max":17},
  {"id":15815,"name":"WON Magic Crystal - Carmae","group":"Carmae","stats":{"critLevel":1,"ap":3,"attackLevel":2},"max":2},
  {"id":15814,"name":"BON Magic Crystal - Carmae","group":"Carmae","stats":{"critLevel":2,"ap":3,"attackLevel":1},"max":2},
  {"id":15632,"name":"Black Magic Crystal - Carmae","group":"Carmae","stats":{"critLevel":1,"ap":2,"attackLevel":1},"max":2},
  {"id":15818,"name":"WON Magic Crystal - Addis","group":"Addis","stats":{"critLevel":1,"ap":3,"castLevel":2},"max":2},
  {"id":15650,"name":"Black Magic Crystal - Addis","group":"Addis","stats":{"critLevel":1,"ap":2,"castLevel":1},"max":2},
  {"id":15817,"name":"BON Magic Crystal - Addis","group":"Addis","stats":{"critLevel":2,"ap":3,"castLevel":1},"max":2},
  {"id":15251,"name":"Ultimate Combined Magic Crystal - Gervish","group":"Ultimate Gervish","stats":{"weight":25,"combatExp":10,"skillExp":10},"max":4},
  {"id":15662,"name":"Combined Magic Crystal - Gervish","group":"HAN Gervish","stats":{},"max":17},
  {"id":15213,"name":"Black Magic Crystal - Ascension","group":"Jump Height Increase","stats":{"jumpMeters":35,"resistFloat":10},"max":2},
  {"id":15214,"name":"Black Magic Crystal - Descent","group":"Fall Damage Reduction","stats":{"fall":15,"resistFloat":10},"max":2},
  {"id":15046,"name":"Dim Magic Crystal: Life","group":"Dim Magic","stats":{"lifeExp":3},"max":6},
  {"id":15147,"name":"Magic Crystal of Infinity - Submergence","group":"Underwater Breathing","stats":{"underwater":15},"max":2},
  {"id":15602,"name":"Ancient Magic Crystal - Cobelinus","group":"Unlimited","stats":{"hp":100,"weight":20},"max":17},
  {"id":15604,"name":"Ancient Magic Crystal - Hystria","group":"Unlimited","stats":{"moveLevel":1,"weight":20},"max":17},
  {"id":15601,"name":"Ancient Magic Crystal - Harphia","group":"Unlimited","stats":{"hp":50,"hpRegen":5},"max":17},
  {"id":15605,"name":"Ancient Magic Crystal - Carmae","group":"Unlimited","stats":{"critLevel":1,"attackLevel":1},"max":17},
  {"id":15614,"name":"Ancient Magic Crystal of Abundance - Resonance","group":"Unlimited","stats":{"resource":50,"resourceRegen":3},"max":17},
  {"id":15603,"name":"Ancient Magic Crystal - Viper","group":"Unlimited","stats":{"speedLevel":1},"max":17},
  {"id":15021,"name":"Magic Crystal of Perfection","group":"Unlimited","stats":{"lucky":1},"max":17},
  {"id":15649,"name":"Ancient Magic Crystal - Addis","group":"Unlimited","stats":{"critLevel":1,"castLevel":1},"max":17},
  {"id":15613,"name":"Ancient Magic Crystal of Abundance - Healing","group":"Unlimited","stats":{"hp":50,"hpRegen":3},"max":17},
]
const yellowCrystals = new Set([
  -18, -19, -21, -25, -26, -27, -28, -29, -30, -31, -32, -33, -34, -35, -36, -37, -38, -39, -40, -41, -42, -43, 15132,
  15130, 15131, 15129, 15257, 15616, 15714, 15712, 15224, 15222, 15206, 15219, 15211, 15218, 15212, 15207, 15216, 15217,
  15221, 15136, 15610, 15106, 15201, 15624, 15127, 15128, 15213, 15214, 15146, 15147, 15227, 15606, 15226, 15125, 15614,
  15021, 15613, 15156,
])
export const crystalRarity = (id: number) => (id === 15046 ? 1 : yellowCrystals.has(id) ? 4 : 5)
// prettier-ignore
export const crystals: Crystal[] = [
 // Public PC patch notes 10451, 9763 and 8972. Negative IDs are local
 // identifiers for non-tradeable crystals. Never request market data for them.
 {"id":15298,"name":"Fused Crystal of Decimation","group":"Decimation","stats":{"monster":10,"back":1.5},"max":2},
 {"id":15742,"name":"Sycraia Crystal - Adamantine","group":"Resistance I","stats":{"monster":4,"resistDown":25},"max":2},
 {"id":15743,"name":"Sycraia Crystal - Fighting Spirit","group":"Resistance I","stats":{"monster":4,"resistFloat":25},"max":2},
 {"id":15744,"name":"Sycraia Crystal - Giant","group":"Resistance I","stats":{"monster":4,"resistStun":25},"max":2},
 {"id":15288,"name":"Crystal of Breathing Verdure","group":"Life mastery","stats":{"lifeExp":7,"mastery":15},"max":17},
 ...['WON','BON','JIN','HAN'].flatMap((rank,i)=>[
   {id:-10-i,name:rank+' Crystal of Dusky Ruin',group:'Edania',stats:{edania:15*(i+1),monsterDr:5*(i+1)},max:1},
   {id:-14-i,name:rank+' Wandering Origin Crystal',group:'Edania',stats:{edania:90+30*i,monsterDr:20},max:1}
 ]),
 {"id":15677,"name":"Rebellious Spirit Crystal","group":"Spirit","stats":{"hp":175,"ap":5,"monster":5,"skillExp":5},"max":2},
 {"id":15626,"name":"Black Spirit Crystal","group":"Spirit","stats":{"ap":5,"hp":100},"max":2},
 {"id":15627,"name":"Awakened Spirit's Crystal","group":"Spirit","stats":{"ap":5,"hp":150},"max":2},
 {"id":15654,"name":"Valtarra Spirit's Crystal","group":"Spirit","stats":{"ap":5,"hp":150,"kama":3},"max":2},
 {"id":15672,"name":"Corrupted Magic Crystal","group":"Special attack","stats":{"ap":2,"dr":-2,"hiddenDr":-2,"critDmg":10},"max":2},
 {"id":15132,"name":"Magic Crystal of Infinity - Critical Hit","group":"Special attack","stats":{"critDmg":10},"max":2},
 {"id":15129,"name":"Magic Crystal of Infinity - Back Attack","group":"Special attack","stats":{"back":10},"max":2},
 {"id":15130,"name":"Magic Crystal of Infinity - Down Attack","group":"Special attack","stats":{"down":10},"max":2},
 {"id":15131,"name":"Magic Crystal of Infinity - Air Attack","group":"Special attack","stats":{"air":10},"max":2},
 {"id":15675,"name":"Ah'krad Crystal","group":"Ah'krad","stats":{"accuracy":3,"monster":5},"max":2},
 {"id":15690,"name":"Glorious Crystal of Gallantry - Ah'krad","group":"Ah'krad","stats":{"accuracy":3,"monster":7,"speed":1},"max":2},
 {"id":15676,"name":"Olucas' Crystal","group":"Olucas","stats":{"accuracy":3,"pvp":5,"human":5},"max":2},
 {"id":15674,"name":"Crystal of Elkarr","group":"Accuracy","stats":{"accuracy":18},"max":2},
 {"id":15201,"name":"Black Magic Crystal - Precision","group":"Accuracy","stats":{"accuracy":12},"max":2},
 {"id":15807,"name":"JIN Magic Crystal - Viper","group":"Viper","stats":{"accuracy":20,"speedLevel":1},"max":2},
 {"id":15808,"name":"BON Magic Crystal - Viper","group":"Viper","stats":{"attackLevel":2,"castLevel":1,"accuracy":12},"max":2},
 {"id":15669,"name":"Dark Red Fang Crystal - Valor","group":"Dark red valor","stats":{"ap":5,"critLevel":2},"max":2},
 {"id":15670,"name":"Dark Red Fang Crystal - Armor","group":"Defense","stats":{"resist":2,"dr":7},"max":2},
 {"id":15804,"name":"JIN Magic Crystal - Cobelinus","group":"Defense","stats":{"dr":5,"hp":100,"weight":20},"max":2},
 {"id":15801,"name":"JIN Magic Crystal - Harphia","group":"Evasion","stats":{"eva":20,"hp":50,"hpRegen":5},"max":2},
 {"id":15810,"name":"JIN Magic Crystal - Hystria","group":"Hystria","stats":{"moveLevel":1,"weight":30,"stamina":300},"max":2},
 {"id":15813,"name":"JIN Magic Crystal - Carmae","group":"Carmae","stats":{"attackLevel":1,"critLevel":1,"ap":5},"max":2},
 {"id":15816,"name":"JIN Magic Crystal - Addis","group":"Addis","stats":{"castLevel":1,"critLevel":1,"ap":5},"max":2},
 {"id":15689,"name":"JIN Glorious Crystal of Honor - Max HP","group":"HP","stats":{"hp":850},"max":2},
 {"id":15736,"name":"Girin's Tear","group":"Primordial","stats":{"resist":3,"hp":75,"accuracy":3,"drop":10,"monsterDr":10,"monster":10,"stamina":50,"special":1,"combatExp":75,"skillExp":75,"resource":50},"max":1},
 {"id":15735,"name":"Girin's Crystal","group":"Primordial","stats":{"hp":75,"accuracy":3,"monsterDr":10,"monster":10,"stamina":50,"resource":50},"max":1},
 {"id":15734,"name":"Girin's Fragment","group":"Primordial","stats":{"accuracy":3,"monsterDr":10,"monster":10},"max":1},
 {"id":15256,"name":"Crystal of Brutal Decimation","group":"Decimation","stats":{"back":1,"monster":7},"max":2},
 {"id":15255,"name":"Crystal of Frozen Bitterness","group":"Bitterness","stats":{"dr":10,"eva":12,"monsterDr":3},"max":2},
 {"id":15257,"name":"Crystal of Precise Destruction","group":"Destruction","stats":{"accuracy":3,"critLevel":3,"monster":6},"max":2},
 {"id":15666,"name":"HAN Combined Magic Crystal - Macalod","group":"HAN Macalod","stats":{"stamina":20,"combatExp":1},"max":17},
 {"id":15667,"name":"HAN Combined Magic Crystal - Hoom","group":"HAN Hoom","stats":{"resist":1,"hp":30,"accuracy":2},"max":17},
 {"id":15665,"name":"HAN Combined Magic Crystal - Gervish","group":"HAN Gervish","stats":{"weight":15,"combatExp":1,"skillExp":1},"max":17},
 {"id":15606,"name":"Ancient Magic Crystal of Crimson Flame - Power","group":"Power","stats":{"ap":5},"max":17},
 {"id":15136,"name":"Magic Crystal of Infinity - Max HP","group":"HP","stats":{"hp":750},"max":2},
 {"id":15125,"name":"Magic Crystal of Infinity - Experience","group":"Combat EXP","stats":{"combatExp":10},"max":17},
 {"id":15156,"name":"Magic Crystal of Infinity - Skill","group":"Skill EXP","stats":{"skillExp":10},"max":17},
 {"id":15226,"name":"Life Crystal","group":"Life EXP","stats":{"lifeExp":5},"max":17},
 {"id":15227,"name":"Vital Crystal","group":"Life mastery","stats":{"mastery":10},"max":17},
 {"id":15127,"name":"Magic Crystal of Infinity - HP Recovery","group":"Recovery","stats":{"recovery":3},"max":2},
 {"id":15128,"name":"Magic Crystal of Infinity - MP Recovery","group":"Recovery","stats":{"resourceRegen":3},"max":2},
 {"id":15146,"name":"Magic Crystal of Infinity - Energy","group":"Energy","stats":{"energy":10},"max":2},
 {"id":15212,"name":"Black Magic Crystal - Adamantine","group":"Resistance","stats":{"resistDown":5,"resistFloat":10},"max":2},
 {"id":15616,"name":"Ancient Magic Crystal of Nature - Adamantine","group":"Resistance I","stats":{"resistDown":25},"max":2},
 {"id":15217,"name":"Black Magic Crystal - Sturdiness","group":"Resistance","stats":{"resistGrapple":10,"resistFloat":5},"max":2},
 {"id":15106,"name":"Magic Crystal of Infinity - Armor","group":"Defense","stats":{"dr":2},"max":2},
 {"id":-1,"name":"Ancient Spirit's Crystal - Swiftness","group":"Ancient Spirit","stats":{"moveLevel":2},"max":1},
 {"id":-2,"name":"Ancient Spirit's Crystal - Valor","group":"Ancient Spirit","stats":{"critLevel":1},"max":1},
 {"id":-3,"name":"Ancient Spirit's Crystal - Viper","group":"Ancient Spirit","stats":{"speedLevel":1},"max":1},
 {"id":-44,"name":"JIN Dawn Crystal - Life EXP","group":"Dawn","stats":{"lifeExp":15},"max":6},
 {"id":-45,"name":"BON Dawn Crystal - Life EXP","group":"Dawn","stats":{"lifeExp":8},"max":6},
 {"id":-46,"name":"WON Dawn Crystal - Life EXP","group":"Dawn","stats":{"lifeExp":4},"max":6},
 {"id":-4,"name":"HAN Dawn Crystal - All AP","group":"Dawn","stats":{"ap":7},"max":6},
 {"id":-5,"name":"HAN Dawn Crystal - Black Spirit's Rage","group":"Dawn","stats":{"bSr":25},"max":6},
 {"id":-6,"name":"HAN Dawn Crystal - Accuracy","group":"Dawn","stats":{"accuracy":84,"ap":-10,"stamina":50},"max":6},
 {"id":-7,"name":"HAN Dawn Crystal - Damage Reduction","group":"Dawn","stats":{"hp":300,"ap":-60,"hiddenDr":27,"dr":27},"max":6},
 {"id":-8,"name":"HAN Dawn Crystal - Evasion","group":"Dawn","stats":{"eva":84,"hp":300,"ap":-60},"max":6},
 {"id":15261,"name":"JIN Dawn Crystal - All AP","group":"Dawn","stats":{"ap":4},"max":6},
 {"id":15264,"name":"JIN Dawn Crystal - Black Spirit's Rage","group":"Dawn","stats":{"bSr":25,"ap":-6},"max":6},
 {"id":15267,"name":"JIN Dawn Crystal - Accuracy","group":"Dawn","stats":{"accuracy":84,"ap":-14,"stamina":50},"max":6},
 {"id":15270,"name":"JIN Dawn Crystal - Damage Reduction","group":"Dawn","stats":{"hp":150,"ap":-60,"hiddenDr":27,"dr":27},"max":6},
 {"id":15273,"name":"JIN Dawn Crystal - Evasion","group":"Dawn","stats":{"eva":84,"hp":150,"ap":-60},"max":6},
 {"id":15262,"name":"BON Dawn Crystal - All AP","group":"Dawn","stats":{"ap":3},"max":6},
 {"id":15265,"name":"BON Dawn Crystal - Black Spirit's Rage","group":"Dawn","stats":{"bSr":20,"ap":-9},"max":6},
 {"id":15268,"name":"BON Dawn Crystal - Accuracy","group":"Dawn","stats":{"accuracy":50,"ap":-18,"stamina":40},"max":6},
 {"id":15271,"name":"BON Dawn Crystal - Damage Reduction","group":"Dawn","stats":{"hp":125,"ap":-60,"hiddenDr":18,"dr":18},"max":6},
 {"id":15274,"name":"BON Dawn Crystal - Evasion","group":"Dawn","stats":{"eva":65,"hp":100,"ap":-60},"max":6},
 {"id":15263,"name":"WON Dawn Crystal - All AP","group":"Dawn","stats":{"ap":2},"max":6},
 {"id":15266,"name":"WON Dawn Crystal - Black Spirit's Rage","group":"Dawn","stats":{"bSr":15,"ap":-12},"max":6},
 {"id":15269,"name":"WON Dawn Crystal - Accuracy","group":"Dawn","stats":{"accuracy":50,"ap":-16,"stamina":30},"max":6},
 {"id":15272,"name":"WON Dawn Crystal - Damage Reduction","group":"Dawn","stats":{"hp":100,"ap":-60,"hiddenDr":15,"dr":15},"max":6},
 {"id":15275,"name":"WON Dawn Crystal - Evasion","group":"Dawn","stats":{"eva":50,"hp":125,"ap":-60},"max":6},
 ...additionalCrystals,
]
export const crystalById = new Map(crystals.map((c) => [c.id, c]))
export function crystalType(index: number) {
  return index >= 17 ? 'Dawn' : index === 16 ? 'Ancient Spirit' : 'Standard'
}
export function fitsCrystal(index: number, c: Crystal) {
  return (
    index >= 0 &&
    index < crystalCount &&
    crystalType(index) === (c.group === 'Dawn' || c.group === 'Ancient Spirit' ? c.group : 'Standard')
  )
}
export function crystalSlotLabel(index: number, unlocks?: Unlocks) {
  return index >= 17
    ? unlocks && !unlocks.numberedDawn
      ? slotNames[dawnSlots[index - 17]]
      : 'Dawn ' + (index - 16)
    : index === 16
      ? 'Outfit'
      : index >= 14
        ? 'Heart ' + (index - 13)
        : index >= 12
          ? 'Battle Fortune ' + (index - 11)
          : 'Socket ' + (index + 1)
}
// Weapon variants share one catalog key across class-specific models.
// Derive sockets from the equipped item every time, leaving a preset intact
// when a weapon changes. An explicit planned reform can open extra slots.
export function awakeningHeartSlots(piece: Piece | undefined): Unlocks['heart'] {
  const item = piece && pieceByKey.get(piece.key)
  if (item?.type !== 'awake') return 0
  const name = item.name.replace(/^\[REFORMED\] /, '')
  if (name.startsWith('Fiery ')) return 2
  return name.startsWith('Storm Devoured ') ? 1 : 0
}
function opensDawn(gear: Equipment, slot: Slot) {
  const piece = gear[slot]
  const item = piece && pieceByKey.get(canonicalPiece(piece).key)
  return !!item && item.type === slotType[slot] && canUseCup(item)
}
export function dawnCount(gear: Equipment) {
  return dawnSlots.filter((slot) => opensDawn(gear, slot)).length
}
// The old layout tied each socket to a specific accessory. Retain the
// unlocked and dormant groups separately when converting an existing save.
export function numberDawnSlots(ids: number[], gear: Equipment, unlocks: Unlocks) {
  if (unlocks.numberedDawn) return ids
  const unlocked: number[] = [],
    locked: number[] = []
  dawnSlots.forEach((slot, i) => (opensDawn(gear, slot) ? unlocked : locked).push(ids[17 + i]))
  return [...ids.slice(0, 17), ...unlocked, ...locked]
}
// Layout travels with the preset. Manual Heart, outfit and quest settings
// remain the receiver's unless the user explicitly imports those as well.
export function presetUnlocks(target: Unlocks, source: Unlocks, crystals: number[]): Unlocks {
  if (target.numberedDawn === source.numberedDawn || !crystals.slice(17).some(Boolean)) return target
  const { heart, quest, outfit } = target
  return source.numberedDawn ? { ...target, numberedDawn: true } : { heart, quest, outfit }
}
export function lockReason(index: number, gear: Equipment, unlocks: Unlocks) {
  if (index >= 17) {
    const slot = dawnSlots[index - 17]
    if (!slot) return 'Invalid Dawn socket'
    if (!unlocks.numberedDawn)
      return opensDawn(gear, slot) ? '' : 'Equip Kharazad, Ekleta or Apeiron in ' + slotNames[slot]
    const needed = index - 16
    return dawnCount(gear) >= needed
      ? ''
      : 'Requires ' + needed + ' Kharazad, Ekleta or Apeiron ' + (needed === 1 ? 'accessory' : 'accessories')
  }
  if (index === 16) return unlocks.outfit ? '' : 'Requires a socketed outfit'
  if (index >= 14) {
    const hearts = gear.awake ? Math.max(unlocks.heart, awakeningHeartSlots(gear.awake)) : 0
    return index < 14 + hearts
      ? ''
      : index === 14
        ? 'Requires a Fiery or Storm Devoured awakening weapon'
        : 'Requires a Fiery awakening weapon'
  }
  if (index >= 12) return index < 12 + unlocks.quest ? '' : 'Requires a Vial of Battle Fortune'
  return ''
}
export function crystalGroupCount(items: number[], group: string, except = -1) {
  return items.filter((id, i) => i !== except && crystalById.get(id)?.group === group).length
}
export function crystalError(items: number[], index: number, id: number) {
  const c = crystalById.get(id)
  if (!id) return ''
  if (!c || !fitsCrystal(index, c)) return 'This crystal needs a different socket.'
  if (crystalGroupCount(items, c.group, index) >= c.max) return c.group + ' is limited to ' + c.max + ' per preset.'
  return ''
}
// Selecting the current stone again fills the first free, unlocked socket
// in the planner's numbered order. It never replaces a different stone,
// populates a locked socket or bypasses a family's maximum quantity.
export function duplicateCrystalSlot(items:number[], index:number, gear:Equipment, unlocks:Unlocks) {
  const id=items[index]
  const crystal=crystalById.get(id)
  if(!crystal || crystalGroupCount(items,crystal.group)>=crystal.max) return undefined
  return crystalOrder.find(i=>!items[i] && fitsCrystal(i,crystal) && !lockReason(i,gear,unlocks))
}
// Swapping unlocked sockets of the same kind preserves the preset's group
// counts. Locked sockets may still be planned explicitly through the picker.
export function swapCrystals(items: number[], from: number, to: number, gear: Equipment, unlocks: Unlocks) {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    !items[from] ||
    from < 0 ||
    from >= crystalCount ||
    to < 0 ||
    to >= crystalCount ||
    items[from] === items[to] ||
    crystalType(from) !== crystalType(to) ||
    lockReason(from, gear, unlocks) ||
    lockReason(to, gear, unlocks)
  )
    return items
  const next = [...items]
  next[to] = items[from]
  next[from] = items[to]
  return next
}
export function activeCrystals(items: number[], gear: Equipment, unlocks: Unlocks) {
  return items.map((id, i) => (lockReason(i, gear, unlocks) ? 0 : id))
}
// The item tooltip lists a separate 2-piece and 4-piece effect. They each
// apply once per family. Ultimate pieces have their own socket limit but
// contribute to the same family bonus as the basic and HAN grades.
export const crystalSets: { group: string; count: number; stats: Stats }[] = [
  { group: 'Corrupted', count: 2, stats: { critDmg: 2 } },
  { group: 'HAN Macalod', count: 2, stats: { ap: 5, stamina: 100, accuracy: 4 } },
  { group: 'HAN Macalod', count: 4, stats: { ap: 5, stamina: 100, accuracy: 4, combatExp: 5 } },
  { group: 'HAN Hoom', count: 2, stats: { dr: 5, hp: 150, eva: 4 } },
  { group: 'HAN Hoom', count: 4, stats: { dr: 5, hp: 150, eva: 4, accuracy: 8, resist: 3 } },
  { group: 'HAN Gervish', count: 2, stats: { critLevel: 1, moveLevel: 1, weight: 75 } },
  { group: 'HAN Gervish', count: 4, stats: { critLevel: 1, moveLevel: 1, weight: 75, combatExp: 5, skillExp: 3 } },
]
// Arena Hoom and Macalod use the same thresholds as their world counterparts
// but count only crystals in Arena equipment. Corrupted Light has no set.
const arenaSetKeys = new Map([
  ['HAN Hoom', 1],
  ['HAN Macalod', 2],
])
export const arenaSets = crystalSets.flatMap(({ group, count, stats }) => {
  const key = arenaSetKeys.get(group)
  return key ? [{ key, family: group.slice(4), count, stats }] : []
})
export function arenaSetCount(gear: Equipment, key: number) {
  let count = 0
  for (const piece of Object.values(gear)) {
    for (const id of piece.solare ?? []) if (id === key) count++
  }
  return count
}
export function arenaBonuses(gear: Equipment) {
  return arenaSets.filter(({ key, count }) => arenaSetCount(gear, key) >= count)
}
export function crystalSetCount(ids: number[], group: string) {
  if (group === 'Corrupted') return ids.filter((id) => id === 15672 || id === 15741).length
  const base = crystalGroupCount(ids, group)
  return group.startsWith('HAN ') ? base + crystalGroupCount(ids, group.replace('HAN ', 'Ultimate ')) : base
}
export function crystalSetPreview(id: number, ids: number[]) {
  // A socket limit can be narrower or broader than its set (for example
  // Corrupted crystals share a group with other special-attack crystals).
  return crystalSets
    .filter((s) => crystalSetCount([id], s.group) > 0)
    .map((s) => ({
      family: s.group === 'Corrupted' ? 'Corrupted Magic Crystal' : s.group.replace(/^HAN /, ''),
      count: crystalSetCount(ids, s.group),
      size: s.count,
      stats: s.stats,
    }))
}
export function crystalBonuses(ids: number[]) {
  return crystalSets.filter((b) => crystalSetCount(ids, b.group) >= b.count)
}
export function crystalEffects(ids: number[]) {
  return add(...ids.map((id) => crystalById.get(id)?.stats), ...crystalBonuses(ids).map((s) => s.stats))
}
export const crystalPresets = [
  {
    name: 'Monster damage',
    ids: [15677, 15677, 15690, 15690, 15672, 15672, 15669, 15669, 15256, 15256, 15736, 15606],
  },
  { name: 'Accuracy', ids: [15674, 15674, 15807, 15807, 15257, 15257, 15666, 15666, 15666, 15666, 15677, 15677] },
  { name: 'Survival', ids: [15667, 15667, 15667, 15667, 15689, 15689, 15804, 15804, 15255, 15255, 15677, 15677] },
  { name: 'Life mastery', ids: Array<number>(12).fill(15227) },
  { name: 'Life EXP', ids: Array<number>(12).fill(15226) },
  {
    name: 'Edania monsters',
    ids: [-17, 15677, 15677, 15690, 15690, 15672, 15672, 15669, 15669, 15298, 15298, 15736],
  },
  { name: 'Breathing Verdure', ids: Array<number>(12).fill(15288) },
]
