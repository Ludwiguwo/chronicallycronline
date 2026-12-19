import { dropIds } from '../../shared/dropIds';
import { lootItems, lootZones } from './data/loot';
import { averages } from './data/averages';

// PC reference checked 19 December 2026. See SOURCES.md for tier, patch and refresh rules.
export const GARMOTH = 'https://garmoth.com/grind-tracker/best-grind-spots';

type Entry = [slug: string, silver: number | null, trash: number | null, items: number[], hours?: number];
const records: Record<string, Entry> = {
  'desert-naga-temple': ['desert-naga-temple', 240100000, 8719, [11628, 40228, 16017, 721003, 768160]],
  'cadry-ruins': ['cadry-ruins', 280980000, 8632, [11628, 12032, 40228, 721003, 768160]],
  'pollys-forest': ['pollys-forest', 302510000, 20296, [11071, 11073, 45302, 50807, 40383]],
  'blood-wolf-settlement': ['blood-wolf-settlement', 392010000, 10294, [15664, 15662, 44364, 9768, 701012]],
  'centaurus-herd': ['centaurus-herd', 305990000, 10252, [12229, 40228, 721003, 768160, 5960]],
  'roud-sulfur-mine': ['roud-sulfur-mine', 199980000, 7077, [44286, 40258, 11625, 40228, 16017]],
  'pila-ku-jail': ['pila-ku-jail', 173950000, 6171, [11625, 40258, 44286, 40228, 16017]],
  'manshaum-forest': ['manshaum-forest', 250740000, 11205, [11834, 45300, 11072, 11073, 50803]],
  'mirumok-ruins': ['mirumok-ruins', 300350000, 11078, [4917, 50801, 12236, 45298, 11071]],
  'biraghi-den-elvia': ['biraghi-den', 441960000, 13646, [8147, 11663, 768160, 5960, 16001]],
  'aakman-temple': ['aakman-temple', 271230000, 15656, [44286, 11828, 40228, 16017, 50807]],
  'kratuga-ancient-ruins': ['kratuga-ancient-ruins', 482530000, 28762, [40220, 11828, 11630, 16017, 721003]],
  'hystria-ruins': ['hystria-ruins', 253540000, 9455, [44286, 11828, 11629, 40228, 16017]],
  'tunkuta': ['tunkuta', 326960000, 8813, [12257, 9778, 44461, 44475, 44462]],
  'orc-camp-elvia': ['orc-camp', 559870000, 17494, [8145, 8135, 768160, 16001]],
  'bloody-monastery-elvia': ['bloody-monastery', 416260000, 12645, [8147, 11663, 768160, 5960, 16001]],
  'abandoned-monastery': ['abandoned-monastery', 287310000, 9548, [40218, 11855, 15605, 16001, 766104]],
  'primal-giant-post-elvia': ['primal-giant-post', 663590000, 18082, [8411, 8427, 11853, 8421, 721003]],
  'oluns-valley': ['oluns-valley', 627520000, 4836, [11882, 721003, 5960, 16001]],
  'honglim-base': ['honglim-base', null, null, [820979, 15263, 15262]],
  'sycraia-ruins-upper': ['sycraia-ruins-upper-zone', 825590000, 20118, [9774, 40543, 12061, 12094, 16017]],
  'hexe-sanctuary-elvia': ['hexe-sanctuary', 1340000000, 22990, [8411, 8427, 11853, 8421, 721003]],
  'crypt-of-resting-thoughts': ['crypt-of-resting-thoughts', 659580000, 12223, [12276, 721003, 16001, 766104, 766105]],
  'ash-forest': ['ash-forest', 784240000, 18376, [11653, 40383, 721003, 5960, 16001]],
  'roud-sulfur-mine-dehkia': ['dehkia-roud-sulfur-mine', 796160000, 18411, [44286, 40258, 11625, 11882, 767091]],
  'yzrahid-highlands': ['yzrahid-highlands', 1310000000, 30212, [59881, 65318, 65317, 742269, 721003]],
  'quint-hill-elvia': ['quint-hill', 1310000000, 7767, [8411, 8427, 11853, 8421, 721003]],
  'city-of-the-dead': ['city-of-the-dead', 1030000000, 19735, [65318, 15714, 59881, 65323, 65319]],
  'tungrad-ruins': ['tungrad-ruins', 1550000000, 28664, [65318, 15714, 65323, 65319, 768160]],
  'cadry-ruins-dehkia': ['dehkia-cadry-ruins', 1030000000, 22044, [767091, 12032, 12094, 40228, 721003]],
  'dokkebi-forest': ['dokkebi-forest', 1380000000, 18081, [15263, 15262, 15275, 15274, 15266]],
  'darkseekers-retreat': ['darkseekers-retreat', 1660000000, 20450, [65319, 65323, 65318, 59881, 65317]],
  'gyfin-rhasia-temple-underground': ['gyfin-rhasia-underground', null, null, [45298, 4917, 50802, 50803, 50801]],
  'nymphamare-castle': ['nymphamare-castle', 1680000000, 11489, [821318, 12276, 11653, 12094, 11882]],
  'jade-starlight-forest': ['jade-starlight-forest', null, null, [44364, 44498, 9792, 9791, 9070]],
  'orbita-castle': ['orbita-castle', 2170000000, 12309, [761802, 11882, 821252, 12094, 12276, 11653]],
  'tenebraum-castle': ['tenebraum-castle', 2350000000, 12488, [821250, 12094, 821317, 761802, 11882, 12276, 11653]],
  'stars-end': ['stars-end', 2870000000, 13495, [11853, 821344, 15741, 11882]],
  'zephyrus-castle': ['zephyrus-castle', 2920000000, 16187, [821251, 12094, 761802, 12276, 11882, 11653]],
  'gavinya-coastal-cliff': ['gavinya-coastal-cliff', 2720000000, 10811, [821418, 11653, 821417, 12094, 11882, 12276]],
  'aphrodon-temple': ['aphrodon-temple', 2560000000, 12062, [821422, 761803, 11898]],
  'hermesia-inner-castle': ['hermesia-inner-castle', 2690000000, 11993, [11898, 821422, 821318, 12144, 761803]],
  'magaia-temple': ['magaia-temple', 3180000000, 12700, [12298, 761803, 1178, 11898, 12144]],
  'scales-of-judgment': ['scales-of-judgment', 3703865059, 13394, [12144, 821420, 821421, 11898, 11733, 12298, 761803], 3438],
  'event-horizon': ['event-horizon', 4013356605, 12976, [11733, 821421, 821420, 11898, 12144, 12298, 761803], 72492],
  'aresion-temple': ['aresion-temple', 3567985532, 12720, [761803, 11733, 11898, 12144, 12298], 40840],
  'sycraia-ruins-lower': ['sycraia-ruins-lower-zone', 2470000000, 11482, [12094, 12061, 768160, 721003, 16017]],
  'dark-energy-floodlands-great-red-spot': ['dark-energy-floodlands-great-red-sea', 2120000000, 14633, [761803, 761802, 821251, 12094, 11882]],
  'dark-energy-floodlands-orbita': ['dark-energy-floodlands-orbita', 2150000000, 14886, [761803, 761802, 821251, 12094, 11882]],
  'dark-energy-floodlands-zephyros': ['dark-energy-floodlands-zephyros', 2200000000, 15494, [761803, 761802, 821251, 12094, 11882]],
  'gyfin-rhasia-temple-upper-dehkia': ['dehkia-gyfin-rhasia-temple-upper', 1690000000, 11656, [12276, 767091, 50801, 4917, 50807]],
  'mirumok-ruins-dehkia': ['dehkia-mirumok-ruins', 1580000000, 13165, [12276, 767091, 50801, 4917, 12236]],
  'orzekea-elvia': ['elvia-orzekea', null, null, [742269, 11882, 12276, 767091, 59881]],
  'aetherion-castle': ['aetherion-castle', 1610000000, 11471, [761803, 761802, 12094, 11882, 12276]],
  'ash-forest-dehkia-ii': ['dehkia-2-ash-forest', 1470000000, 19798, [11653, 767091, 40383, 721003, 16001]],
  'golden-pig-cave': ['unlucky-golden-pig-cave', 1350000000, 16140, [15262, 820979, 15263, 721003, 16001]],
  'oluns-valley-dehkia-ii': ['dehkia-2-oluns-valley', 1330000000, 8111, [11882, 767091, 766104, 766105, 721003]],
  'fortunate-golden-pig-cave': ['fortunate-golden-pig-cave', 1370000000, 15948, [15274, 15262, 15266, 15275, 15263]],
  'ash-forest-dehkia': ['dehkia-ash-forest', 1030000000, 15445, [11653, 767091, 766104, 766105, 40383]],
  'crescent-shrine-dehkia': ['dehkia-crescent-shrine', 959020000, 20434, [12094, 767091, 768160, 721003, 40228]],
  'oluns-valley-dehkia': ['dehkia-oluns-valley', 464020000, 3221, [11882, 767091, 766104, 766105, 721003]],
  'cyclops-land-dehkia': ['dehkia-cyclops-land', 985150000, 9941, [11855, 767091, 766104, 766105, 768160]],
  'thornwood-forest-dehkia': ['dehkia-thornwood-forest', 1080000000, 16581, [767091, 766104, 766105, 768160, 721003]],
  'tunkuta-dehkia': ['dehkia-tunkuta', 845880000, 14157, [44462, 767091, 12257, 44461, 44475]],
  'aakman-temple-dehkia': ['dehkia-aakman-temple', 820200000, 16984, [11882, 767091, 11828, 766104, 768160]],
  'hystria-ruins-dehkia': ['dehkia-hystria-ruins', 831450000, 17387, [11882, 767091, 11629, 11828, 766104]],
  'pila-ku-jail-dehkia': ['dehkia-pila-ku-jail', 629900000, 15391, [11882, 767091, 40258, 11625, 768160]],
  'murrowaks-labyrinth': ['murrowaks-labyrinth', 451610000, 22756, [9070, 44498, 15714, 766104, 766105]],
  'winter-tree-fossil-hard': ['winter-tree-fossil-280', 914440000, 21754, [15714, 766104, 766105, 9791, 9792]],
  'rhutum-outstation-elvia': ['rhutum-outstation', 561410000, 16586, [8421, 8411, 11853, 768160, 721003]],
  'gyfin-rhasia-temple-upper': ['gyfin-rhasia-temple', 398000000, 17425, [50801, 4917, 766104, 766105, 50807]],
  'padix-island': ['padix-island', 351350000, 17588, [40258, 766104, 766105, 721003, 16001]],
  'saunil-camp-elvia': ['saunil-camp', 511950000, 16347, [8421, 8411, 11853, 768160, 721003]],
  'swamp-fogan-habitat-elvia': ['swamp-fogan-habitat', 549080000, 14444, [11663, 8147, 768160, 5960, 16001]],
  'swamp-naga-habitat-elvia': ['swamp-naga-habitat', 470260000, 12838, [11663, 8147, 768160, 5960, 16001]],
  'vessel-of-inquisition': ['vessel-of-inquisition', 310940000, 8214, [11853, 766104, 766105, 768160, 721003]],
  'vessel-of-inquisition-pillars': ['vessel-of-inquisition-pillars', 365590000, 10780, [11853, 766104, 766105, 768160, 721003]],
  'castle-ruins-elvia': ['castle-ruins', 402050000, 12725, [8145, 768160, 8135, 5960, 16001]],
  'thornwood-forest': ['thornwood-forest', 340650000, 13499, [766104, 766105, 721003, 16001]],
  'altar-imp-habitat-elvia': ['altar-imp-habitat', 500990000, 11498, [768160, 5960, 16001]],
  'sherekhan-necropolis-night': ['sherekhan-night', 378880000, 4248, [15662, 15664, 766104, 766105, 9768]],
  'forest-ronaros-area': ['forest-ronaros-area', 323568813, 10120, [50801, 4917, 766104, 766105, 50807], 127],
  'sherekhan-necropolis-day': ['sherekhan-day', 330660000, 15292, [15662, 15664, 766104, 766105, 9768]],
  'basilisk-den': ['basilisk-den', 177220000, 6323, [766104, 766105, 768160, 721003, 40228]],
  'fadus-habitat': ['fadus-habitat', 279540000, 18797, [4917, 766104, 766105, 11072, 40383]],
  'protty-cave': ['protty-cave', 252880000, 16557, [12061, 766104, 766105, 721003, 9774]],
  'traitors-graveyard': ['traitors-graveyard', 121300000, 20756, [766104, 766105, 721003, 40218, 5960]],
  'waragon-nest': ['waragon-nest', 513810000, 33500, [766104, 11628, 766105, 768160, 721003]],
  'crescent-shrine': ['crescent-shrine', 414310000, 25722, [766104, 766105, 768160, 44286, 721003]],
  'gahaz-bandits-lair': ['gahaz-bandits-lair', 311280000, 10570, [40258, 766104, 11628, 766105, 768160]],
  'tshira-ruins': ['tshira-ruins', 209690000, 11422, [15662, 15664, 766104, 766105, 9768]],
  'bashim-base': ['bashim-base', 275550000, 11426, [766104, 766105, 768160, 721003, 40228]],
  'titium-valley': ['titium-valley', 282520000, 10631, [766104, 11628, 766105, 768160, 44286]],
  'eretheas-limbo': ['eretheas-limbo', null, null, [9070, 44498, 15714, 9791, 9792]],
  'navarn-steppe': ['navarn-steppe', null, null, [766104, 766105, 50807, 40383, 721003]],
  'shultz-guard': ['shultz-guard', null, null, [766104, 766105, 50807, 721003, 40220]],
  'winter-tree-fossil-normal': ['winter-tree-fossil-250', null, null, [15714, 766104, 766105, 9791, 9792]],
  'abandoned-iron-mine': ['', null, null, [40220, 16001]],
  'bumblin-buccaneers': ['', null, null, [40258, 768160, 721003, 16017, 16001]],
  'canyon-of-corruption': ['', null, null, [40220, 16001]],
  'catfishman-camp': ['', null, null, [40218, 16001]],
  'cyclops-land': ['', null, null, [15605, 16001]],
  'elric-shrine': ['', null, null, [40220, 5960, 16001]],
  'hasrah-cliff': ['', null, null, [40220, 16001]],
  'helms-post': ['', null, null, [40220, 16001]],
  'hexe-sanctuary': ['', null, null, [40218, 16001]],
  'manes-hideout': ['', null, null, [40220, 5960, 15605, 16001]],
  'mansha-forest': ['', null, null, [40218, 16001]],
  'north-kaia-mountain': ['', null, null, [16001]],
  'pirate-island': ['', null, null, [40258, 5960, 16001]],
  'rhutum-outstation': ['', null, null, [40218, 16001]],
  'sausan-garrison': ['', null, null, [40220, 5960, 16001]],
  'soldiers-cemetery': ['', null, null, [40220, 5960, 16001]],
  'wandering-rogue-den': ['', null, null, [40258, 40220, 16001]],
};

