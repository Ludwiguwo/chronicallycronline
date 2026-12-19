import type { LifeGearItem, LifeSkill } from './lifeGear';

const romanTiers = ['Base', 'PRI', 'DUO', 'TRI', 'TET', 'PEN', 'HEX', 'SEP', 'OCT', 'NOV', 'DEC'];
const numberedTiers = ['Base', ...Array.from({ length: 15 }, (_, index) => `+${index + 1}`)];
const equipmentTiers = [...numberedTiers, ...romanTiers.slice(1, 6)];

const loggiaMastery = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 39, 45, 51, 57, 63, 70, 90, 130, 200, 280];
const blueMastery = [4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 50, 58, 66, 74, 80, 95, 125, 180, 250, 330];
const manosMastery = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 120, 160, 220, 300, 400];

function item(name: string, itemId: number, mastery?: number, lifeExp?: number, path?: string): LifeGearItem {
  const slug = path ?? name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { name, itemId, mastery, lifeExp, source: `https://bdodb.wiki/items/${slug}` };
}

type StatCurve = number | readonly number[] | undefined;

function variants(entry: LifeGearItem, tiers: readonly string[], mastery?: StatCurve, lifeExp?: StatCurve): LifeGearItem[] {
  return tiers.map((tierLabel, tier) => ({
    ...entry,
    tier,
    tierLabel,
    mastery: typeof mastery === 'number' ? mastery : mastery?.[tier],
    lifeExp: typeof lifeExp === 'number' ? lifeExp : lifeExp?.[tier],
    source: `${entry.source}?level=${tier}`,
  }));
}

type AccessoryKind = 'Ring' | 'Earring' | 'Belt' | 'Necklace';

const accessorySlots: Readonly<Record<string, AccessoryKind | undefined>> = {
  ring1: 'Ring', ring2: 'Ring', earring1: 'Earring', earring2: 'Earring', belt: 'Belt', necklace: 'Necklace',
};

const accessoryIds = {
  Ring: [705503, 705507, 705511, 697207, 705535],
  Earring: [705502, 705506, 705510, 697206, 705534],
  Belt: [705504, 705508, 705512, 697208, 705536],
  Necklace: [705501, 705505, 705509, 697205, 705533],
} as const;

// The shared set lists Manos and Preonne. Floramos item descriptions grant the same set effect.
// https://bdodb.wiki/sets/manos-preonne-effect
export const lifeGearManosAccessoryIds: ReadonlySet<number> = new Set(
  Object.values(accessoryIds).flatMap(([, , manos, floramos, preonne]) => [manos, floramos, preonne]),
);

function accessories(kind: AccessoryKind): LifeGearItem[] {
  const [loggia, geranoa, manos, floramos, preonne] = accessoryIds[kind];
  const minor = kind === 'Ring' || kind === 'Earring';
  const hasExp = kind !== 'Belt';
  const standardTiers = romanTiers.slice(0, 6);
  return [
    ...variants(item(`Loggia ${kind}`, loggia), standardTiers,
      minor ? [4, 8, 16, 24, 32, 50] : [5, 10, 18, 28, 40, 60], hasExp ? [1, 1, 2, 2, 3, 3] : undefined),
    ...variants(item(`Geranoa ${kind}`, geranoa), standardTiers,
      minor ? [6, 12, 22, 36, 55, 95] : [8, 14, 26, 45, 70, 110], hasExp ? [1, 2, 3, 4, 5, 6] : undefined),
    ...variants(item(`Manos ${kind}`, manos), standardTiers,
      minor ? [10, 25, 40, 65, 90, 125] : [15, 30, 50, 75, 105, 150], hasExp ? [2, 4, 6, 8, 10, 12] : undefined),
    item(`Floramos ${kind}`, floramos, minor ? 65 : 75, hasExp ? 8 : undefined),
    ...variants(item(`Preonne ${kind}`, preonne), romanTiers,
      minor ? [65, 70, 80, 90, 100, 110, 125, 150, 175, 200, 225] : [75, 85, 95, 105, 115, 130, 150, 175, 200, 225, 250],
      [8, 8, 8, 10, 10, 10, 12, 12, 12, 12, 12]),
  ];
}

type ItemIdentity = readonly [name: string, id: number];
type MasteryGear = readonly [loggia: ItemIdentity, blue: ItemIdentity, manos: ItemIdentity];

