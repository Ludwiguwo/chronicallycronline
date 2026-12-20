import type { SupplyGroup, SupplyItem } from './supplyTypes';

// IDs, duration checks, artwork and fixed costs are recorded in docs/grind-supplies.md.
const icon = (id: string | number) => `/bdo/supplies/${id}.png`;

function market(group: SupplyGroup, key: string, marketId: number, name: string, shortName: string,
  minutes: number, family: string): SupplyItem {
  return { group, key, marketId, name, shortName, minutes, conflicts: [family], icon: icon(marketId) };
}

function draught(key: string, id: number, name: string, shortName: string) {
  return market('Draughts & elixirs', key, id, name, shortName, 20, 'draught');
}

// Both grades can be used in a rotation, but switching grades replaces that effect.
function elixirs(id: number, name: string, shortName: string, upgradedId: number, upgraded: string,
  shortUpgrade: string, family = `elixir-${id}`) {
  return [
    market('Draughts & elixirs', `elixir-${id}`, id, name, shortName, 10, family),
    market('Draughts & elixirs', `elixir-${upgradedId}`, upgradedId, upgraded, shortUpgrade, 15, family),
  ];
}

function perfume(key: string, id: number, shortName: string) {
  return market('Perfumes', key, id, `Perfume of ${shortName}`, shortName, 20, 'perfume');
}

function camp(key: string, name: string, shortName: string, minutes: number, vendor: number,
  family: string, image: string): SupplyItem {
  return { key, name, shortName, group: 'Scrolls & camp', minutes, vendor, conflicts: [family], icon: icon(image) };
}

function luck(tier: number, label: string) {
  return camp(`luck-${tier}`, `Adventurer's Luck ${label}`, `Luck ${label}`, 60, tier * 10_000_000, 'luck', 'camp');
}

function body(minutes: number, vendor: number) {
  return camp(`body-${minutes}`, `Body Enhancement (${minutes} min)`, 'Body', minutes, vendor, 'villa', 'body');
}

function boon(minutes: number, vendor: number) {
  return camp(`boon-${minutes}`, `Adventure's Boon (${minutes} min)`, 'Boon', minutes, vendor, 'boon', 'boon');
}