// Within one game several different treasure pieces share a display
// name. Preserve each ID through name-only logs and round trips.
const names = new Set<string>();
const ambiguous = new Set<string>();
for (const [name] of Object.values(lootItems)) {
  if (names.has(name)) ambiguous.add(name);
  names.add(name);
}
export const lootNames: Record<number, string> = Object.fromEntries(
  Object.entries(lootItems).map(([id, [name]]) => [id, ambiguous.has(name) ? name + ' (#' + id + ')' : name]),
);

export function benchmark(id: string) {
  const entry = records[id];
  if (!Object.hasOwn(records, id) || !entry || entry[1] === null || entry[2] === null) return;
  const [slug, silver, trash, , hours] = entry;
  return { slug, silver, trash, hours, source: hours ? 'Garmoth Average' : 'BDOGT Casual' };
}

// Small set with local artwork, kept stable for the dashboard.
export function drops(id: string) {
  if (!Object.hasOwn(records, id)) return [];
  return records[id]?.[3].map(id => ({ id, name: lootNames[id] })) ?? [];
}

export type Drop = {
  id: number;
  sid: number;
  name: string;
  featured: boolean;
  market: boolean;
  unitPrice: number | null;
  vendor: number | null;
  perHour: number | null;
  rate: 'rate' | 'fixed' | 'amount' | 'unknown';
};