function masteryGear(gear: MasteryGear, exp: readonly StatCurve[] = []): LifeGearItem[] {
  const [loggia, blue, manos] = gear;
  return [
    ...variants(item(...loggia), equipmentTiers, loggiaMastery, exp[0]),
    ...variants(item(...blue), equipmentTiers, blueMastery, exp[1]),
    ...variants(item(...manos), equipmentTiers, manosMastery, exp[2]),
  ];
}

const clothes: Partial<Record<LifeSkill, MasteryGear>> = {
  Gathering: [["Loggia Gatherer's Clothes", 705513], ["Carta Gatherer's Clothes", 705515], ["Manos Gatherer's Clothes", 705517]],
  Fishing: [["Loggia Fisher's Clothes", 705107], ["Crio Fisher's Clothes", 705074], ["Manos Fisher's Clothes", 705052]],
  Hunting: [["Loggia Hunter's Clothes", 705109], ["Robeau Hunter's Clothes", 705076], ["Manos Hunter's Clothes", 705022]],
  Cooking: [["Loggia Cook's Clothes", 705119], ["Roroju Cook's Clothes", 705086], ["Manos Cook's Clothes", 705037]],
  Alchemy: [["Loggia Alchemist's Clothes", 705114], ["Gorgath Alchemist's Clothes", 705081], ["Manos Alchemist's Clothes", 705047]],
  Processing: [["Loggia Craftsman's Clothes", 705514], ["Carta Craftsman's Clothes", 705516], ["Manos Craftsman's Clothes", 705518]],
  Training: [["Loggia Trainer's Clothes", 705148], ["Izaro Trainer's Clothes", 705153], ["Manos Trainer's Clothes", 705015]],
  Sailing: [["Loggia Sailor's Clothes", 705108], ["Srulk Sailor's Clothes", 705075], ["Manos Sailor's Clothes", 705032]],
};

const gatheringTools: Readonly<Record<string, MasteryGear | undefined>> = {
  axe: [['Loggia Lumbering Axe', 720520], ['Dostter Steel Lumbering Axe', 720508], ['Manos Lumbering Axe', 16481]],
  fluidCollector: [['Loggia Fluid Collector', 720521], ['Dostter Steel Fluid Collector', 720509], ['Manos Fluid Collector', 16482]],
  hoe: [['Loggia Hoe', 720519], ['Dostter Steel Hoe', 16540], ['Manos Hoe', 16479]],
  pickaxe: [['Loggia Pickaxe', 720524], ['Dostter Steel Pickaxe', 720512], ['Manos Pickaxe', 16847]],
  tanningKnife: [['Loggia Tanning Knife', 720522], ['Dostter Steel Tanning Knife', 720510], ['Manos Tanning Knife', 16486]],
  butcherKnife: [['Loggia Butcher Knife', 720523], ['Dostter Steel Butcher Knife', 720511], ['Manos Butcher Knife', 16487]],
};

const tools: Partial<Record<LifeSkill, MasteryGear>> = {
  Fishing: [['Loggia Fishing Chair', 705537], ["Crio Fisher's Chair", 705538], ['Manos Fishing Chair', 705539]],
  Hunting: [['Loggia Hunting Bag', 705540], ['Robeau Hunting Bag', 705541], ['Manos Hunting Bag', 705542]],
  Cooking: [['Loggia Ladle', 705543], ['Roroju Ladle', 705544], ['Manos Ladle', 705545]],
  Alchemy: [['Loggia Flask', 705546], ['Gorgath Flask', 705547], ['Manos Flask', 705548]],
  Processing: [['Loggia Processing Stone', 768088], ['Techthon Processing Stone', 768087], ['Manos Processing Stone', 768086]],
  Training: [['Loggia Riding Crop', 705154], ['Izaro Riding Crop', 705155], ['Manos Riding Crop', 705156]],
};

const voyageLogs: MasteryGear = [
  ['Loggia Sailing Log', 760941], ['Srulk Sailing Log', 760942], ['Manos Sailing Log', 760943],
];

const stones = [
  item('Imperfect Alchemy Stone of Life', 45265),
  item('Life Spirit Stone', 45302),
  item('Sturdy Alchemy Stone of Life', 45280),
  item('Sharp Alchemy Stone of Life', 45284),
  item('Resplendent Alchemy Stone of Life', 45288),
  item('Splendid Alchemy Stone of Life', 45292),
  item('Shining Alchemy Stone of Life', 45296),
  item("Treant's Tear", 721092, undefined, 30),
  item("Khan's Heart: Life", 45514, 25, 30),
  item("Resplendent Khan's Heart: Life", 761848, 25, 30),
  item("Splendid Khan's Heart: Life", 761849, 25, 30),
  item("Shining Khan's Heart: Life", 761850, 25, 30),
  item("[Event] Stella's Spirit Stone (7 Days)", 750472, 100),
];

