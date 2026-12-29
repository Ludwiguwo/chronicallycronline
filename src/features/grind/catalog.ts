/** Dated PC NA/EU snapshots. The guides and updates disagree on some older spots.
 * Keep a citation for each zone and a separate date for the vendor price. */
import type { Activity, Session } from './session'
import { december, zoneEvidence, type ZoneEvidence } from './zoneUpdates.ts'

const guideDates: Record<number, string> = {
  69: 'Jan 2026',
  70: 'Aug 2025',
  358: 'Nov 2024',
  357: 'Nov 2024',
  356: 'Nov 2024',
  355: 'Feb 2026',
  348: 'Nov 2025',
  349: 'Nov 2025',
  350: 'Jan 2026',
  423: 'Mar 2026',
  346: 'Aug 2025',
  253: 'Feb 2026',
  159: 'Dec 2026',
  85: 'Jul 2026',
  145: 'Dec 2026',
  391: 'Jul 2025',
}
const patchDates: Record<number, string> = {
  1739: 'Sep 2021',
  3052: 'Apr 2022',
  3183: 'May 2022',
  8883: 'Jul 2025',
  8972: 'Aug 2025',
  9063: 'Sep 2025',
  9583: 'Jan 2026',
  9763: 'Feb 2026',
  9853: 'Mar 2026',
  10451: 'Aug 2026',
  10678: 'Oct 2026',
  10989: 'Dec 2026',
  11022: 'Dec 2026',
}
export function source(ref: number) {
  const page = ref < 1000
  return {
    date: page ? guideDates[ref] : patchDates[ref],
    url: page
      ? 'https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=' + ref
      : 'https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=' + ref + '&countryType=en-US',
  }
}

export type Spot = {
  name: string
  region: string
  source: number
  ap: number | null
  dp: number | null
  level?: number
  previousDp?: number
  adjusted?: boolean
  evidence?: ZoneEvidence
  drops: string[]
  marni: boolean
  party?: number
  cap?: number
  capRef?: number
  trash?: { name: string; price: number; source: number }
  alt?: { name: string; price: number }
  goal?: string
}
type Details = Partial<Pick<Spot, 'marni' | 'party' | 'cap' | 'capRef' | 'trash' | 'alt' | 'goal'>>
type Zone = [name: string, ap: number | null, dp: number | null, drops: string, options?: Details]
function territory(region: string, source: number, rows: Zone[]): Spot[] {
  return rows.map(([name, ap, dp, drops, config]) => ({
    name,
    region,
    source,
    ap,
    dp,
    drops: drops ? drops.split('|') : [],
    marni: false,
    ...config,
  }))
}
const marni = { marni: true }
const cap = (value: number, capRef = 8883) => ({ cap: value, capRef })
const trash = (name: string, price: number, source: number) => ({ trash: { name, price, source } })
const valencia = (name: string, price: number) => trash(name, price, 1739)
const forest = (name: string, price: number) => trash(name, price, 3183)
const hp = "Ornette's Spirit Essence"
const mp = "Odore's Spirit Essence"
const map = "Archaeologist's Map"
const compass = "Lafi Bedmountain's Upgraded Compass"
const telescope = "Lafi Bedmountain's Upgraded Telescope"