export const SUPPLIES: readonly SupplyItem[] = [
  market('Food', 'simple', 9692, 'Simple Cron Meal', 'Simple', 120, 'cron'),
  market('Food', 'exquisite', 9693, 'Exquisite Cron Meal', 'Exquisite', 120, 'cron'),
  market('Food', 'valencia', 9609, 'Valencia Meal', 'Valencia', 120, 'valencia'),
  market('Food', 'knight', 9631, 'Knight Combat Rations', 'Knight', 120, 'knight'),
  market('Food', 'mediah', 9607, 'Mediah Meal', 'Mediah', 90, 'mediah'),
  market('Food', 'seafood', 9691, 'Seafood Cron Meal', 'Seafood', 120, 'cron'),

  draught('frenzy', 795, 'Frenzy Draught', 'Frenzy'),
  draught('harmony', 1399, 'Harmony Draught', 'Harmony'),
  draught('beast', 792, "Beast's Draught", 'Beast'),
  draught('giant', 793, "Giant's Draught", 'Giant'),
  draught('frenzy-corruption', 1051, 'Frenzy Draught of Corruption', 'Frenzy Corr.'),
  draught('harmony-edania', 1407, '[Party] Harmony Draught - Edania', 'Harmony Edania'),
  draught('harmony-demihuman', 1403, '[Party] Harmony Draught - Demihuman', 'Harmony Demi'),
  draught('harmony-kamasylvia', 1405, '[Party] Harmony Draught - Kamasylvia', 'Harmony Kama'),
  draught('harmony-human', 1401, '[Party] Harmony Draught - Human', 'Harmony Human'),
  draught('immortal-harmony', 1400, 'Immortal: Harmony Draught', 'Immortal Harmony'),
  draught('immortal-harmony-edania', 1408, '[Party] Immortal: Harmony Draught - Edania', 'Immortal Edania'),
  draught('immortal-harmony-demihuman', 1404, '[Party] Immortal: Harmony Draught - Demihuman', 'Immortal Demi'),
  draught('immortal-harmony-kamasylvia', 1406, '[Party] Immortal: Harmony Draught - Kamasylvia', 'Immortal Kama'),
  draught('immortal-harmony-human', 1402, '[Party] Immortal: Harmony Draught - Human', 'Immortal Human'),
  draught('corruption', 1395, 'Corruption Draught', 'Corruption'),
  draught('fury', 1389, 'Fury Draught', 'Fury'),
  draught('adaptation', 1391, 'Adaptation Draught', 'Adaptation'),
  draught('potential', 1393, 'Potential Draught', 'Potential'),
  draught('berserk', 1397, 'Berserk Draught', 'Berserk'),
  ...elixirs(704, 'Elixir of Fury', 'Fury elixir', 705, 'Elixir of Endless Fury', 'Endless Fury', 'elixir-ap'),
  ...elixirs(672, 'Elixir of Frenzy', 'Frenzy elixir', 673, 'Elixir of Endless Frenzy', 'Endless Frenzy', 'elixir-ap'),
  ...elixirs(698, 'Elixir of Detection', 'Detection', 699, 'Elixir of Sharp Detection', 'Sharp Detection'),
  ...elixirs(696, 'Elixir of Assassination', 'Assassin', 697, 'Elixir of Lethal Assassin', 'Lethal Assassin'),
  ...elixirs(1180, 'Elixir of Destruction', 'Destruction', 1181, 'Elixir of Lethal Destruction', 'Lethal Destr.'),
  ...elixirs(702, 'Elixir of Will', 'Will', 703, 'Elixir of Remarkable Will', 'Remarkable Will'),
  ...elixirs(712, "Grim Reaper's Elixir", 'Grim Reaper', 713, "Grim Soul Reaper's Elixir", 'Soul Reaper'),
  ...elixirs(676, 'Elixir of Draining', 'Draining', 677, 'Elixir of Strong Draining', 'Strong Drain'),
  ...elixirs(680, 'Elixir of Perforation', 'Perforation', 681, 'Elixir of Brutal Perforation', 'Brutal Perf.'),
  ...elixirs(686, 'Elixir of Death', 'Death', 687, 'Brutal Death Elixir', 'Brutal Death'),
  ...elixirs(714, 'EXP Elixir', 'EXP', 715, 'Splendid EXP Elixir', 'Splendid EXP'),
  ...elixirs(670, 'Elixir of Human Hunt', 'Human Hunt', 671, 'Elixir of Perfect Human Hunt', 'Perfect Human', 'elixir-species'),
  ...elixirs(678, 'Elixir of Demihuman Hunt', 'Demi Hunt', 679, 'Elixir of Fierce Demihuman Hunt', 'Fierce Demi', 'elixir-species'),
  ...elixirs(740, "Griffon's Elixir", 'Griffon', 741, "Strong Griffon's Elixir", 'Strong Griffon', 'elixir-species'),
  ...elixirs(1409, 'Elixir of Edania', 'Edania', 1410, 'Strong Elixir of Edania', 'Strong Edania', 'elixir-species'),
  ...elixirs(700, 'Elixir of Concentration', 'Concentration', 701, 'Elixir of Advanced Concentration', 'Adv. Conc.'),
  ...elixirs(716, 'Defense Elixir', 'Defense', 717, 'Elixir of Steel Defense', 'Steel Defense'),
  ...elixirs(782, 'Helix Elixir', 'Helix', 783, 'Splendid Helix Elixir', 'Splendid Helix'),
  ...elixirs(708, 'Elixir of Life', 'Life', 709, 'Elixir of Strong Life', 'Strong Life'),
  ...elixirs(722, 'Elixir of Endurance', 'Endurance', 723, 'Elixir of Overwhelming Endurance', 'Overwhelm'),
  ...elixirs(688, 'Elixir of Wind', 'Wind', 689, 'Elixir of Flowing Wind', 'Flowing Wind'),
  ...elixirs(692, 'Elixir of Spells', 'Spells', 693, 'Elixir of Agile Spells', 'Agile Spells'),
  ...elixirs(762, 'Elixir of Shock', 'Shock', 763, 'Elixir of Strong Shock', 'Strong Shock'),
  ...elixirs(690, 'Elixir of Swiftness', 'Swiftness', 691, 'Elixir of Intrepid Swiftness', 'Intrepid Swift'),
  ...elixirs(718, 'Elixir of Carnage', 'Carnage', 719, 'Elixir of Brutal Carnage', 'Brutal Carnage'),
  ...elixirs(720, 'Elixir of Sky', 'Sky', 721, 'Merciless Sky Elixir', 'Merciless Sky'),

  perfume('courage', 734, 'Courage'),
  perfume('spirits', 781, 'Spirits'),
  perfume('envy', 1411, 'Envy'),
  perfume('tenacity', 1413, 'Tenacity'),
  perfume('bracing-spirits', 872, 'Bracing Spirits'),
  perfume('deep-sea', 771, 'Deep Sea'),
  perfume('khalk', 748, 'Khalk'),
  perfume('resolve', 1418, 'Resolve'),

  luck(5, 'V'),
  body(60, 1_000_000),
  boon(60, 1_750_000),
  luck(4, 'IV'),
  luck(3, 'III'),
  luck(2, 'II'),
  luck(1, 'I'),
  body(90, 1_500_000),
  body(120, 2_250_000),
  body(180, 4_500_000),
  body(300, 10_000_000),
  boon(120, 3_500_000),
  boon(300, 12_000_000),
  camp('turning-gates', 'Turning Gates', 'Turning Gates', 60, 200_000, 'villa', 'camp'),
  market('Scrolls & camp', 'mystic-beasts-ap', 767969, 'Blessing of Mystic Beasts - All AP', 'Mystic Beasts AP', 60, 'furniture'),

  { key: 'hp', name: 'HP Potion (Extra Large)', shortName: 'HP XL', group: 'Potions', vendor: 1250, icon: icon(524) },
  { key: 'mp', name: 'MP Potion (Extra Large)', shortName: 'MP XL', group: 'Potions', vendor: 1250, icon: icon(526) },
  { key: 'ornette', name: "Ornette's Spirit Essence", shortName: 'Ornette', group: 'Potions', vendor: 0, icon: icon(40770) },
  { key: 'odore', name: "Odore's Spirit Essence", shortName: 'Odore', group: 'Potions', vendor: 0, icon: icon(40771) },
];

const byKey = new Map(SUPPLIES.map(item => [item.key, item]));

export function itemFor(key: string): SupplyItem | undefined {
  return byKey.get(key);
}

export function conflicts(a: SupplyItem, b: SupplyItem): boolean {
  if (a.key === b.key) return true;
  if (a.group !== b.group) return false;
  // A Cron meal replaces all ordinary food. Likewise every draught listed here
  // excludes the entire elixir rotation. Perfumes are a separate group.
  return [a, b].some(item => item.conflicts?.includes('cron') || item.conflicts?.includes('draught'))
    || !!a.conflicts?.some(token => b.conflicts?.includes(token));
}

function words(input: string) {
  return input.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g, '')
    .split(/[^a-z0-9]+/).filter(Boolean);
}

// The tile label is often shorter than the English market listing. Match
// either vocabulary, including queries like "kama harmony" or "hp xl".
export function matchesSupply(item: SupplyItem, query: string) {
  const names = words(item.name + ' ' + (item.shortName ?? ''));
  return words(query).every(term => names.some(word => word.startsWith(term)));
}