const artifactIds: Record<LifeSkill, readonly [exp: number, mastery?: number]> = {
  Gathering: [735356, 735367],
  Fishing: [735357, 735368],
  Hunting: [735358, 735369],
  Cooking: [735359, 735370],
  Alchemy: [735360, 735371],
  Processing: [735361, 735372],
  Training: [735362, 735373],
  Trading: [735363],
  Farming: [735364],
  Sailing: [735365, 735374],
  Bartering: [735366],
};

function artifacts(skill: LifeSkill): LifeGearItem[] {
  const [exp, mastery] = artifactIds[skill];
  const options = [
    item("Sethra's Artifact - Life EXP", 735351, undefined, 3),
    item("Sethra's Artifact - Life Skill Mastery", 735352, 7),
    item("Margahan's Artifact", 933501),
    item(`Sethra's Artifact - ${skill === 'Bartering' ? 'Barter' : skill} EXP`, exp, undefined, 5),
  ];
  if (mastery !== undefined) options.push(item(`Sethra's Artifact - ${skill} Mastery`, mastery, 10));
  if (skill === 'Gathering') options.push(item("Sethra's Artifact - Gathering Item Drop Rate", 735353));
  if (skill === 'Processing') options.push(item("Sethra's Artifact - Processing Success Rate", 735354));
  if (skill === 'Training') options.push(item("Sethra's Artifact - Mount EXP", 735355));
  return options;
}

const starterClothes: Partial<Record<LifeSkill, readonly ItemIdentity[]>> = {
  Gathering: [["Apprentice Gatherer's Uniform", 14048], ["Skilled Gatherer's Uniform", 14049], ["Professional Gatherer's Uniform", 14050]],
  Fishing: [["Apprentice Fisher's Uniform", 14069], ["Skilled Fisher's Uniform", 14070], ["Professional Fisher's Uniform", 14071]],
  Hunting: [["Hunter's Clothes", 14013]],
  Cooking: [["Cook's Clothes", 14007]],
  Alchemy: [["Alchemist's Clothes", 14001]],
  Processing: [["Craftsman's Clothes", 14004]],
  Training: [["Trainer's Clothes", 14010]],
  Trading: [["Apprentice Trader's Clothes", 14016], ["Skilled Trader's Clothes", 14017], ["Professional Trader's Clothes", 14018]],
  Farming: [["Farmer's Clothes", 14072]],
  Sailing: [["Apprentice Sailor's Clothes", 14073], ["Skilled Sailor's Clothes", 14074], ["Professional Sailor's Clothes", 14075]],
};

const demiharTools: Readonly<Record<string, ItemIdentity | undefined>> = {
  axe: ['Demihar Lumbering Axe', 732963],
  fluidCollector: ['Demihar Fluid Collector', 732964],
  hoe: ['Demihar Hoe', 732962],
  pickaxe: ['Demihar Pickaxe', 732967],
  tanningKnife: ['Demihar Tanning Knife', 732965],
  butcherKnife: ['Demihar Butcher Knife', 732966],
};

const loggiaClothesExp = [3, 3, 3, 3, 6, 6, 6, 6, 6, 6, 6, 9, 9, 9, 9, 9, 12, 12, 15, 20, 28];
const blueClothesExp = [4, 4, 4, 4, 8, 8, 8, 8, 8, 8, 8, 12, 12, 12, 12, 12, 16, 16, 20, 25, 33];
const manosClothesExp = [5, 5, 5, 5, 10, 10, 10, 10, 10, 10, 10, 15, 15, 15, 15, 15, 20, 20, 25, 30, 40];

function clothesOptions(skill: LifeSkill): LifeGearItem[] {
  const options = (starterClothes[skill] ?? []).map(([name, id]) => item(name, id));
  const gear = clothes[skill];
  if (gear) options.push(...masteryGear(gear, [loggiaClothesExp, blueClothesExp, manosClothesExp]));
  if (skill === 'Trading' || skill === 'Farming') {
    const entry = skill === 'Trading'
      ? item("Silver Embroidered Trader's Clothes", 14021)
      : item("Silver Embroidered Farmer's Clothes", 14028);
    options.push(...variants(entry, romanTiers.slice(0, 6), undefined, [5, 10, 15, 20, 25, 40]));
  }
  return options;
}