export function spotLoot(id: string) {
  if (!Object.hasOwn(lootZones, id)) return;
  const [slug, species] = lootZones[id];
  const avg = averages[id];
  const database = 'https://bdodb.wiki/zones/' + slug;
  return {
    species, database,
    source: avg ? GARMOTH + '/' + avg[0] : records[id][0]
      ? 'https://bdogt.com/spots/' + records[id][0] : database,
    baseline: avg ? 'Garmoth' as const : null,
    through: avg?.[0].match(/endDate=([0-9-]+)/)?.[1] ?? null,
    hours: avg?.[1] ?? null,
    trashPerHour: avg?.[2] ?? null,
    region: 'EU' as const, // Gross unit references, independent of global session counts.
  };
}

// A sensitivity estimate for ordinary chance drops. Caches, currencies,
// guaranteed and special rewards get no inferred multiplier. See source notes.
const chance = new Set([
  1178, 4917, 5960, 6393, 6399, 6400, 8135, 8145, 8146, 8147, 8411, 8421, 8427, 8428,
  9768, 9774, 9778, 9792, 16001, 16017, 40218, 40220, 40228, 40258, 40383, 40543,
  40706, 40708, 40709, 40710, 40711, 40752, 40756, 40758, 40760, 40762,
  44286, 44350, 44364, 44461, 44462, 44475, 44497, 44498,
  45298, 45300, 45302, 50801, 50802, 50803, 50807, 59881, 65317, 65318, 65319, 65323,
  721002, 721003, 721044, 742269, 752023, 752530, 761802, 761803, 766101, 766104,
  766105, 766106, 767091, 768160, 820979, 821250, 821251, 821252, 821317, 821318,
  821344, 821421, 821422, 821423, 821424,
]);

