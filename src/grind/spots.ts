import { drops } from './rates';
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

// PC NA/EU reference, 2026-12-19. Individual BDOGT spot pages supply
// sheet recommendations and the directory supplies vendor values. The
// December 17 patch supersedes AP and the new Gyfin/Jade loot. Avoid
// pre-rework DP values for zones where monster attack changed.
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
];

export const SPOTS: Spot[] = zones.map(([name, area, ap, dp, price]) => ({
  id: name.toLowerCase().replace(/['()]/g, '').replaceAll(' ', '-'),
  name, area, ap, dp, price,
}));

export function filterSpots(spots: Spot[], search: string, area: string, ap: number, dp: number) {
  const query = search.trim().toLowerCase();
  return spots.filter(s =>
    (!area || s.area === area) && (!ap || s.ap <= ap) &&
    (!dp || (s.dp !== null && s.dp <= dp)) &&
    ([s.name, s.area, ...drops(s.id).map(d => d.name)].some(v => v.toLowerCase().includes(query))),
  ).sort((a, b) => ap ? b.ap - a.ap : a.ap - b.ap);
}