const fishingEquipment = {
  fishingRod: [
    item('Fishing Rod', 16141),
    item('Old Fishing Rod', 16150),
    item("Adventurer's Fishing Rod", 66757),
    item("Fughar's Fishing Rod", 768922),
    item('Thick Fishing Rod', 16147),
    item('Steel Fishing Rod', 16151),
    item('Golden Fishing Rod', 16152),
    item('Triple-Float Fishing Rod', 16153),
    ...variants(item('Balenos Fishing Rod', 16162), numberedTiers.slice(0, 11)),
    ...variants(item('Epheria Fishing Rod', 16163), numberedTiers.slice(0, 11)),
    ...variants(item('Calpheon Fishing Rod', 16164), numberedTiers.slice(0, 11)),
    ...variants(item('Mediah Fishing Rod', 16165), numberedTiers.slice(0, 11)),
    ...variants(item('Florin Fishing Rod', 16166), numberedTiers.slice(0, 11)),
    item('Terrmian Fishing Rod', 16441),
    item("Grandpa Cron's Fishing Rod", 767158, 100),
    item('Cool Wind Fishing Rod', 767187, 100),
    item('Dreamy Starlight Fishing Rod (30 Days)', 767277, 100),
    item("Crio's Miraculous Fishing Rod", 767671, 100),
  ],
  float: [
    ...variants(item('Ash Tree Float', 16167), numberedTiers.slice(0, 11)),
    ...variants(item('Maple Float', 16168), numberedTiers.slice(0, 11)),
    ...variants(item('Cedar Float', 16169), numberedTiers.slice(0, 11)),
    item('Palm tree Float', 16170),
  ],
  harpoon: [item('Thin Harpoon', 16154), item('Thick Harpoon', 16155)],
};

const enhanceableMatchlocks: readonly ItemIdentity[] = [
  ['[Hunting] Beginner Matchlock', 16157],
  ['[Hunting] Apprentice Matchlock', 16158],
  ['[Hunting] Skilled Matchlock', 16159],
  ['[Hunting] Professional Matchlock', 16160],
  ['[Hunting] Artisan Matchlock', 16161],
  ['[Hunting] Master Matchlock', 56220],
  ['[Hunting] Gauche Master Matchlock', 56258],
];

const huntingEquipment = {
  matchlock: [
    ...enhanceableMatchlocks.flatMap(([name, id]) => variants(item(name, id), numberedTiers.slice(0, 11))),
    item("Adventurer's Matchlock", 66758),
    item("Lando's Matchlock", 66136),
    item('Delphe Knight Matchlock', 56223),
    item('Vahmalkea Matchlock', 56230),
    item('Verti Matchlock', 43962),
  ],
  sniperRifle: [
    ...variants(item('[Hunting] Sniper Rifle', 56133), numberedTiers.slice(0, 11)),
    ...variants(item('[Hunting] Marni Sniper Rifle', 56519), numberedTiers.slice(0, 11)),
    ...variants(item('[Hunting] Gauche Marni Sniper Rifle', 56520), numberedTiers.slice(0, 11)),
  ],
};

const fishingCarriers = [
  item("Lil' Otter Fishing Carrier", 830150, 100, 20),
  item("Lil' Papu Fishing Carrier", 830349, 100, 20),
];

const cookchemyCarriers = [
  item("Lil' Otter Cookchemy Carrier", 830401, 100, 20),
  item("Lil' Papu Cookchemy Carrier", 830411, 100, 20),
];

type OutfitSlot = 'outfitHelmet' | 'outfitArmor' | 'outfitGloves' | 'outfitShoes';