const guideSpots: Spot[] = [
  ...territory('Calpheon', 69, [
    ['Rhutum Outstation', 50, 130, 'Rhutum Elite Belt'],
    ['Catfishman Camp', 50, 120, "Treant Spirit's Whisper Earring"],
    ['Mansha Forest', 50, 100, 'Ogre Ring'],
    ['Hexe Sanctuary', 70, 140, "Witch's Earring"],
    ["Traitor's Graveyard", 140, 300, "Witch's Earring", marni],
    ['North Kaia Mountain', 120, 220, 'Tree Spirit Belt'],
    ["Star's End", 395, 460, 'Black Distortion Earring', marni],
    ['Abandoned Monastery', 260, 350, 'Dawn Earring', { party: 2, ...cap(856) }],
  ]),
  ...territory('Mediah', 70, [
    ['Abandoned Iron Mine', 70, 150, "Asula's Crimson Eye Necklace"],
    ['Wandering Rogue Den', 80, 160, 'Belt of Shultz the Gladiator'],
    ['Manes Hideout', 80, 160, 'Necklace of Shultz the Gladiator'],
    ['Helms Post', 90, 180, "Asula's Crimson Eye Ring"],
    ['Elric Shrine', 95, 180, "Asula's Crimson Eye Belt"],
    ['Sausan Garrison', 100, 180, ''],
    ["Soldier's Cemetery", 100, 180, 'Mesto Earring'],
    ['Hasrah Ancient Ruins', 110, 180, 'Ancient Weapon Core'],
    ['Shultz Guard', 210, 320, 'Belt of Shultz the Gladiator', { party: 3 }],
    ['Kratuga Ancient Ruins', 230, 300, "Tungrad Earring|Laytenn's Power Stone", { ...marni, ...cap(756) }],
  ]),
  ...territory('Valencia', 358, [
    ['Bashim Base', 100, 180, '', { ...marni, ...valencia('Bashim Mane', 14800) }],
    ['Desert Naga Temple', 100, 180, "Serap's Necklace", { ...marni, ...valencia("Desert Naga's Webfoot", 12700) }],
    ['Titium Valley', 100, 180, "Serap's Necklace", { ...marni, ...valencia("Desert Fogan's Helmet Shard", 14500) }],
    [
      'Cadry Ruins',
      140,
      160,
      "Ring of Cadry Guardian|Serap's Necklace",
      { ...marni, ...valencia("Cadry's Token", 15700) },
    ],
    [
      'Crescent Shrine',
      140,
      160,
      "Ring of Crescent Guardian|Serap's Necklace",
      { ...marni, ...valencia('Token of Crescent', 10600) },
    ],
    ["Gahaz Bandits' Lair", 140, 180, "Serap's Necklace", { ...marni, ...valencia('Gahaz Seal', 16100) }],
    ['Waragon Nest', 150, 220, '', { party: 3, ...valencia('Stone Waragon Hide', 10000) }],
    ['Centaurus Herd', 180, 200, 'Centaurus Belt', { ...marni, ...valencia('Centaurus Mane', 21900) }],
    ['Basilisk Den', 190, 220, "Basilisk's Belt", { party: 3, ...valencia('Basilisk Scale', 8300) }],
    [
      'Roud Sulfur Mine',
      190,
      240,
      "Sicil's Necklace|Map of Unknown Piece",
      { ...marni, ...valencia('Sulfur Fragment', 18600), goal: map },
    ],
    [
      'Pila Ku Jail',
      190,
      240,
      "Sicil's Necklace|Map of Unknown Piece",
      { ...marni, ...valencia("Warder's Token Piece", 16400), goal: map },
    ],
    ['Aakman Temple', 230, 300, 'Tungrad Earring|Upgraded Compass Parts', { ...marni, goal: compass }],
    ['Hystria Ruins', 230, 300, 'Tungrad Necklace|Upgraded Compass Parts', { ...marni, ...cap(756), goal: compass }],
  ]),
  ...territory('Kamasylvia', 357, [
    ['Fadus Habitat', 120, 180, '', { ...marni, ...forest('Fadus Armor Fragment', 9671) }],
    ["Polly's Forest", 140, 250, "Manos Craftsman's Clothes", { ...marni, ...forest('Mushroom Hypha', 9720) }],
    [
      'Navarn Steppe',
      190,
      260,
      "Griffon's Helmet|Valtarra's Memory",
      { ...forest('Feather Wolf Tail', 3020), goal: mp },
    ],
    [
      'Mirumok Ruins',
      190,
      260,
      'Valtarra Eclipsed Belt',
      { party: 3, ...cap(560), ...forest('Degraded Wood Fragment', 18200) },
    ],
    [
      'Forest Ronaros Area',
      190,
      270,
      'Forest Ronaros Ring|Tranquil Tinniolum',
      { ...marni, ...forest('Hoof of Forest Ronaros', 13490), goal: hp },
    ],
    [
      'Manshaum Forest',
      190,
      270,
      "Narc Ear Accessory|Narc's Solace",
      { ...marni, ...forest('Narc Magic Mark', 12770), goal: mp },
    ],
    [
      'Gyfin Rhasia Temple (Upper)',
      250,
      320,
      'Tungrad Belt|Tungrad Necklace',
      { party: 5, ...cap(825), ...forest('Fragment of Bronze Artifact', 16700) },
    ],
    ['Gyfin Rhasia Temple (Underground)', 290, 380, 'Tungrad Belt|Tungrad Necklace', { ...marni, ...cap(1030) }],
    ['Ash Forest', 300, 390, 'Deboreka Necklace', { ...marni, ...cap(1130) }],
  ]),
  ...territory('Drieghan', 356, [
    [
      'Tshira Ruins',
      140,
      160,
      "Eye of the Ruins Ring|Katzvariak's Venom",
      { ...marni, ...forest('Swamp Leaves', 8820), alt: { name: 'Mud Stained Branch', price: 4902 }, goal: mp },
    ],
    [
      'Blood Wolf Settlement',
      180,
      210,
      "Eye of the Ruins Ring|Blood Wolf's Oath",
      { ...marni, ...forest('Blood Wolf Mane', 7764), alt: { name: 'Blood Wolf Tooth', price: 5960 }, goal: hp },
    ],
    [
      'Sherekhan Necropolis (Day)',
      190,
      230,
      "Orkinrad's Belt|Dragon's Fang",
      { ...marni, ...forest('Token of Bravery', 12750), goal: hp },
    ],
    [
      'Sherekhan Necropolis (Night)',
      190,
      230,
      "Orkinrad's Belt|Dragon's Fang",
      { ...forest('Medal of Bravery', 57777), goal: hp },
    ],
  ]),
  ...territory('Balenos', 355, [
    ['Protty Cave', 170, 200, 'Rainbow Coral Ring', marni],
    [
      'Sycraia Ruins (Upper)',
      300,
      400,
      'Deboreka Ring|Tungrad Ring',
      { ...cap(1130, 9763), ...trash('Destroyed Ancient Weapon Power Stone', 33800, 9763) },
    ],
    [
      'Sycraia Ruins (Lower)',
      395,
      460,
      'Sycraia Shard|Tungrad Ring',
      { ...marni, ...cap(1935, 9763), ...trash('Underwater Ancient Weapon Power Stone', 107900, 9763) },
    ],
  ]),
  ...territory('Eternal Winter', 348, [
    ['Winter Tree Fossil', 250, 320, ''],
    ['Winter Tree Fossil (Hard)', 280, 350, ''],
    ["Murrowak's Labyrinth", 260, 350, 'Flame of Frost', cap(856)],
    ['Jade Starlight Forest', 270, 350, 'Flame of Frost|Embers of Frost', { ...marni, ...cap(950) }],
    ["Erethea's Limbo", 250, 320, 'Flame of Frost'],
  ]),
  ...territory("O'dyllita", 349, [
    ['Thornwood Forest', 230, 320, "Ominous Ring|Quturan's Left Lung", { ...marni, ...cap(756) }],
    ['Tunkuta', 250, 360, "Turo's Belt|Flame of Despair|Embers of Despair", cap(825)],
    ["Olun's Valley", 290, 380, "Deboreka Earring|Rich Merchant's Ring Piece", { party: 3, ...cap(1030) }],
    ['Crypt of Resting Thoughts', 300, 400, "Deboreka Belt|Quturan's Right Lung", { ...marni, ...cap(1130) }],
  ]),
  ...territory('Ulukita', 350, [
    [
      'City of the Dead',
      320,
      380,
      'Origin of Dark Hunger|Essence of Devouring',
      { ...marni, ...cap(1295), goal: telescope },
    ],
    [
      'Tungrad Ruins',
      330,
      410,
      'Origin of Dark Hunger|Essence of Devouring',
      { ...marni, ...cap(1395), goal: telescope },
    ],
    [
      "Darkseekers' Retreat",
      340,
      430,
      "Kabua's Artifact|Flame of Resonance|Embers of Resonance",
      { ...marni, ...cap(1490), goal: telescope },
    ],
    [
      'Yzrahid Highlands',
      310,
      420,
      "Kabua's Artifact|Flame of Resonance|Embers of Resonance",
      { ...marni, ...cap(1180) },
    ],
  ]),
  ...territory('Morning Light', 423, [
    ['Honglim Base', 270, 360, 'Dawn Crystal', cap(950)],
    ['Dokkebi Forest', 335, 420, 'Dawn Crystal', cap(1445)],
    ['Golden Pig Cave', 345, 438, 'Dawn Crystal', cap(1540)],
  ]),
  ...territory('Morning Light', 10989, [['Fortunate Golden Pig Cave', 350, null, '', cap(1490)]]),
  ...territory('Serendia', 3052, [
    ['[Elvia] Biraghi Den', null, null, "Predator's Roots", marni],
    ['[Elvia] Altar Imp Habitat', null, null, "Predator's Roots", { party: 2 }],
    ['[Elvia] Swamp Fogan Habitat', null, null, "Predator's Roots", marni],
    ['[Elvia] Swamp Naga Habitat', null, null, "Predator's Roots", marni],
    ['[Elvia] Castle Ruins', null, null, "Predator's Roots", { party: 3 }],
    ['[Elvia] Orc Camp', 280, null, "Predator's Roots", marni],
    ['[Elvia] Bloody Monastery', 280, null, "Predator's Roots", marni],
  ]),
  ...territory('Calpheon', 253, [
    ['[Elvia] Saunil Camp', null, null, '', marni],
    ['[Elvia] Rhutum Outstation', null, null, '', marni],
  ]),
  ...territory('Calpheon', 8883, [
    ['[Elvia] Primal Giant Post', 280, null, 'Black Distortion Earring|Caphras Stone', { ...marni, ...cap(1000) }],
    ['[Elvia] Hexe Sanctuary', 300, null, 'Black Distortion Earring|Caphras Stone', { ...marni, ...cap(1130) }],
    ['[Elvia] Quint Hill', 320, null, 'Caphras Stone', { ...marni, ...cap(1295) }],
  ]),
  ...territory('Atoraxxion', 8883, [['[Elvia] Orzekea', 350, null, '', cap(1595)]]),
  ...territory('Valencia', 346, [
    ['[Dehkia] Aakman Temple', 300, 400, '', cap(1130)],
    ['[Dehkia] Hystria Ruins', 300, 400, '', cap(1130)],
    ['[Dehkia] Pila Ku Jail', 300, 400, '', cap(1130)],
    ['[Dehkia] Roud Sulfur Mine', 300, 400, '', cap(1130)],
    ['[Dehkia] Crescent Shrine', 325, 400, '', cap(1350)],
    ['[Dehkia] Cadry Ruins', 330, 400, '', cap(1395)],
  ]),
  ...territory("O'dyllita", 346, [
    ['[Dehkia] Tunkuta', 310, 400, '', { party: 2, ...cap(1180) }],
    ['[Dehkia] Thornwood Forest', 310, 400, '', cap(1180)],
    ["[Dehkia] Olun's Valley", 325, 400, '', { party: 3, ...cap(1350) }],
    ["[Dehkia II] Olun's Valley", 340, 430, '', { party: 3, ...cap(1490) }],
  ]),
  ...territory('Calpheon', 346, [['[Dehkia] Cyclops Land', 310, 400, '', cap(1180)]]),
  ...territory('Kamasylvia', 346, [
    ['[Dehkia] Ash Forest', 325, 410, '', cap(1350)],
    ['[Dehkia II] Ash Forest', 345, 430, '', cap(1540)],
  ]),
  ...territory('Kamasylvia', 9583, [
    [
      '[Dehkia] Mirumok Ruins',
      350,
      427,
      'Deboreka Belt',
      { party: 3, ...cap(1595, 9583), ...trash('Tainted Wood Fragment', 101500, 9583) },
    ],
    [
      '[Dehkia] Gyfin Rhasia Temple (Upper)',
      370,
      440,
      '',
      { party: 3, ...cap(1680, 9583), ...trash('Tainted Bronze Fragment', 125900, 9583) },
    ],
  ]),
  ...territory('Edania', 8972, [
    ['Aetherion Castle', 350, 427, '', trash('Chilled Soul Piece', 105640, 8972)],
    ['Nymphamaré Castle', 370, 440, '', trash('Contaminated Coral Piece', 116200, 8972)],
    ['Orbita Castle', 380, 450, '', trash('Lightlost Core', 140600, 8972)],
  ]),
  ...territory('Edania', 9063, [
    ['Tenebraum Castle', 390, 450, '', trash('Ancient Soldier Fragment', 147630, 9063)],
    ['Zephyros Castle', 395, 460, '', trash('Hardened Lava Chunk', 126980, 9063)],
  ]),
  ...territory('Edania', 9853, [
    [
      'Dark Energy Floodlands',
      385,
      450,
      'Deboreka Necklace|Deboreka Earring|Deboreka Belt|Deboreka Ring',
      {
        party: 3,
        ...cap(1880, 9853),
        ...trash('Tainted Armor Fragment', 100507, 9853),
        alt: { name: 'Faded Dark Energy', price: 597680 },
      },
    ],
  ]),
  ...territory('Inner Edania', 10451, [
    ['Aphrodon Temple', 400, 470, '', trash('Branch of Abundance', 155127, 10451)],
    ['Hermesia Inner Castle', 405, 485, '', trash('Black Crystal Fragment', 160539, 10451)],
    ['Magaia Temple', 410, 490, '', trash("Elion Follower's Helmet", 181042, 10451)],
    ['Aresion Temple', 415, 495, '', trash('Scorched Belt Ornament', 182049, 10451)],
    ['Scales of Judgment', 415, 500, '', { party: 3, ...trash("Elion Follower's Mark", 186458, 10451) }],
    ['Event Horizon', 420, 505, '', trash('Broken Gloves of the Void', 196501, 10451)],
  ]),
]
// Regional guide recommendations collected separately from the numerical
// caps. Only attach a level to a matching version of a zone.
const guideLevels: Record<string, number> = {
  'Rhutum Outstation': 50,
  'Catfishman Camp': 49,
  'Mansha Forest': 48,
  'Hexe Sanctuary': 50,
  "Traitor's Graveyard": 56,
  'North Kaia Mountain': 56,
  'Abandoned Monastery': 62,
  'Abandoned Iron Mine': 52,
  'Wandering Rogue Den': 52,
  'Manes Hideout': 52,
  'Helms Post': 52,
  'Elric Shrine': 53,
  'Sausan Garrison': 54,
  "Soldier's Cemetery": 55,
  'Hasrah Ancient Ruins': 55,
  'Shultz Guard': 58,
  'Kratuga Ancient Ruins': 61,
  'Bashim Base': 56,
  'Desert Naga Temple': 56,
  'Titium Valley': 56,
  'Cadry Ruins': 57,
  'Crescent Shrine': 57,
  "Gahaz Bandits' Lair": 57,
  'Waragon Nest': 57,
  'Centaurus Herd': 57,
  'Basilisk Den': 57,
  'Roud Sulfur Mine': 58,
  'Pila Ku Jail': 58,
  'Aakman Temple': 60,
  'Hystria Ruins': 60,
  'Fadus Habitat': 56,
  "Polly's Forest": 56,
  'Navarn Steppe': 58,
  'Mirumok Ruins': 59,
  'Forest Ronaros Area': 59,
  'Manshaum Forest': 59,
  'Gyfin Rhasia Temple (Upper)': 60,
  'Gyfin Rhasia Temple (Underground)': 62,
  'Ash Forest': 62,
  'Tshira Ruins': 56,
  'Blood Wolf Settlement': 57,
  'Sherekhan Necropolis (Day)': 58,
  'Thornwood Forest': 60,
  Tunkuta: 61,
  "Olun's Valley": 62,
  'Crypt of Resting Thoughts': 62,
  'Protty Cave': 57,
  'Sycraia Ruins (Upper)': 62,
  'Sycraia Ruins (Lower)': 62,
  'Winter Tree Fossil': 60,
  'Winter Tree Fossil (Hard)': 61,
  "Murrowak's Labyrinth": 61,
  'Jade Starlight Forest': 61,
  "Erethea's Limbo": 60,
  'City of the Dead': 61,
  'Tungrad Ruins': 63,
  "Darkseekers' Retreat": 63,
  'Yzrahid Highlands': 63,
  'Honglim Base': 61,
  'Dokkebi Forest': 61,
  'Golden Pig Cave': 61,
  'Sherekhan Necropolis (Night)': 58,
}

