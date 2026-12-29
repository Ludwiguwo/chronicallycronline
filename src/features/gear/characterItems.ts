// Public game artwork shown by https://garmoth.com/character/default/treasures.
// Paths are relative to https://assets.garmoth.com/img/new_icon/. For the
// marketable potions the game reuses the artwork of their ancient versions.
export type CharacterItem = { id: number; name: string; iconFile: string }
export const characterItems: CharacterItem[] = [
  { id: 40770, name: "Ornette's Spirit Essence", iconFile: '03_etc/08_potion/00040712.webp' },
  { id: 40714, name: "Musical Spirit's Sound Stone", iconFile: '03_etc/03_quest_item/00040714.webp' },
  { id: 40716, name: "Gayak's Courage Stone", iconFile: '03_etc/03_quest_item/00040716.webp' },
  { id: 40771, name: "Odore's Spirit Essence", iconFile: '03_etc/08_potion/00040713.webp' },
  { id: 40715, name: "Night Crow's Dawn Stone", iconFile: '03_etc/03_quest_item/00040715.webp' },
  { id: 40717, name: "Krogdalo's Protection Stone", iconFile: '03_etc/03_quest_item/00040717.webp' },
  { id: 12034, name: "Rich Merchant's Ring", iconFile: '06_pc_equipitem/00_common/16_ring/00012034.webp' },
  { id: 44268, name: "Al Yurad's Ring Piece", iconFile: '03_etc/04_dropitem/00044268_1.webp' },
  { id: 44269, name: "Al Yurad's Ring Piece", iconFile: '03_etc/04_dropitem/00044269_1.webp' },
  { id: 44270, name: "Al Yurad's Ring Piece", iconFile: '03_etc/04_dropitem/00044270_1.webp' },
  { id: 44271, name: "Al Yurad's Ring Piece", iconFile: '03_etc/04_dropitem/00044271_1.webp' },
  { id: 44272, name: "Al Yurad's Ring Piece", iconFile: '03_etc/04_dropitem/00044272_1.webp' },
  { id: 16019, name: "Archaeologist's Map", iconFile: '03_etc/00016019.webp' },
  { id: 44412, name: "Archaeologist's Map Piece", iconFile: '03_etc/04_dropitem/00044412.webp' },
  { id: 44413, name: "Archaeologist's Map Piece", iconFile: '03_etc/04_dropitem/00044413.webp' },
  { id: 44414, name: "Archaeologist's Map Piece", iconFile: '03_etc/04_dropitem/00044414.webp' },
  { id: 44415, name: "Archaeologist's Map Piece", iconFile: '03_etc/04_dropitem/00044415.webp' },
  { id: 16016, name: "Lafi Bedmountain's Upgraded Compass", iconFile: '03_etc/00016016.webp' },
  { id: 44416, name: "Lafi Bedmountain's Upgraded Compass Parts", iconFile: '03_etc/04_dropitem/00044416.webp' },
  { id: 44417, name: "Lafi Bedmountain's Upgraded Compass Parts", iconFile: '03_etc/04_dropitem/00044417.webp' },
  { id: 44418, name: "Lafi Bedmountain's Upgraded Compass Parts", iconFile: '03_etc/04_dropitem/00044418.webp' },
  { id: 65299, name: "Lafi Bedmountain's Upgraded Telescope", iconFile: '03_etc/00065299.webp' },
  { id: 65327, name: "Lafi Bedmountain's Upgraded Telescope Parts", iconFile: '03_etc/00065327.webp' },
  { id: 65331, name: "Lafi Bedmountain's Upgraded Telescope Parts", iconFile: '03_etc/00065331.webp' },
  { id: 65332, name: "Lafi Bedmountain's Upgraded Telescope Parts", iconFile: '03_etc/00065332.webp' },
  { id: 767290, name: 'Star of Nostos', iconFile: '03_etc/00767290.webp' },
  { id: 821325, name: 'Terrashard', iconFile: '03_etc/07_productmaterial/00821325.webp' },
  { id: 821323, name: 'Eonwood Round', iconFile: '03_etc/07_productmaterial/00821323.webp' },
  { id: 821324, name: 'Essence of Life', iconFile: '03_etc/07_productmaterial/00821324.webp' },
  { id: 821328, name: 'Heartvein Crystal', iconFile: '03_etc/07_productmaterial/00821328.webp' },
  { id: 821326, name: 'Wildsoul', iconFile: '03_etc/07_productmaterial/00821326.webp' },
  { id: 821327, name: 'Naturewoven Hide', iconFile: '03_etc/07_productmaterial/00821327.webp' },
  { id: 59321, name: "Ebenruth's Nol", iconFile: '03_etc/09_petitem/00059321.webp' },
  { id: 59320, name: 'Symbol-Engraved Nol', iconFile: '03_etc/09_petitem/00059320.webp' },
  { id: 59324, name: 'Ebenruth', iconFile: '03_etc/09_petitem/00059324.webp' },
  { id: 53803, name: "Remitaronsom's Lumaloft Lamp", iconFile: '03_etc/09_petitem/00053803.webp' },
  { id: 53804, name: 'Faelight Fragment', iconFile: '03_etc/09_petitem/00053804.webp' },
  { id: 53805, name: 'Lumentrace', iconFile: '03_etc/09_petitem/00053805.webp' },
  { id: 890566, name: "Atanis's Shining Bowl", iconFile: '03_etc/00890566.webp' },
  { id: 821475, name: 'Crystal of Flavor', iconFile: '03_etc/07_productmaterial/00821475.webp' },
  { id: 821477, name: 'Trace of Blessing', iconFile: '03_etc/07_productmaterial/00821477.webp' },
  { id: 66293, name: 'Jar of Plenty', iconFile: '03_etc/03_quest_item/00066293.webp' },
  { id: 50801, name: "Krogdalo's Origin Stone", iconFile: '03_etc/09_petitem/00050801.webp' },
  { id: 50133, name: 'Horse Emblem: Dream Arduanatt', iconFile: '03_etc/09_petitem/00050133.webp' },
  { id: 50131, name: 'Horse Emblem: Dream Diné', iconFile: '03_etc/09_petitem/00050131.webp' },
  { id: 50129, name: 'Horse Emblem: Dream Doom', iconFile: '03_etc/09_petitem/00050129.webp' },
  { id: 59418, name: "Krogdalo's Sanctuary", iconFile: '03_etc/09_petitem/00059418.webp' },
  { id: 50206, name: 'Horse Emblem: Mythical Arduanatt', iconFile: '03_etc/09_petitem/00050206.webp' },
  { id: 50207, name: 'Horse Emblem: Mythical Diné', iconFile: '03_etc/09_petitem/00050207.webp' },
  { id: 50208, name: 'Horse Emblem: Mythical Doom', iconFile: '03_etc/09_petitem/00050208.webp' },
  { id: 59435, name: 'Dream Voltarion', iconFile: '03_etc/09_petitem/00059435.webp' },
  { id: 16433, name: '[Combat] Trina Demolition Axe', iconFile: '06_pc_equipitem/00_common/00_etc/00016433.webp' },
  { id: 52609, name: "Krogdalo's Barding - Earth", iconFile: '03_etc/09_petitem/00052609.webp' },
  { id: 52612, name: "Krogdalo's Barding - Wind", iconFile: '03_etc/09_petitem/00052612.webp' },
  { id: 52615, name: "Krogdalo's Barding - Sea", iconFile: '03_etc/09_petitem/00052615.webp' },
  { id: 52622, name: "[Donkey] Krogdalo's Barding", iconFile: '03_etc/09_petitem/00052622.webp' },
]

