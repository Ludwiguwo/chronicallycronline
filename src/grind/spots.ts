import { allDrops, matchesDrop } from './rates';
export type Spot = {
  id: string;
  name: string;
  area: string;
  ap: number;
  dp: number | null;
  price: number;
};

export const PATCH = 'https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=10989';
export const DIRECTORY = 'https://bdogt.com/spots';

// PC NA/EU reference, 2026-12-19. See docs/monster-drops.md for patch
// overrides, vendor values and variant mapping. Keep the original order
// for legacy defaults. Sorting and filtering happen on a copy.
const zones: [string, string, number, number | null, number][] = [
  ['Desert Naga Temple', 'Valencia', 100, 180, 12700],
  ['Cadry Ruins', 'Valencia', 140, 160, 15700],
  ["Polly's Forest", 'Kamasylvia', 140, 250, 9720],
  ['Blood Wolf Settlement', 'Drieghan', 180, 210, 7764],
  ['Centaurus Herd', 'Valencia', 180, 200, 21900],
  ['Roud Sulfur Mine', 'Valencia', 190, 240, 18600],
  ['Pila Ku Jail', 'Valencia', 190, 240, 16400],
  ['Manshaum Forest', 'Kamasylvia', 190, 260, 12770],
  ['Mirumok Ruins', 'Kamasylvia', 190, 270, 18200],
  ['Biraghi Den (Elvia)', 'Serendia', 220, 310, 16000],
  ['Aakman Temple', 'Valencia', 230, 300, 13120],
  ['Kratuga Ancient Ruins', 'Mediah', 230, 300, 8000],
  ['Hystria Ruins', 'Valencia', 230, 300, 20370],
  ['Tunkuta', "O'dyllita", 250, 360, 18000],
  ['Orc Camp (Elvia)', 'Serendia', 260, 340, 18500],
  ['Bloody Monastery (Elvia)', 'Serendia', 260, 340, 19000],
  ['Abandoned Monastery', 'Calpheon', 260, 350, 15000],
  ['Primal Giant Post (Elvia)', 'Calpheon', 280, 380, 20000],
  ["Olun's Valley", "O'dyllita", 300, 380, 107000],
  ['Honglim Base', 'Land of the Morning Light', 305, 360, 20520],
  ['Sycraia Ruins (Upper)', 'Balenos', 310, 400, 33800],
  ['Hexe Sanctuary (Elvia)', 'Calpheon', 310, 390, 26190],
  ['Crypt of Resting Thoughts', "O'dyllita", 310, 400, 38000],
  ['Ash Forest', 'Kamasylvia', 310, 390, 35000],
  ['Roud Sulfur Mine (Dehkia)', 'Valencia', 310, 400, 31500],
  ['Yzrahid Highlands', 'Ulukita', 320, 420, 25190],
  ['Quint Hill (Elvia)', 'Calpheon', 330, 400, 96750],
  ['City of the Dead', 'Ulukita', 330, 380, 32900],
  ['Tungrad Ruins', 'Ulukita', 340, 410, 35100],
  ['Cadry Ruins (Dehkia)', 'Valencia', 340, 400, 35880],
  ['Dokkebi Forest', 'Land of the Morning Light', 345, 420, 52571],
  ["Darkseekers' Retreat", 'Ulukita', 350, 430, 45570],
  ['Gyfin Rhasia Temple (Underground)', 'Kamasylvia', 360, null, 60524],
  ['Nymphamare Castle', 'Edania', 370, 440, 116200],
  ['Jade Starlight Forest', 'Mountain of Eternal Winter', 380, null, 131278],
  ['Orbita Castle', 'Edania', 380, 445, 140000],
  ['Tenebraum Castle', 'Edania', 390, 450, 147630],
  ["Star's End", 'Calpheon', 395, 460, 155000],
  ['Zephyrus Castle', 'Edania', 395, 460, 126980],
  ['Gavinya Coastal Cliff', 'Valencia', 400, 470, 165508],
  ['Aphrodon Temple', 'Edania', 400, 470, 155127],
  ['Hermesia Inner Castle', 'Edania', 405, 485, 160539],
  ['Magaia Temple', 'Edania', 410, 490, 181042],
  ['Scales of Judgment', 'Edania', 415, 500, 186458],
  ['Event Horizon', 'Edania', 420, 505, 196501],
  ["Aresion Temple", "Edania", 415, 495, 171000],
  ["Sycraia Ruins (Lower)", "Balenos", 395, 460, 107900],
  ["Dark Energy Floodlands (Great Red Spot)", "Edania", 385, 450, 100507],
  ["Dark Energy Floodlands (Orbita)", "Edania", 385, 450, 100507],
  ["Dark Energy Floodlands (Zephyros)", "Edania", 385, 450, 100507],
  ["Gyfin Rhasia Temple (Upper Dehkia)", "Kamasylvia", 370, 440, 125900],
  ["Mirumok Ruins (Dehkia)", "Kamasylvia", 360, 427, 101500],
  ["Orzekea (Elvia)", "O'dyllita", 370, null, 96040],
  ["Aetherion Castle", "Edania", 360, 427, 105640],
  ["Ash Forest (Dehkia II)", "Kamasylvia", 355, 430, 52500],
  ["Golden Pig Cave", "Land of the Morning Light", 355, 438, 59415],
  ["Olun's Valley (Dehkia II)", "O'dyllita", 350, 430, 117700],
  ["Fortunate Golden Pig Cave", "Land of the Morning Light", 350, 438, 59415],
  ["Ash Forest (Dehkia)", "Kamasylvia", 335, 400, 52500],
  ["Crescent Shrine (Dehkia)", "Valencia", 335, 400, 38800],
  ["Olun's Valley (Dehkia)", "O'dyllita", 335, 400, 117000],
  ["Cyclops Land (Dehkia)", "Calpheon", 320, 400, 32950],
  ["Thornwood Forest (Dehkia)", "O'dyllita", 320, 400, 39000],
  ["Tunkuta (Dehkia)", "O'dyllita", 320, 400, 40000],
  ["Aakman Temple (Dehkia)", "Valencia", 310, 400, 32900],
  ["Hystria Ruins (Dehkia)", "Valencia", 310, 400, 34270],
  ["Pila Ku Jail (Dehkia)", "Valencia", 310, 400, 30900],
  ["Murrowak's Labyrinth", "Mountain of Eternal Winter", 260, 350, 11980],
  ["Winter Tree Fossil (Hard)", "Mountain of Eternal Winter", 280, 350, 5600],
  ["Rhutum Outstation (Elvia)", "Calpheon", 260, 360, 18575],
  ["Gyfin Rhasia Temple (Upper)", "Kamasylvia", 250, 320, 16700],
  ["Padix Island", "Calpheon", 250, 340, 15000],
  ["Saunil Camp (Elvia)", "Calpheon", 250, 330, 17520],
  ["Swamp Fogan Habitat (Elvia)", "Serendia", 240, 330, 17000],
  ["Swamp Naga Habitat (Elvia)", "Serendia", 240, 330, 18000],
  ["Vessel of Inquisition", "Calpheon", 240, 320, 15500],
  ["Vessel of Inquisition Pillars", "Calpheon", 240, 360, 15500],
  ["Castle Ruins (Elvia)", "Serendia", 230, 320, 17500],
  ["Thornwood Forest", "O'dyllita", 230, 320, 15000],
  ["Altar Imp Habitat (Elvia)", "Serendia", 220, 310, 16000],
  ["Sherekhan Necropolis (Night)", "Drieghan", 210, 230, 57777],
  ["Forest Ronaros Area", "Kamasylvia", 190, 270, 13490],
  ["Sherekhan Necropolis (Day)", "Drieghan", 190, 230, 12750],
  ["Basilisk Den", "Valencia", 180, 220, 8300],
  ["Fadus Habitat", "Kamasylvia", 120, 180, 9671],
  ["Protty Cave", "Balenos", 170, 200, 10500],
  ["Traitor's Graveyard", "Calpheon", 140, 300, 1820],
  ["Waragon Nest", "Valencia", 150, 220, 10000],
  ["Crescent Shrine", "Valencia", 140, 160, 10600],
  ["Gahaz Bandit's Lair", "Valencia", 140, 180, 20930],
  ["Tshira Ruins", "Drieghan", 140, 160, 8820],
  ["Bashim Base", "Valencia", 100, 180, 14800],
  ["Titium Valley", "Valencia", 100, 180, 14500],
  ["Erethea's Limbo", "Mountain of Eternal Winter", 250, 320, 24350],
  ["Navarn Steppe", "Kamasylvia", 190, 260, 3000],
  ["Shultz Guard", "Mediah", 210, 320, 11050],
  ["Winter Tree Fossil (Normal)", "Mountain of Eternal Winter", 250, 320, 5600],
  ["Abandoned Iron Mine", "Mediah", 70, 150, 500],
  ["Bumblin' Buccaneers", "Calpheon", 250, 320, 13470],
  ["Canyon of Corruption", "Mediah", 95, 180, 720],
  ["Catfishman Camp", "Calpheon", 50, 120, 4600],
  ["Cyclops Land", "Calpheon", 100, 220, 7700],
  ["Elric Shrine", "Mediah", 95, 180, 720],
  ["Hasrah Cliff", "Mediah", 110, 180, 1700],
  ["Helms Post", "Mediah", 90, 180, 840],
  ["Hexe Sanctuary", "Calpheon", 70, 140, 7200],
  ["Manes Hideout", "Mediah", 80, 160, 550],
  ["Mansha Forest", "Calpheon", 50, 100, 150],
  ["North Kaia Mountain", "Calpheon", 120, 220, 0],
  ["Pirate Island", "Calpheon", 100, 180, 1700],
  ["Rhutum Outstation", "Calpheon", 50, 130, 6000],
  ["Sausan Garrison", "Mediah", 100, 180, 476],
  ["Soldier's Cemetery", "Mediah", 100, 180, 900],
  ["Wandering Rogue Den", "Mediah", 80, 160, 780],
];

