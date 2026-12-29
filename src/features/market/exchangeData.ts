/** Exchange rates from Pearl Abyss patch notes and game guides.
 * These are intentionally independent of the regional market catalog. */
export type Conversion = { id: number; yield: number; input: number; sid: number }
const rows = (ids: number[], amount: number, input = 1, sid = 0): Conversion[] =>
  ids.map((id) => ({ id, yield: amount, input, sid }))
const range = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => min + i)

// Dalishain's initial exchanges (22 Jun 2022) and additions (21 Aug 2025).
// Every combat stone below has a separately quoted amplified counterpart.
const combat = [
  ...rows([758001, 758002, 758003, 758017, 758018, 758019, 760001, 760002, 760003, 762001, 762003, 762004, 762005], 10),
  ...rows(
    [
      758004, 758005, 758006, 758008, 758009, 758010, 758011, 758020, 758021, 760004, 760007, 760009, 760010, 762002,
      762006,
    ],
    100,
  ),
  ...rows([758007, 760006, 762007], 500),
]
export const crystals = [
  ...rows([766104, 766105, 766106, 766107], 6),
  ...combat,
  ...combat.map((row) => ({ ...row, id: row.id + 200 })),
  ...rows(range(764011, 764021), 10),
  ...rows(range(764003, 764010), 100),
  ...rows([764001, 764002, 766101], 500),
]
export type Craft = {
  id: number
  group: 'amplified' | 'other'
  inputs: [id: number, count: number][]
  crystals: number
}
/** One result per Heating recipe. PA, 21 Aug 2025 and 3 Sep 2026. */
export const crystalCrafts: Craft[] = [
  ...combat.map<Craft>(({ id }) => ({
    id: id + 200,
    group: 'amplified',
    inputs: [
      [id, 1],
      [821252, 30],
      [4918, 50],
    ],
    crystals: 100,
  })),
  {
    id: 821251,
    group: 'other',
    inputs: [
      [821250, 100],
      [4998, 100],
      [4918, 100],
    ],
    crystals: 200,
  },
  {
    id: 821469,
    group: 'other',
    inputs: [
      [820979, 1],
      [5960, 30],
    ],
    crystals: 500,
  },
]
export const furniture = [
  ...rows(
    [
      3002,
      3006,
      3017,
      3018,
      3019,
      3053,
      3054,
      3061,
      3062,
      3063,
      3070,
      3071,
      ...range(3073, 3084),
      3086,
      3401,
      ...range(3405, 3413),
      ...range(3416, 3419),
      3501,
      ...range(3505, 3513),
      ...range(3516, 3537),
      ...range(3540, 3554),
      ...range(25101, 25121),
    ],
    3,
  ),
  ...rows([56221, 65212], 70),
  ...rows(
    [...range(3555, 3559), ...range(25122, 25126), 25128, ...range(25131, 25152), 25183, 25184, ...range(25197, 25202)],
    75,
  ),
  ...rows(
    [
      ...range(3560, 3564),
      ...range(25153, 25157),
      25158,
      ...range(25161, 25182),
      25185,
      25186,
      25203,
      ...range(25211, 25216),
    ],
    150,
  ),
]
// Each heating batch also requires ten Magical Lightstone Crystals.
const first = [12042, 11628, 11625, 12229, 12251, 12032, 11834, 12230, 12060, 12031, 12236]
const second = [11828, 11630, 11607, 11856, 11629, 12237, 12061, 11662, 11663, 11853, 12257, 12068, 11855, 11875, 12282]
export const accessories = [...first, ...second]
export const lantern = [1, 2, 3].flatMap((sid, i) => [
  ...rows(first, [25, 75, 210][i], 1, sid),
  ...rows(second, [165, 450, 1275][i], 1, sid),
])
export const seals = {
  cooking: [...rows([9065], 50, 25), ...rows([9064], 100, 25), ...rows([5861], 1, 100), ...rows([766107], 1, 150)],
  alchemy: [...rows([5960], 1, 1), ...rows([4918], 1, 20), ...rows([766107], 1, 35)],
  fishing: [...rows([50809], 1, 3), ...rows([44164], 1, 35), ...rows([766107], 1, 15)],
  training: [...rows([50802, 50803, 50006, 50018], 1), ...rows([757032], 1, 25)],
  subjugation: [...rows([24214, 24841], 1, 30), ...rows([24634, 24213], 1, 50)],
  workers: rows([766107], 1, 500),
  event: [...rows([9768], 1, 500), ...rows([4999], 1, 150)],
}
export const sealLabels: Record<keyof typeof seals, string> = {
  cooking: 'Cooking',
  alchemy: 'Alchemy',
  fishing: 'Fishing',
  training: 'Training',
  subjugation: 'Subjugation',
  workers: 'Work Supervisor',
  event: '[Event] Reward Seal',
}
export const courserMaterials = [50804, 50806, 50807, 50808, 50809, 50810]
export const blessingInputs = [
  { label: 'All AP', id: 758001 },
  { label: 'Accuracy', id: 758002 },
  { label: 'Damage reduction', id: 760001 },
  { label: 'Evasion', id: 760002 },
  { label: 'Max HP', id: 762001 },
  { label: 'Life Skill Mastery', id: 766107 },
]
export const purification = [
  { label: 'Fire', raw: 766104, product: 766001, powder: 4802, reagent: 5301 },
  { label: 'Earth', raw: 766105, product: 766011, powder: 4804, reagent: 5302 },
  { label: 'Wind', raw: 766106, product: 766021, powder: 4803, reagent: 5301 },
  { label: 'Flora', raw: 766107, product: 766031, powder: 4805, reagent: 5302 },
]