export const treasureItem = new Map(characterItems.map((item) => [item.id, item]))

// The original checklists include materials beyond the public tracker tiles.
// The two potion guides show these IDs in their crafting tables. Gem IDs and
// market names also match the PC EU snapshot. See docs/gear-character.md.
export const characterMaterials = [
  { id: 40764, name: "Sherekhan's Panacea", keys: ['0-0'], market: false },
  { id: 752251, name: 'Ash Halfmoon Kagtunak', keys: ['0-1'], market: false },
  { id: 752250, name: "Ron's Tintinnabulum", keys: ['0-2'], market: false },
  { id: 40766, name: "Narc's Crimson Tear", keys: ['1-0'], market: false },
  { id: 40769, name: "Markthanan's Gland", keys: ['1-1'], market: false },
  { id: 40765, name: "Valtarra's Clairvoyance", keys: ['1-2'], market: false },
  { id: 4453, name: 'Blood Ruby', keys: ['2-3', '3-4'], market: true },
  { id: 4456, name: 'Ocean Sapphire', keys: ['2-4', '3-5'], market: true },
  { id: 4459, name: 'Gold Topaz', keys: ['2-5', '3-6', '5-4'], market: true },
  { id: 4462, name: 'Forest Emerald', keys: ['3-7'], market: true },
  { id: 4465, name: 'Star Diamond', keys: ['5-3'], market: true },
]
export const materialByToken = new Map(
  characterMaterials.flatMap((item) => item.keys.map((key) => [key, item] as const)),
)
