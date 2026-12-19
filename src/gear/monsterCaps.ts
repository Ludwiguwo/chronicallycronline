// Max total-AP limits from the public zone reference, checked 2026-12-19.
// The live Dec 17 patch is the source for the four rebalanced zones.
const maxTotalAp: Partial<Record<string, number>> = {
  'desert-naga-temple': 213, 'cadry-ruins': 245, 'pollys-forest': 255,
  'blood-wolf-settlement': 312, 'roud-sulfur-mine': 365, 'pila-ku-jail': 365, 'manshaum-forest': 410,
  'mirumok-ruins': 560, 'biraghi-den-elvia': 753, 'aakman-temple': 600,
  'kratuga-ancient-ruins': 756, 'hystria-ruins': 756, tunkuta: 825,
  'orc-camp-elvia': 856, 'bloody-monastery-elvia': 856, 'abandoned-monastery': 856,
  'primal-giant-post-elvia': 1000, 'oluns-valley': 1030, 'oluns-valley-dehkia': 1350, 'oluns-valley-dehkia-ii': 1490,
  'honglim-base': 1080, 'sycraia-ruins-upper': 1130, 'hexe-sanctuary-elvia': 1130,
  'crypt-of-resting-thoughts': 1130, 'ash-forest': 1130, 'yzrahid-highlands': 1180,
  'quint-hill-elvia': 1295, 'city-of-the-dead': 1295, 'tungrad-ruins': 1395,
  'cadry-ruins-dehkia': 1395, 'dokkebi-forest': 1445, 'darkseekers-retreat': 1490,
  'gyfin-rhasia-temple-underground': 1595, 'nymphamare-castle': 1690,
  'jade-starlight-forest': 1760, 'orbita-castle': 1800, 'tenebraum-castle': 1920,
  'stars-end': 1950, 'zephyrus-castle': 2010, 'gavinya-coastal-cliff': 2020,
  'aphrodon-temple': 2120, 'hermesia-inner-castle': 2250, 'magaia-temple': 2370,
  'scales-of-judgment': 2485, 'event-horizon': 2600, 'aresion-temple': 2485,
  'sycraia-ruins-lower': 1935, 'dark-energy-floodlands-great-red-spot': 1880,
  'dark-energy-floodlands-orbita': 1880, 'dark-energy-floodlands-zephyros': 1880,
  'gyfin-rhasia-temple-upper-dehkia': 1680, 'mirumok-ruins-dehkia': 1595,
  'orzekea-elvia': 1680, 'aetherion-castle': 1595, 'ash-forest-dehkia-ii': 1540,
  'golden-pig-cave': 1540, 'fortunate-golden-pig-cave': 1490, 'ash-forest-dehkia': 1350,
  'crescent-shrine-dehkia': 1350, 'cyclops-land-dehkia': 1180, 'thornwood-forest-dehkia': 1180,
  'tunkuta-dehkia': 1180, 'aakman-temple-dehkia': 1130, 'hystria-ruins-dehkia': 1130,
  'pila-ku-jail-dehkia': 1130, 'rhutum-outstation-elvia': 835,
  'murrowaks-labyrinth': 856, 'winter-tree-fossil-hard': 856,
  'gyfin-rhasia-temple-upper': 825, 'padix-island': 825, 'saunil-camp-elvia': 813,
  'swamp-fogan-habitat-elvia': 803, 'swamp-naga-habitat-elvia': 803,
  'vessel-of-inquisition': 800, 'vessel-of-inquisition-pillars': 800, 'castle-ruins-elvia': 774,
  'thornwood-forest': 756, 'altar-imp-habitat-elvia': 753, 'sherekhan-necropolis-night': 480,
  'forest-ronaros-area': 410, 'sherekhan-necropolis-day': 365, 'basilisk-den': 320,
  'fadus-habitat': 280, 'protty-cave': 280, 'traitors-graveyard': 255,
  'waragon-nest': 250, 'crescent-shrine': 245, 'gahaz-bandits-lair': 245,
  'tshira-ruins': 245, 'bashim-base': 213, 'titium-valley': 213,
};

export const monsterApCapCount = Object.keys(maxTotalAp).length;

export function monsterApCap(spotId: string): number | undefined {
  return Object.hasOwn(maxTotalAp, spotId) ? maxTotalAp[spotId] : undefined;
}