// Apply the same revisions to the grind journal, zone comparison, Combat
// EXP, gear targets and the Companion. Keep old guide DP for reference only
// when a patch rebalanced the actual monsters and gave no updated sheet DP.
export const spots: Spot[] = guideSpots.map((spot) => {
  const update = december[spot.name]
  const evidence = zoneEvidence[spot.name]
  const rebalanced = update?.[2] !== undefined
  return {
    ...spot,
    evidence,
    adjusted: !!update,
    level: update ? (update[0] ?? undefined) : guideLevels[spot.name],
    ap: update?.[1] ?? spot.ap,
    dp: rebalanced ? null : spot.dp,
    previousDp: rebalanced ? (spot.dp ?? undefined) : undefined,
    cap: update?.[2] ?? spot.cap,
    capRef: rebalanced ? 10989 : spot.capRef,
    drops: [...new Set([...spot.drops, ...(evidence?.drops ?? [])])],
    ...(spot.name === 'Gyfin Rhasia Temple (Underground)'
      ? trash('Bronze Fragment of Deep Delusion', 60524, 10989)
      : {}),
    ...(spot.name === 'Jade Starlight Forest' ? trash('Shining Starlit Jade Powder', 131278, 10989) : {}),
  }
})
export const spotIndex = new Map(spots.map((s) => [s.name, s]))
export const activitiesBySkill: Record<Session['skill'], string[]> = {
  Gathering: [
    'Lamb meat',
    'Wolf meat',
    'Deer meat',
    'Wolf hide',
    'Wolf blood',
    'Tree sap',
    'Lumbering',
    'Herbs',
    'Mining',
    'Water scooping',
    'Tanning',
  ],
  Fishing: ['Velia', 'Heidel', 'Grána', 'Altinova', 'Duvencrune', 'Margoria', 'Coastal fishing'],
  Hunting: [
    'Balenos Mountains',
    'Lake Kaia',
    'Quint Hill',
    'Areha Palm Forest',
    'Valtarra Mountains',
    'Khimut Great Forest',
    'Blue whale',
    'Fugitive Khalk',
    'Sniper hunting',
  ],
  Cooking: ['Imperial cooking', 'Beer', 'Pickled Vegetables', 'Vinegar', 'Honey Wine', 'Meat Croquette'],
  Alchemy: ['Imperial alchemy', 'Clear Liquid Reagent', 'Pure Powder Reagent', 'Elixirs', 'Draughts'],
  Processing: ['Chopping', 'Grinding', 'Heating', 'Shaking', 'Filtering', 'Drying', 'Manufacture'],
  Training: ['Horse taming', 'Horse breeding', 'Imperial horse delivery', 'Wagon training'],
  Farming: ['Crop harvest', 'Seed breeding', 'Strawberries', 'Peppers'],
  Sailing: ['Margoria', 'Sea monster hunting', "Oquilla's Eye", 'Sailing dailies'],
  Trading: ['Trade crates', 'Imperial fishing delivery'],
  Bartering: ['Island trade', 'Material refresh', 'Ship upgrades'],
}
export function choicesFor(mode: Activity, skill: Session['skill']) {
  switch (mode) {
    case 'pve':
      return spots.map((s) => s.name)
    case 'life':
      return activitiesBySkill[skill]
    case 'scrolls':
      return [
        'Ancient Relic Crystal Summon Scroll',
        'Pila Fe Scroll',
        'Cartian Spell',
        "Manshaum Narc's Stone",
        'Dark Rift',
      ]
    case 'dungeon':
      return [
        'Atoraxxion · Vahmalkea',
        'Atoraxxion · Sycrakea',
        'Atoraxxion · Yolunakea',
        'Atoraxxion · Orzekea',
        'Altar of Blood',
      ]
    case 'bosses':
      return [
        'Kzarka',
        'Karanda',
        'Kutum',
        'Nouver',
        'Vell',
        'Garmoth',
        'Offin',
        'Quint',
        'Muraka',
        'Black Shrine · Solo',
        'Black Shrine · Party',
        'Guild bosses',
      ]
  }
}
