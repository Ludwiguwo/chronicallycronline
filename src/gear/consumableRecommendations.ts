import { gearConsumableConflicts, gearConsumableFor, type GearConsumable } from './gearConsumables';
import type { PresetLine } from './presets';

export type ConsumableRecommendationSource = {
  label: string;
  url: string;
};

export type ConsumableRecommendation = {
  id: string;
  name: string;
  summary: string;
  patch: string;
  sources: readonly ConsumableRecommendationSource[];
  consumables: readonly string[];
};

const grindingSources: readonly ConsumableRecommendationSource[] = [
  { label: 'Pearl Abyss NA/EU notice (Blessing of Mystic Beasts +15 All AP & furniture exclusion)', url: 'https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=8591&countryType=en-US' },
  { label: 'BDO Reddit daily Q&A (endgame PvE buffs)', url: 'https://www.reddit.com/r/blackdesertonline/comments/1wytign/daily_questions_and_answers_post_faq_newreturning/' },
  { label: 'BDO Reddit Argis monster zone buffs', url: 'https://www.reddit.com/r/blackdesertonline/comments/1w6axs0/argis_monster_zone/' },
  { label: 'BDO Reddit Tenebraum / Zephyros buffs', url: 'https://www.reddit.com/r/blackdesertonline/comments/1te72wk/tenebraum_zephyros2/' },
  { label: 'GrumpyGreen furniture/scroll reference', url: 'https://grumpygreen.cricket/hunting-mastery/' },
  { label: 'BDO Atlas consumables IDs', url: 'https://bdoatlas.com/items/consumables/other-consumables/' },
  { label: 'BDO Atlas [Party] Harmony Draught - Edania', url: 'https://bdoatlas.com/item/1407/party-harmony-draught-edania/' },
  { label: 'Garmoth market item 767969', url: 'https://garmoth.com/market/item/767969' },
];

const envySource: ConsumableRecommendationSource = {
  label: 'BDO Atlas Perfume of Envy',
  url: 'https://bdoatlas.com/item/1411/perfume-of-envy/',
};

const tenacitySource: ConsumableRecommendationSource = {
  label: 'BDO Atlas Perfume of Tenacity',
  url: 'https://bdoatlas.com/item/1413/perfume-of-tenacity/',
};

const sharedEndgame = [
  'simple',
  'harmony-edania',
  'body-60',
  'boon-60',
  'buff:Blessing of Mystic Beasts - All AP',
] as const;

// Populated from verified endgame PC grinding sources; see docs/gear-decisions.md for update rules.
export const recommendedConsumables: readonly ConsumableRecommendation[] = [
  {
    id: 'endgame-envy',
    name: 'Endgame PvE · Envy',
    summary: 'Below the zone AP cap.',
    patch: 'Checked 20 Dec 2026',
    sources: [...grindingSources, envySource],
    consumables: [...sharedEndgame, 'envy'],
  },
  {
    id: 'endgame-tenacity',
    name: 'Endgame PvE · Tenacity',
    summary: 'For back attacks if you stay capped with 10 less AP.',
    patch: 'Checked 20 Dec 2026',
    sources: [...grindingSources, tenacitySource],
    consumables: [...sharedEndgame, 'tenacity'],
  },
];

export function recommendationPresetId(recipeId: string): string {
  return 'recommended-consumables-' + recipeId;
}

export function consumableRecommendationLines(recipe: ConsumableRecommendation): PresetLine[] | null {
  if (!recipe.consumables.length) return null;
  const seen: GearConsumable[] = [];
  const lines: PresetLine[] = [];
  for (const id of recipe.consumables) {
    const entry = gearConsumableFor(id);
    if (!entry) return null;
    if (seen.some(existing => gearConsumableConflicts(existing, entry))) return null;
    seen.push(entry);
    lines.push({
      id: crypto.randomUUID(),
      catalog: entry.id,
      name: entry.name,
      effects: { ...entry.effects },
      seconds: entry.seconds,
    });
  }
  return lines;
}
