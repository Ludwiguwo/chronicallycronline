import type { OutfitTier } from '../shared/types.js';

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

/**
 * Standard BDO Outfit Extraction values at Blacksmith NPC:
 * - Premium Outfit Set (7pc: Armor 261 + Awake 192 + Main 162 + Helm 108 + Sub 96 + Gloves 87 + Shoes 87) = 993 Crons / 331 Valks
 * - Classic / Succession Set (6pc: no Awakening weapon) = 801 Crons / 267 Valks
 * - Awakening Set (Armor+Helm+Gloves+Shoes+Awakening = 543 + 192) = 735 Crons / 245 Valks
 * - Standard Outfit Set (4pc: Armor 261 + Helm 108 + Gloves 87 + Shoes 87) = 543 Crons / 181 Valks
 * - Deluxe / Special Sets (e.g. 3.83B Lifeguard / All Howls' Eve / Badakka): not standard Cron-efficient melting sets
 */
export function classifyOutfit(
  id: number,
  name: string,
  basePrice: number,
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

  let outfitTier: OutfitTier;
  let cronStones: number;
  let valksCry: number;

  if (/premium/i.test(name)) {
    outfitTier = 'premium';
    cronStones = 993;
    valksCry = 331;
  } else if (basePrice >= 2_200_000_000) {
    outfitTier = 'deluxe';
    // Special 3.83B / 2.24B themed boxes vary; most standard 4pc+extras extract for ~993 crons max
    cronStones = 993;
    valksCry = 331;
  } else if (subCategory === 5 || /^\[Event\]/i.test(name)) {
    outfitTier = 'event';
    if (/classic|succession/i.test(name) || basePrice >= 1_500_000_000) {
      cronStones = 801;
      valksCry = 267;
    } else {
      cronStones = 543;
      valksCry = 181;
    }
  } else if (/awakening/i.test(name)) {
    outfitTier = 'awakening';
    cronStones = 735;
    valksCry = 245;
  } else if (/classic|succession/i.test(name) || basePrice >= 1_450_000_000) {
    outfitTier = 'classic';
    cronStones = 801;
    valksCry = 267;
  } else {
    outfitTier = 'standard';
    cronStones = 543;
    valksCry = 181;
  }

  const iconUrl = `https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/${id}.png`;

  return {
    className,
    outfitTier,
    cronStones,
    valksCry,
    iconUrl,
  };
}