function modifier(id: number): Drop['rate'] {
  if (id === 1) return 'fixed';
  if (lootItems[id][2]) return 'amount';
  // Accessories and crystals, including unlisted enhanced variants.
  if ((id >= 11625 && id <= 12298) || (id >= 15257 && id <= 15741) || chance.has(id)) return 'rate';
  return 'unknown';
}

const tiers = ['', 'PRI', 'DUO', 'TRI', 'TET', 'PEN'];

function inventory(spot: string): Drop[] {
  const featured = records[spot][3];
  const levels = lootZones[spot][2];
  const items = [...featured, ...dropIds[spot].filter(item => !featured.includes(item))];
  const rows: Drop[] = [];
  for (const id of items) {
    const [, price, vendor] = lootItems[id];
    for (let sid = 0; sid <= (levels[id] ?? 0); sid++) {
      rows.push({
        id, sid, name: sid ? tiers[sid] + ': ' + lootNames[id] : lootNames[id],
        featured: !sid && featured.includes(id), market: price !== null,
        unitPrice: sid ? null : price, vendor: vendor ?? null,
        perHour: sid ? null : averages[spot]?.[3][id] ?? null,
        rate: modifier(id),
      });
    }
  }
  return rows.sort((a, b) => Number(b.featured) - Number(a.featured) || a.sid - b.sid);
}

const tables = new Map(Object.keys(records).map(id => [id, inventory(id)]));

export function allDrops(id: string): Drop[] {
  return tables.get(id)?.slice() ?? [];
}

function normalized(input: string) {
  return input.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

export function matchesDrop(drop: Drop, query: string) {
  const terms = normalized(query);
  if (!terms) return !query.trim();
  if (normalized(drop.name).includes(terms) || String(drop.id) === terms) return true;
  if (drop.id !== 821250) return false;
  const alias = terms.replace(/^heralds /, 'herald ');
  return 'herald shards'.startsWith(alias) || 'herald fragments'.startsWith(alias);
}