export const SPOTS: Spot[] = zones.map(([name, area, ap, dp, price]) => ({
  id: name.toLowerCase().replace(/['()]/g, '').replaceAll(' ', '-'),
  // Keep the historic URL and companion ID while using the official spelling.
  name: name === 'Zephyrus Castle' ? 'Zephyros Castle' : name, area, ap, dp, price,
}));

const aliases: Record<string, string> = {
  'dark-energy-floodlands-great-red-spot': 'Great Red Sea',
  'forest-ronaros-area': 'Tooth Fairy Forest',
  'golden-pig-cave': 'Unlucky Golden Pig Cave',
  'winter-tree-fossil-normal': 'Winter Tree Fossil 250',
  'winter-tree-fossil-hard': 'Winter Tree Fossil 280',
  'pirate-island': 'Kuit Islands',
};

function zoneText(name: string) {
  return name.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[()\[\]-]/g, ' ').replace(/\s+/g, ' ').replace(/dehkias? lantern/g, 'dehkia').replace(/dehkia 2/g, 'dehkia ii');
}

function zoneMatches(spot: Spot, terms: string[]) {
  const name = zoneText([spot.name, spot.area, spot.id, aliases[spot.id]].join(' '));
  return terms.every(term => name.includes(term));
}

export function filterSpots(spots: Spot[], search: string, area: string, ap: number, dp: number) {
  const query = search.trim().toLowerCase();
  const terms = zoneText(query).split(/\s+/).filter(Boolean);
  return spots.filter(s =>
    (!area || s.area === area) && (!ap || s.ap <= ap) &&
    (!dp || (s.dp !== null && s.dp <= dp)) &&
    (!query || (terms.length && zoneMatches(s, terms)) ||
      allDrops(s.id).some(drop => matchesDrop(drop, query))),
  ).sort((a, b) => ap ? b.ap - a.ap : a.ap - b.ap);
}
