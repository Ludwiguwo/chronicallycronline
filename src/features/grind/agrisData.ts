// Historical per-kill points, before the 24 Dec 2026 multiplier. Source
// numbers refer to PC NA/EU patch notes via catalog.source(). null is an
// explicit exclusion. An absent row says nothing about another monster.
export type CostGroup = [points: number | null, monster: string, ...others: string[]]
export type AgrisGuide = { source: number; groups: CostGroup[] }
export const agrisGuides: Record<string, AgrisGuide> = {
  'Jade Starlight Forest': {
    source: 10989,
    groups: [
      [42, 'Okjinsini Winter Keeper'],
      [21, 'Okjinsini Lamp Keeper'],
      [14, 'Okjinsini Brazier Keeper'],
      [240, '[Dreadwinter Possessed] Okjinsini Winter Keeper'],
      [120, '[Dreadwinter Possessed] Okjinsini Lamp Keeper'],
      [80, '[Dreadwinter Possessed] Okjinsini Brazier Keeper'],
    ],
  },
  '[Elvia] Primal Giant Post': {
    source: 8883,
    groups: [
      [5, 'Giant', 'Giant Brawler', 'Giant Combatant'],
      [7, '[Yearning] Giant', '[Yearning] Giant Brawler', '[Yearning] Giant Combatant'],
      [30, 'Giant Fighter'],
      [100, '[Boss] Gehaku'],
    ],
  },
  'Gyfin Rhasia Temple (Underground)': {
    source: 10989,
    groups: [
      [
        10,
        '[Fragment of Denial] Gyfin Rhasia Flamen',
        '[Fragment of Resolve] Gyfin Rhasia Guard',
        '[Fragment of Anger] Gyfin Rhasia Crusher',
      ],
      [
        22,
        '[Denial] Gyfin Rhasia Flamen',
        '[Resolve] Gyfin Rhasia Guard',
        '[Anger] Gyfin Rhasia Crusher',
        '[Despair] Gyfin Rhasia Decimator',
      ],
      [240, '[Ruinous] Butcher of Gyfin Rhasia'],
    ],
  },
  "Olun's Valley": {
    source: 8883,
    groups: [
      [60, "Golem's Left Arm"],
      [27, 'Boulder Golem', 'Rock Golem', 'Indomitable Golem'],
      [120, "Olun's Golem"],
    ],
  },
  'Ash Forest': {
    source: 8883,
    groups: [
      [34, 'Volkras'],
      [34, 'Barnas'],
      [12, 'Gairas'],
    ],
  },
  'Crypt of Resting Thoughts': {
    source: 8883,
    groups: [
      [10, '[Abyssal] Shadow Wolf', '[Possessed] Baby Rock Gargoyle', '[Possessed] Rock Gargoyle'],
      [
        10,
        '[Abyssal] Ahib Beast Trainer',
        '[Abyssal] Ahib Dark Chaser',
        '[Abyssal] Ahib Condemner',
        '[Abyssal] Ahib Dark Champion',
        '[Abyssal] Ahib Dark Mage',
      ],
      [100, '[Abyssal] Ahib Salun Bear Spearmaiden', '[Abyssal] Ahib Salun Wolf Spearmaiden'],
      [160, "[Burning One] Raz'nal", '[Abyssal] Dark Knight'],
    ],
  },
  '[Elvia] Hexe Sanctuary': {
    source: 8883,
    groups: [
      [
        4,
        'Skeleton',
        'Skeleton Archer',
        'Skeleton Warrior',
        'Skeleton Wolf',
        'Skeleton Lizard',
        '[Soulless] Skeleton Warrior',
      ],
      [
        27,
        '[Howling Dead] Green Orc Skeleton Warrior',
        '[Soul Harvester] Skeleton Witmirth',
        '[Unstable Soul] Green Orc Skeleton Warrior',
      ],
      [135, '[Queen of the Fallen] Hexe Marie'],
    ],
  },
  '[Dehkia] Aakman Temple': {
    source: 8883,
    groups: [
      [9, '[Elite] Aakman Elite Guardian', '[Controlled] Aakman Elite Guardian'],
      [7, '[Elite] Aakman Elite Watcher', '[Elite] Aakman Guardian'],
    ],
  },
  '[Dehkia] Hystria Ruins': {
    source: 8883,
    groups: [
      [
        6,
        '[Voidtouched Ancient Weapon] Kalqueesh',
        '[Voidtouched Ancient Weapon] Vodkhan',
        '[Voidtouched Ancient Weapon] Tanco',
        '[Voidtouched Safeguard Weapon] Tutuka',
      ],
      [13, '[Voidtouched Ancient Weapon] Tukar Balten', '[Voidtouched Ancient Weapon] Elten'],
    ],
  },
  '[Dehkia] Pila Ku Jail': {
    source: 8883,
    groups: [
      [15, '[Voidtouched Prisoner] Sordid Deportee', '[Voidtouched Prisoner] Iron Fist Warder'],
      [
        5,
        '[Voidtouched Prisoner] Frenzied Executioner',
        '[Voidtouched Warder] Executioner',
        "[Voidtouched Prisoner] Caphras' Follower",
        '[Voidtouched Prisoner] Dark Eyes Warder',
      ],
    ],
  },
  '[Dehkia] Roud Sulfur Mine': {
    source: 8883,
    groups: [
      [10, '[Void Burned] Lava Devourer', '[Void Burned] Lava Tukar'],
      [
        6,
        '[Void Burned] Lava Fafalun',
        '[Void Burned] Lava Searcher',
        '[Void Burned] Lava Faolun',
        '[Void Burned] Lava Taolun',
      ],
    ],
  },
  '[Dehkia] Cyclops Land': {
    source: 8883,
    groups: [
      [390, '[Time Defying] Cyclops'],
      [3, 'Baby Gargoyle'],
    ],
  },
  '[Dehkia] Thornwood Forest': {
    source: 8883,
    groups: [
      [
        6,
        '[Void Infused] Ahib Dark Chaser',
        '[Void Infused] Ahib Condemner',
        '[Void Infused] Ahib Dark Champion',
        '[Void Tainted] Ahib Beast Trainer',
        '[Void Tainted] Ahib Dark Chaser',
        '[Void Tainted] Ahib Condemner',
        '[Void Tainted] Ahib Dark Champion',
        '[Void Tainted] Ahib Dark Mage',
        '[Void Possessed] Bloodthirsty Khalk',
        '[Void Possessed] Khalk of Darkness',
        '[Void Possessed] Shadow Wolf',
      ],
      [13, '[Void Tainted Elite] Ahib Salun Bear Spearmaiden', '[Void Tainted Elite] Ahib Salun Wolf Spearmaiden'],
    ],
  },
  'Yzrahid Highlands': {
    source: 8883,
    groups: [
      [6, 'Kilar', 'Navis'],
      [132, '[Overcharged] Kilar'],
    ],
  },
  '[Dehkia] Tunkuta': {
    source: 8883,
    groups: [[14, '[Chaos Infused] Turo Scout', '[Chaos Infused] Turo Pike Warrior', '[Chaos Infused] Turo Berserker']],
  },
  '[Elvia] Quint Hill': {
    source: 8883,
    groups: [
      [
        35,
        'Troll',
        'Troll Warrior',
        'Troll Thrower',
        'Troll Shaman',
        'Troll Elite Warrior',
        '[Risen] Troll',
        '[Risen] Troll Warrior',
        '[Risen] Troll Thrower',
        '[Risen] Troll Porter',
        '[Risen] Troll Elite Warrior',
      ],
      [null, '[Sealed] Troll Shaman'],
      [
        210,
        '[Tainted by the Ancient Seal] Ancient Troll',
        '[Tainted by the Ancient Seal] Ancient Troll Warrior',
        '[Tainted by the Ancient Seal] Ancient Troll Thrower',
        '[Tainted by the Ancient Seal] Ancient Troll Shaman',
        '[Tainted by the Ancient Seal] Ancient Troll Elite Warrior',
      ],
    ],
  },
  'City of the Dead': {
    source: 8883,
    groups: [
      [5, 'Tehmelun Military Dogs', 'Tehmelun Seeker', '[Fate Beckons] Tehmelun Seeker'],
      [
        6,
        '[Black Sand Visionary] Tehmelun Messengers',
        'Tehmelun Elite Soldier',
        '[Fate Beckons] Tehmelun Elite Soldiera',
      ],
      [null, '[Black Sand Commander] Tehmelun Creed Knight'],
    ],
  },
  '[Dehkia] Ash Forest': {
    source: 8883,
    groups: [
      [24, '[Voidtouched] Volkras'],
      [48, '[Voidtouched] Barnas'],
      [10, '[Voidtouched] Gairas', '[Deeper Voidtouched] Gairas'],
    ],
  },
  "[Dehkia] Olun's Valley": {
    source: 8883,
    groups: [
      [14, '[Voidtouched] Boulder Golem', '[Voidtouched] Rock Golem', '[Voidtouched] Indomitable Golem'],
      [32, "[Voidtouched] Olun's Golem", "[Voidtouched] Golem's Left Arm"],
    ],
  },
  '[Dehkia] Crescent Shrine': {
    source: 8883,
    groups: [
      [
        6,
        '[Void Covered] Crescent Follower',
        '[Void Covered] Crescent Watcher',
        '[Void Swallowed] Crescent Follower',
        '[Void Swallowed] Crescent Watcher',
      ],
      [9, '[Void Covered] Crescent Guardian', '[Void Swallowed] Crescent Guardian'],
    ],
  },
  '[Dehkia] Cadry Ruins': {
    source: 8883,
    groups: [
      [11, '[Void Pervaded] Cadry Fighter', '[Void Pervaded] Cadry Black Mage'],
      [11, '[Void Pervaded] Cadry Armored Fighter'],
    ],
  },
  'Tungrad Ruins': {
    source: 8883,
    groups: [
      [8, '[Visionnaire] Tungrad Visionary', 'Tungrad Ascetic', '[Dread-stricken] Tungrad Ascetic'],
      [14, 'Tungrad Executioner', '[Dread-stricken] Tungrad Executioner'],
    ],
  },
  'Dokkebi Forest': { source: 8883, groups: [[8, 'Prankkebi', 'Strongkkebi', 'Philosophkebi', 'Combatkebi']] },
  'Golden Pig Cave': { source: 8883, groups: [[44, 'Elite Golden Pig', 'Raider Golden Pig']] },
  'Fortunate Golden Pig Cave': {
    source: 8883,
    groups: [[42, '[Treasure Keeper] Elite Golden Pig', '[Treasure Keeper] Raider Golden Pig']],
  },
  '[Dehkia II] Ash Forest': {
    source: 8883,
    groups: [
      [24, '[Voidtouched] Volkras'],
      [38, '[Voidtouched] Barnas'],
      [17, '[Void Absorbed] Gairas', '[Deeper Voidtouched] Gairas'],
      [12, '[Deeper Voidtouched] Volkras', '[Deeper Voidtouched] Barnas'],
    ],
  },
  "[Dehkia II] Olun's Valley": {
    source: 8883,
    groups: [
      [11, 'Boulder Golem', 'Rock Golem'],
      [77, "[Voidtouched] Olun's Golem", "[Voidtouched] Golem's Left Arm", "[Divided] Olun's Golem"],
      [18, 'Indomitable Golem'],
    ],
  },
  '[Elvia] Orzekea': {
    source: 8883,
    groups: [
      [16, '[Atoraxxion Weapon] Centarion', '[Atoraxxion Weapon] Spiran', '[Atoraxxion Weapon] Leos'],
      [
        330,
        '[Atoraxxion Ancient Weapon] Centarion',
        '[Atoraxxion Ancient Weapon] Spiran',
        '[Atoraxxion Ancient Weapon] Leos',
      ],
    ],
  },
  'Sycraia Ruins (Upper)': { source: 9763, groups: [[7, 'Damaged Pirash', 'Damaged Lykin', 'Damaged Kureba']] },
  'Sycraia Ruins (Lower)': {
    source: 9763,
    groups: [
      [9, '[Ancient Weapon] Pirash', '[Ancient Weapon] Lykin', '[Ancient Weapon] Kureba', '[Ancient Weapon] Elmermol'],
    ],
  },
  'Dark Energy Floodlands': {
    source: 9853,
    groups: [
      [
        11,
        'Black Spirit-consumed Knight',
        'Black Spirit-consumed Valkyrie',
        'Black Spirit-consumed Sorceress',
        'Black Spirit-consumed Successor',
        'Black Spirit-consumed Archer',
      ],
    ],
  },
  'Aphrodon Temple': {
    source: 10451,
    groups: [
      [14, 'Goldfield Scarecrow', 'Goldfield Harvester', 'Goldfield Tiller', 'Goldfield Keeper', 'Goldfield Sower'],
    ],
  },
  'Hermesia Inner Castle': {
    source: 10451,
    groups: [
      [25, 'Enslaved Overseer'],
      [15, 'Enslaved Miner', 'Enslaved Porter'],
    ],
  },
  'Magaia Temple': {
    source: 10451,
    groups: [
      [
        14,
        'Sinner of Accusation',
        'Sinner of Incitement',
        'Sinner of Blind Faith',
        'Sinner of Rejection',
        'Sinner of Invasion',
        'Aetos',
      ],
      [20, 'Knight of Famine', 'Knight of Conquest', 'Knight of War'],
      [252, 'Priest of the End'],
    ],
  },
  'Aresion Temple': {
    source: 10451,
    groups: [
      [19, 'Curved Blade', 'Tempered Spear', 'Steadfast Arrow', 'Herald of Flame'],
      [
        40,
        '[Reforged] Curved Blade',
        '[Reforged] Tempered Spear',
        '[Reforged] Steadfast Arrow',
        '[Reforged] Herald of Flame',
      ],
    ],
  },
  'Scales of Judgment': {
    source: 10451,
    groups: [
      [
        23,
        'Aetos',
        'Sinner of Blind Faith',
        'Sinner of Rejection',
        'Sinner of Invasion',
        'Sinner of Incitement',
        'Sinner of Accusation',
      ],
      [150, 'Priest of the End'],
      [500, "Elion's Resentment"],
    ],
  },
  'Event Horizon': {
    source: 10451,
    groups: [
      [
        27,
        'Despair-Consumed Knight',
        'Despair-Consumed Valkyrie',
        'Despair-Consumed Blader',
        'Despair-Consumed Mercenary',
        'Despair-Consumed Archer',
        'Despair-Consumed Sorceress',
        'Despair-Consumed Successor',
        'Despair-Consumed Mermaid',
        'Despair-Consumed Pirate',
        'Spacetime Debris',
      ],
      [50, 'Despairbringer'],
      [100, 'Ibedor'],
      [120, 'Spacetime Debris (Special)'],
    ],
  },
}
