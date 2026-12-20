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

// Populated from verified build sources; see docs/gear-decisions.md for update rules.
export const recommendedCrystals: readonly CrystalRecommendation[] = [
  {
    id: 'starter-12',
    name: 'Starter PvE (12 base sockets)',
    summary: 'Accessible entry PvE setup using the 12 base standard sockets with 4 HAN Macalod, 4 HAN Hoom, 2 Precise Destruction, and 2 Rebellious Spirit crystals. Leaves additional socket unlocks free for later upgrades.',
    requirements: '12 base standard crystal sockets (no quest unlocks, outfit, or Dawn sockets required).',
    patch: 'Checked 7 July 2026',
    sources: [bdfSource],
    crystals: [
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-hoom',
      'han-combined-magic-crystal-hoom',
      'han-combined-magic-crystal-hoom',
      'han-combined-magic-crystal-hoom',
      'precise-destruction',
      'precise-destruction',
      'rebellious',
      'rebellious',
    ],
  },
  {
    id: 'starter-15',
    name: 'Starter PvE (15 sockets)',
    summary: 'Full BDO Foundry starter PvE setup expanding the 12-socket base with Girin’s Tear and two Corrupted Magic crystals while leaving the second awakening socket open.',
    requirements: '15 standard crystal sockets (12 base sockets, both quest sockets from Cliff’s Olvia Academy Lv. 60 A Gift for the Student, and one awakening weapon unlock; leaves the second awakening unlock, outfit, and Dawn sockets free).',
    patch: 'Checked 7 July 2026 · Dec 17 NA/EU sockets',
    sources: [bdfSource, socketUnlockSource],
    crystals: [
      'girins-tear',
      'precise-destruction',
      'precise-destruction',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-macalod',
      'han-combined-magic-crystal-hoom',
      'han-combined-magic-crystal-hoom',
      'han-combined-magic-crystal-hoom',
      'han-combined-magic-crystal-hoom',
      'rebellious',
      'rebellious',
      'corrupted',
      'corrupted',
    ],
  },
  {
    id: 'general-pve',
    name: 'General PvE progression',
    summary: 'Global PvE progression setup focused on knockdown resistance, critical damage, and monster offense across all 16 standard sockets. Swap Brutal Decimation to Fused Crystal of Decimation when back-attacking, or fill optional Dawn sockets with HAN Dawn Crystal – All AP when qualifying accessories unlock them.',
    requirements: '16 unlocked standard sockets (including two quest sockets from Cliff’s Olvia Academy Lv. 60 A Gift for the Student, separate from awakening unlocks). Dogged Patience also drops at Jade Starlight Forest. Outfit and Dawn sockets optional and not assumed.',
    patch: 'Checked 7 July 2026 · Dec 17 NA/EU sockets',
    sources: [bdfSource, socketUnlockSource],
    crystals: [
      'ultimate-combined-magic-crystal-macalod',
      'ultimate-combined-magic-crystal-macalod',
      'girins-tear',
      'brutal-decimation',
      'brutal-decimation',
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
    ],
  },
  {
    id: 'edania-endgame',
    name: 'Edania endgame PvE',
    summary: 'Endgame Edania PvE setup pairing the core progression crystals with HAN Wandering Origin Crystal. Substitute WON, BON, or JIN Wandering Origin or HAN Crystal of Dusky Ruin if not yet crafted; swap Brutal Decimation to Fused Crystal of Decimation when prioritizing back attacks.',
    requirements: '16 unlocked standard sockets (including two quest sockets from Cliff’s Olvia Academy Lv. 60 A Gift for the Student, separate from awakening unlocks) and a crafted unmarketable HAN Wandering Origin Crystal (Edania group max 1; cannot combine with Dusky Ruin; one-per-family Outer Edania “Last Ten” quests at 360/370/380/390 AP assist Dusky Ruin material progression). Outfit and Dawn sockets optional.',
    patch: 'Aug 13 PC Edania · Dec 17 NA/EU sockets',
    sources: [edaniaPatchSource, socketUnlockSource, edaniaGuideSource, bdfSource],
    crystals: [
      'ultimate-combined-magic-crystal-macalod',
      'ultimate-combined-magic-crystal-macalod',
      'girins-tear',
      'brutal-decimation',
      'brutal-decimation',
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
    ],
  },
  {
    id: 'knockback-situational',
    name: 'Knockback resistance PvE (situational)',
    summary: 'Situational PvE variant for heavy knockback and floating zones, replacing Adamantine and Dogged Patience with Fighting Spirit x2 and Unyielding Spirit x1. For stun-heavy non-Edania zones instead, swap to Sycraia Crystal – Giant x2 with Dogged Patience x1.',
    requirements: '16 unlocked standard sockets (including two quest sockets from Cliff’s Olvia Academy Lv. 60 A Gift for the Student, separate from awakening unlocks). Unyielding Spirit also drops at Jade Starlight Forest. Outfit and Dawn sockets optional.',
    patch: 'Checked 7 July 2026 · Dec 17 NA/EU sockets',
    sources: [bdfSource, socketUnlockSource],
    crystals: [
      'ultimate-combined-magic-crystal-macalod',
      'ultimate-combined-magic-crystal-macalod',
      'girins-tear',
      'brutal-decimation',
      'brutal-decimation',
      'rebellious',
      'rebellious',
      'crystal-of-void-ahkrad',
      'crystal-of-void-ahkrad',
      'corrupted-gluttony-crystal',
      'corrupted-gluttony-crystal',
      'void-destruction',
      'void-destruction',
      'sycraia-crystal-fighting-spirit',
      'sycraia-crystal-fighting-spirit',
      'unyielding-spirit',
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
