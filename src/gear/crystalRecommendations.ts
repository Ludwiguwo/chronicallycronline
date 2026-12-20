import { crystalCatalog, type CatalogEntry } from './presetData';
import {
  canAddCrystal, catalogLine, crystalPositionKind, crystalSlot, crystalSocketRows,
  type CrystalSlot, type PresetLine,
} from './presets';

export type CrystalRecommendationSource = {
  label: string;
  url: string;
};

export type CrystalRecommendation = {
  id: string;
  name: string;
  summary: string;
  requirements: string;
  patch: string;
  sources: readonly CrystalRecommendationSource[];
  crystals: readonly string[];
};

const crystalById = new Map<string, CatalogEntry>(crystalCatalog.map(entry => [entry.id, entry]));

// Recommendation fill order: 12 base standard sockets first (excluding the 4 unlock corners 0, 2, 14, 16),
// then bottom quest unlocks (14, 16), then top awakening unlocks (0, 2).
const unlockCorners = new Set([0, 2, 14, 16]);
const standardBasePositions = crystalSocketRows.flat()
  .filter(position => crystalPositionKind(position) === 'standard' && !unlockCorners.has(position));

const canonicalPositions: Record<CrystalSlot, readonly number[]> = {
  standard: [...standardBasePositions, 14, 16, 0, 2],
  outfit: crystalSocketRows.flat().filter(position => crystalPositionKind(position) === 'outfit'),
  dawn: crystalSocketRows.flat().filter(position => crystalPositionKind(position) === 'dawn'),
};

const bdfSource: CrystalRecommendationSource = {
  label: 'BDO Foundry PvE crystal build examples',
  url: 'https://www.blackdesertfoundry.com/pve-crystal-build-examples/',
};

const edaniaPatchSource: CrystalRecommendationSource = {
  label: 'Pearl Abyss Aug 13 PC release notes (Edania crystals)',
  url: 'https://www.sa.playblackdesert.com/pt-BR/News/Detail?countryType=pt-BR&groupContentNo=8438',
};

const edaniaGuideSource: CrystalRecommendationSource = {
  label: 'Garmoth Edania Part 2 guide',
  url: 'https://garmoth.com/guides/post/edania-part-2/',
};

const socketUnlockSource: CrystalRecommendationSource = {
  label: 'Pearl Abyss Dec 17 NA/EU release notes (Olvia socket unlocks)',
  url: 'https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=10989',
};

const sixJinDawnAp = [
  'jin-dawn-ap', 'jin-dawn-ap', 'jin-dawn-ap', 'jin-dawn-ap', 'jin-dawn-ap', 'jin-dawn-ap',
] as const;

const sixHanDawnAp = [
  'han-dawn-ap', 'han-dawn-ap', 'han-dawn-ap', 'han-dawn-ap', 'han-dawn-ap', 'han-dawn-ap',
] as const;

export function recommendationPresetId(recipeId: string): string {
  return 'rec:' + recipeId;
}

// Populated from verified build sources; see docs/gear-decisions.md for update rules.
export const recommendedCrystals: readonly CrystalRecommendation[] = [
  {
    id: 'midgame-pve',
    name: 'Midgame PvE',
    summary: 'Midgame PvE progression adapting the 15-socket Foundry base with Glorious Ah’krad, Brutal Decimation, Precise Destruction, Corrupted Magic, Rebellious Spirit, Girin’s Tear, 4 HAN Macalod, and 6 JIN Dawn Crystal – All AP.',
    requirements: '',
    patch: 'Checked 7 July 2026 · Dec 17 NA/EU sockets',
    sources: [bdfSource, socketUnlockSource],
    crystals: [
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'girins-tear',
      'precise-destruction',
      'precise-destruction',
      'rebellious',
      'rebellious',
      'corrupted',
      'corrupted',
      'glorious-ahkrad',
      'glorious-ahkrad',
      'brutal-decimation',
      'brutal-decimation',
      ...sixJinDawnAp,
    ],
  },
  {
    id: 'general-pve',
    name: 'Late General PvE',
    summary: 'Late-game global PvE setup focused on knockdown resistance, critical damage, and monster offense across all 16 standard sockets with two Fused Crystal of Decimation plus 6 HAN Dawn Crystal – All AP.',
    requirements: '',
    patch: 'Checked 7 July 2026 · Dec 17 NA/EU sockets',
    sources: [bdfSource, socketUnlockSource],
    crystals: [
      'ultimate-combined-magic-crystal-macalod',
      'ultimate-combined-magic-crystal-macalod',
      'girins-tear',
      'fused-crystal-of-decimation',
      'fused-crystal-of-decimation',
      'rebellious',
      'rebellious',
      'crystal-of-void-ahkrad',
      'crystal-of-void-ahkrad',
      'corrupted-gluttony-crystal',
      'corrupted-gluttony-crystal',
      'void-destruction',
      'void-destruction',
      'sycraia-crystal-adamantine',
      'sycraia-crystal-adamantine',
      'dogged-patience',
      ...sixHanDawnAp,
    ],
  },
  {
    id: 'edania-endgame',
    name: 'Late Edania PvE',
    summary: 'Endgame Edania PvE setup pairing the core progression crystals and two Fused Crystal of Decimation with HAN Wandering Origin Crystal and 6 HAN Dawn Crystal – All AP. Substitute WON, BON, or JIN Wandering Origin or HAN Crystal of Dusky Ruin if not yet crafted.',
    requirements: '',
    patch: 'Aug 13 PC Edania · Dec 17 NA/EU sockets',
    sources: [edaniaPatchSource, socketUnlockSource, edaniaGuideSource, bdfSource],
    crystals: [
      'ultimate-combined-magic-crystal-macalod',
      'ultimate-combined-magic-crystal-macalod',
      'girins-tear',
      'fused-crystal-of-decimation',
      'fused-crystal-of-decimation',
      'rebellious',
      'rebellious',
      'crystal-of-void-ahkrad',
      'crystal-of-void-ahkrad',
      'corrupted-gluttony-crystal',
      'corrupted-gluttony-crystal',
      'void-destruction',
      'void-destruction',
      'sycraia-crystal-adamantine',
      'sycraia-crystal-adamantine',
      'han-wandering-origin-crystal',
      ...sixHanDawnAp,
    ],
  },
];

export function recommendationLines(recipe: CrystalRecommendation): PresetLine[] | null {
  if (!recipe.crystals.length) return null;
  const lines: PresetLine[] = [];
  const nextIndex: Record<CrystalSlot, number> = { standard: 0, outfit: 0, dawn: 0 };
  for (const id of recipe.crystals) {
    const entry = crystalById.get(id);
    if (!entry) return null;
    const base = catalogLine(entry);
    if (!canAddCrystal(lines, base)) return null;
    const kind = crystalSlot(base);
    const position = canonicalPositions[kind][nextIndex[kind]];
    if (position === undefined || crystalPositionKind(position) !== kind) return null;
    nextIndex[kind] += 1;
    lines.push({ ...base, position });
  }
  return lines;
}
