import { extractionFor } from '../shared/extraction.js';
import type { OutfitTier } from '../shared/types.js';
import { itemIconUrl } from '../shared/itemIcon.js';

export interface ClassifiedOutfit {
  className: string;
  outfitTier: OutfitTier;
  cronStones: number;
  valksCry: number;
  iconUrl: string;
}

const NON_CLASS_PREFIXES = new Set([
  'Event',
  'Male Classes',
  'Female Classes',
  'All Classes',
]);

export function classifyOutfit(
  id: number,
  name: string,
  _basePrice: number,
  subCategory: number,
): ClassifiedOutfit {
  const prefixMatch = name.match(/^\[([^\]]+)\]/);
  let className = 'Universal';
  if (prefixMatch) {
    const rawPrefix = prefixMatch[1].trim();
    if (!NON_CLASS_PREFIXES.has(rawPrefix)) {
      className = rawPrefix;
    } else if (rawPrefix === 'Event') {
      className = 'Universal (Event)';
    } else {
      className = `Universal (${rawPrefix})`;
    }
  }

  const extraction = extractionFor(name, id);
  const cronStones = extraction?.stones ?? 0;
  return {
    className,
    outfitTier: extraction?.tier ?? (subCategory === 5 ? 'event' : 'standard'),
    cronStones,
    valksCry: cronStones / 3,
    iconUrl: itemIconUrl(id),
  };
}
