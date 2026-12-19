import type { Effects } from './workspace';

export const journalSources = {
  bartali: 'https://www.blackdesertfoundry.com/adventure-log/',
  barrier: 'https://www.blackdesertfoundry.com/elvias-realm-hadum-server-guide/',
  anniversary: 'https://www.blackdesertfoundry.com/10th-anniversary-event-log-guide/',
  olvia: 'https://garmoth.com/guides/post/hyperboost-olvia-academy-changes',
};

type Chapter = [number, string, string, number];

const chapters: Chapter[][] = [
  [[1, 'Cyclops', 'hp', 30], [2, 'Velia fishing', 'stamina', 30], [3, 'Igor’s grave', 'hp', 30]],
  [[1, 'Elk meat', 'ap', 1], [2, 'Giant Brown Bear', 'hp', 30], [3, 'Freshwater Crocodile', 'accuracy', 4],
    [4, 'Tanning knife for Likke Behr', 'inventory', 1], [5, 'Trent Carpentry Tool', 'dp', 1], [6, 'Treants', 'hp', 30], [7, 'Mysterious tree stump', 'stamina', 30]],
  [[1, 'Hexe crows', 'hp', 30], [2, 'Witch’s Chapel', 'stamina', 30], [3, 'Green Orc Skeleton Warrior', 'dp', 2],
    [4, 'Witch’s Earring', 'hp', 30], [5, 'Hexe skeletons', 'dp', 1]],
  [[1, 'Silver Azalea', 'hp', 30], [2, 'Distilled Water', 'stamina', 30], [3, 'Fairy’s Breath', 'hp', 30],
    [4, 'Ogre Blood', 'evasion', 2]],
  [[1, 'Highly Concentrated Herbal Juice', 'hp', 30], [2, 'Rhutum Fighters', 'ap', 1], [3, 'Cabbage', 'stamina', 30],
    [4, 'Balenos Meal', 'accuracy', 5]],
  [[1, 'Join a guild', 'inventory', 1], [2, 'Quint Hill trolls', 'ap', 1], [3, 'Calpheon merchants', 'stamina', 35],
    [4, 'Calpheon riddle', 'hp', 30], [5, 'Storage container', 'accuracy', 4], [6, 'Wild horse', 'hp', 30]],
  [[1, 'Herb brewer', 'hp', 30], [2, 'Everlasting Herb', 'stamina', 40], [3, 'Lost Lamb', 'hp', 30],
    [4, 'PRI Serap’s Necklace', 'dp', 1]],
  [[1, 'Four-wheel wagon', 'hp', 30], [2, 'Cold Draft Beer', 'weight', 4], [3, 'Weasel Blood', 'hp', 30],
    [4, 'Wise Man’s Blood', 'evasion', 1], [5, 'Cron Castle cannon', 'accuracy', 5], [6, 'Black Spirit', 'hp', 30]],
  [[1, 'Gem ornaments', 'stamina', 35], [2, 'Balenos cooking utensil', 'hp', 35], [3, 'Sausan Guard', 'accuracy', 6],
    [4, 'Haley’s knowledge challenge', 'weight', 6]],
  [[1, 'Helm Golem', 'hp', 36], [2, 'Creatures of Mediah', 'evasion', 2], [3, 'Cartian Spell', 'inventory', 1],
    [4, 'Hasrah Ancient Weapons', 'stamina', 35], [5, 'Ahon Kirus', 'hp', 36]],
  [[1, 'Potato Crate', 'weight', 5], [2, 'Sand Grain Bazaar connection', 'hp', 35],
    [3, 'Desert travel', 'stamina', 35], [4, 'Seafood Cron Meal', 'hp', 36], [5, 'Training scarecrow', 'hp', 35]],
  [[1, 'Kutum', 'ap', 1], [2, 'Ancient Explorer’s Compass', 'stamina', 35], [3, 'Desert Tent Tool', 'dp', 1],
    [4, 'Camel', 'evasion', 1]],
  [[1, 'Sand Spirit', 'hp', 38], [2, 'Shakatu’s Yar! match', 'evasion', 1], [3, 'Gahaz Bandits', 'accuracy', 5],
    [4, 'Villa pass', 'hp', 38], [5, 'Torio', 'inventory', 1], [6, 'Miniature elephant', 'weight', 7]],
  [[1, 'Lonely Palieva', 'stamina', 35], [2, 'Nouver', 'ap', 2], [3, 'Great Desert nodes', 'stamina', 38],
    [4, 'King Sahazad Nesser', 'hp', 35]],
  [[1, 'Valencian Lion', 'evasion', 1], [2, 'Palm Forest Boy', 'weight', 6], [3, 'Valencia Castle relic', 'hp', 38],
    [4, 'Bartali’s mark', 'hp', 35]],
];

export type JournalEntry = { id: string; label: string; effects: Effects };
export const bartaliVolumes = chapters.map((volume, index) => volume.map(
  ([chapter, label, stat, amount]): JournalEntry => ({
    id: 'bartali-' + (index + 1) + '-' + chapter, label: chapter + '. ' + label, effects: { [stat]: amount },
  }),
));
export const barrier: JournalEntry[] = [
  { id: 'barrier-3', label: 'Barrier of Infestation III', effects: { dp: 1 } },
  { id: 'barrier-4', label: 'Barrier of Infestation IV', effects: { hp: 20 } },
  { id: 'barrier-5', label: 'Barrier of Infestation V', effects: { ap: 1 } },
];
export const anniversary: JournalEntry[] = [
  { id: 'anniversary-1', label: '10th Anniversary · Balenos', effects: { hp: 103 } },
  { id: 'anniversary-2', label: '10th Anniversary · Serendia', effects: { dp: 1 } },
  { id: 'anniversary-3', label: '10th Anniversary · Calpheon', effects: { ap: 1 } },
];
export const olvia: JournalEntry = {
  id: 'olvia-student', label: 'A Gift for the Student', effects: { ap: 2, dp: 2 },
};
export const migratedQuests: JournalEntry[] = [
  { id: 'papu', label: 'A Gift for Papu', effects: { dp: 1 } },
  { id: 'mother', label: 'Mother’s Warning / Mother’s Oracle', effects: { ap: 1 } },
  { id: 'taebaek', label: 'Ruler of Taebaek', effects: { ap: 1 } },
  { id: 'dokkebi', label: 'Dokkebi’s Gift', effects: { dp: 1 } },
];
export const journalGroups = {
  bartali: bartaliVolumes.flat(),
  kzarka: barrier,
  anniversary,
  olvia: [olvia, ...migratedQuests],
};
