export const treasureCategories = ['PvE', 'Life', 'PvP', 'Other'] as const;
export type TreasureCategory = typeof treasureCategories[number];
export type Treasure = {
  id: string;
  name: string;
  category: TreasureCategory;
  pieces: string[];
};
export const treasureSource = 'https://garmoth.com/character/default/treasures';
const horseGear = ['Champron', 'Barding', 'Saddle', 'Stirrups', 'Horseshoe'];
export const treasures: Treasure[] = [
  { id: 'ornette', name: 'Ornette’s Spirit Essence', category: 'PvE', pieces: [
    'Musical Spirit’s Sound Stone', 'Gayak’s Courage Stone',
  ] },
  { id: 'odore', name: 'Odore’s Spirit Essence', category: 'PvE', pieces: [
    'Night Crow’s Dawn Stone', 'Krogdalo’s Protection Stone',
  ] },
  { id: 'merchant-ring', name: 'Rich Merchant’s Ring', category: 'PvE', pieces: [
    'Ash Forest', 'Padix Island', 'Sycraia Underwater Ruins', 'Crypt of Resting Thoughts', 'Olun’s Valley',
  ] },
  { id: 'archaeologist-map', name: 'Archaeologist’s Map', category: 'PvE', pieces: [
    'Roud Sulfur Mine · Tukar', 'Pila Ku Jail · Warder', 'Roud Sulfur Mine · Devourer', 'Pila Ku Jail · Deportee',
  ] },
  { id: 'upgraded-compass', name: 'Lafi Bedmountain’s Upgraded Compass', category: 'PvE', pieces: [
    'Hystria Ruins · Vodkhan', 'Aakman Temple', 'Hystria Ruins · Elten',
  ] },
  { id: 'upgraded-telescope', name: 'Lafi Bedmountain’s Upgraded Telescope', category: 'PvE', pieces: [
    'Tungrad Ruins', 'City of the Dead', 'Any telescope drop zone or Ulubala exchange',
  ] },
  { id: 'nostos', name: 'Star of Nostos', category: 'Life', pieces: [
    'Terrashard', 'Eonwood Round', 'Essence of Life', 'Heartvein Crystal', 'Wildsoul', 'Naturewoven Hide',
  ] },
  { id: 'ebenruth', name: 'Ebenruth’s Nol', category: 'Life', pieces: ['Symbol-Engraved Nol', 'Ebenruth'] },
  { id: 'lamp', name: 'Remitaronsom’s Lumaloft Lamp', category: 'Life', pieces: ['Faelight Fragment ×4', 'Lumentrace'] },
  { id: 'atanis', name: 'Atanis’s Shining Bowl', category: 'Life', pieces: [
    'Crystal of Flavor ×1,000', 'Trace of Blessing ×1,000', 'Jar of Plenty',
  ] },
  { id: 'dream-horses', name: 'Tier 9 Dream Horses', category: 'Life', pieces: [
    'Dream Arduanatt', 'Dream Diné', 'Dream Doom',
  ] },
  { id: 'sanctuary', name: 'Krogdalo’s Sanctuary', category: 'Life', pieces: [
    'Mythical Arduanatt', 'Mythical Diné', 'Mythical Doom',
  ] },
  { id: 'voltarion', name: 'Dream Voltarion', category: 'PvP', pieces: [] },
  { id: 'trina', name: '[Combat] Trina Demolition Axe', category: 'Other', pieces: [] },
  { id: 'earth', name: 'Krogdalo — Earth', category: 'Other', pieces: horseGear },
  { id: 'wind', name: 'Krogdalo — Wind', category: 'Other', pieces: horseGear },
  { id: 'sea', name: 'Krogdalo — Sea', category: 'Other', pieces: horseGear },
  { id: 'donkey', name: 'Krogdalo — Donkey', category: 'Other', pieces: horseGear },
];

// Each position maps a saved index to the corrected checklist. Null marks a
// former entry with no equivalent, including Dream horses listed as Mythicals.
export const legacyTreasureIndices: Partial<Record<string, (number | null)[]>> = {
  ornette: [null, null, null, 0, 1],
  odore: [null, null, null, 1, 0],
  'merchant-ring': [1, 2, 0, 4, 3],
  'archaeologist-map': [0, 2, 3, 1],
  'upgraded-compass': [1, 2, 0],
  'upgraded-telescope': [1, 0, 2],
  ebenruth: [1, 0],
  lamp: [1, 0],
  sanctuary: [null, null, null],
};