// These names cover class variants. Individual class IDs and set bonuses are not shared.
const outfitPieces: Partial<Record<LifeSkill, Partial<Record<OutfitSlot, readonly LifeGearItem[]>>>> = {
  Fishing: {
    outfitHelmet: [{ name: "Splat Fisher's Hat", source: 'https://bdodb.wiki/items/splat-fishers-clothes-box' }],
    outfitArmor: [{ name: "Splat Fisher's Clothes", source: 'https://bdodb.wiki/items/splat-fishers-clothes-box' }],
  },
  Hunting: {
    outfitHelmet: [{ name: 'Bear Necessities Hat', source: 'https://bdodb.wiki/items/bear-necessities-knot' }],
    outfitArmor: [{ name: 'Bear Necessities Clothes', source: 'https://bdodb.wiki/items/bear-necessities-knot' }],
  },
  Cooking: {
    outfitHelmet: [{ name: 'Canape Hat', source: 'https://bdodb.wiki/items/canape-knot' }],
    outfitArmor: [{ name: 'Canape Clothes', source: 'https://bdodb.wiki/items/canape-knot' }],
    outfitShoes: [{ name: 'Canape Shoes', source: 'https://bdodb.wiki/items/canape-knot' }],
  },
  Alchemy: {
    outfitHelmet: [{ name: 'Pavilla Hat', source: 'https://bdodb.wiki/items/witch-pavilla-hat' }],
    outfitArmor: [{ name: 'Pavilla Clothes', source: 'https://bdodb.wiki/items/witch-pavilla-clothes' }],
  },
  Processing: {
    outfitHelmet: [
      { name: 'Venecil Hair Ornament', source: 'https://bdodb.wiki/items/witch-venecil-hair-ornament' },
      { name: 'Karki Hat', source: 'https://bdodb.wiki/items/venecil-karki-knot' },
    ],
    outfitArmor: [
      { name: 'Venecil Dress', source: 'https://bdodb.wiki/items/witch-venecil-dress' },
      { name: 'Karki Suit', source: 'https://bdodb.wiki/items/venecil-karki-knot' },
    ],
    outfitGloves: [{ name: 'Venecil Gloves', source: 'https://bdodb.wiki/items/witch-venecil-gloves' }],
    outfitShoes: [{ name: 'Venecil Shoes', source: 'https://bdodb.wiki/items/witch-venecil-shoes' }],
  },
  Training: {
    outfitHelmet: [{ name: 'Venia Riding Hat', source: 'https://bdodb.wiki/items/nova-venia-costume-set' }],
    outfitArmor: [{ name: 'Venia Riding Attire', source: 'https://bdodb.wiki/items/nova-venia-costume-set' }],
  },
  Farming: {
    outfitHelmet: [{ name: 'Agris Hat', source: 'https://bdodb.wiki/items/agris-knot' }],
    outfitArmor: [{ name: 'Agris Clothes', source: 'https://bdodb.wiki/items/agris-knot' }],
  },
};

export function lifeGearCatalog(skill: LifeSkill, slot: string): LifeGearItem[] {
  const accessory = Object.hasOwn(accessorySlots, slot) ? accessorySlots[slot] : undefined;
  if (accessory) return accessories(accessory);
  if (slot === 'artifact1' || slot === 'artifact2') return artifacts(skill);
  if (slot === 'stone') return stones.map(entry => ({ ...entry }));
  if (slot === 'orb') return variants(item('Evergreen Orb', 933601), numberedTiers,
    undefined, [4, 8, 12, 16, 20, 24, 30, 36, 42, 48, 55, 62, 69, 76, 83, 90]);
  if (slot === 'book' && skill === 'Sailing') return masteryGear(voyageLogs, [3, 5, 10]);
  if (slot === 'clothes') return clothesOptions(skill);
  if (slot === 'back') {
    const carriers = skill === 'Fishing' ? fishingCarriers : skill === 'Cooking' || skill === 'Alchemy' ? cookchemyCarriers : [];
    return carriers.map(entry => ({ ...entry }));
  }
  if (slot === 'outfitHelmet' || slot === 'outfitArmor' || slot === 'outfitGloves' || slot === 'outfitShoes') {
    return (outfitPieces[skill]?.[slot] ?? []).map(entry => ({ ...entry }));
  }
  if (skill === 'Fishing' && (slot === 'fishingRod' || slot === 'float' || slot === 'harpoon')) {
    return fishingEquipment[slot].map(entry => ({ ...entry }));
  }
  if (skill === 'Hunting' && (slot === 'matchlock' || slot === 'sniperRifle')) {
    return huntingEquipment[slot].map(entry => ({ ...entry }));
  }
  if (slot === 'tool') {
    const gear = tools[skill];
    if (gear) {
      const options = masteryGear(gear, ['Fishing', 'Hunting', 'Cooking', 'Alchemy'].includes(skill) ? [10, 20, 30] : []);
      if (skill === 'Fishing') options.push(item("Crio's Fishing Chair (3 Days)", 12831));
      return options;
    }
  }
  if (skill === 'Gathering' && Object.hasOwn(gatheringTools, slot)) {
    const gear = gatheringTools[slot];
    const demihar = demiharTools[slot];
    if (gear && demihar) return [...masteryGear(gear), item(...demihar, undefined, 50)];
  }
  return [];
}
