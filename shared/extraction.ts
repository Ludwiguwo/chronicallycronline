import type { OutfitTier } from './types.js';

export interface Extraction {
  tier: OutfitTier;
  /** null until the player confirms the pieces or total in game. */
  stones: number | null;
}

// See docs/extraction-data.md for the component values and box contents.
export const pieces = [
  ['Helmet', 22028, 108], ['Armor', 22029, 261], ['Gloves', 48933, 87], ['Shoes', 48934, 87],
  ['Main', 22081, 162], ['Sub', 22096, 96], ['Awake', 22082, 192],
] as const;

const masks = { premium: 127, classic: 63, awakening: 79, standard: 15 };
export const sets = [
  ['Premium', 21629, masks.premium], ['Classic', 21630, masks.classic],
  ['Awakening', 617426, masks.awakening], ['Armor', 617427, masks.standard],
] as const;

// A mask distinguishes combinations with the same total (e.g. gloves and shoes).
export function yieldFor(mask: number) {
  return pieces.reduce((sum, [, , stones], index) => sum + ((mask & (1 << index)) ? stones : 0), 0);
}

const standard = yieldFor(masks.standard);
const classic = yieldFor(masks.classic);
const awakening = yieldFor(masks.awakening);
const premium = yieldFor(masks.premium);

const eventClassic = new Map([
  [44979, '[event] classic outfit box'],
  [45820, '[event] classic outfit box'],
  [45885, '[event] succession classic box'],
]);

// Generic names do not establish which armor pieces are in a box.
const fourPiece = new Map([
  [21313, '[warrior] marine romance outfit set'],
  [551162, '[lahn] garnet marniera outfit set'],
  [617427, '[wukong] karmic blaze outfit set'],
]);

/** Match English Pearl set names. A null result means no recognized outfit. */
export function extractionFor(name: string, id?: number): Extraction | null {
  const label = name.trim().replace(/\s+/g, ' ').toLowerCase();
  const variant = label.replace(/ (?:[abn]|\((?:long|short|r|w|calm|squall|scarred)\))$/, '');
  const set = variant.match(/\b(premium|classic|succession|awakening|standard) (?:outfit (?:set|box)|set)$/);
  const succession = /\bsuccession classic box$/.test(variant);
  const generic = /\b(?:outfit|apparel) (?:set|box)\b|\bbadakka box$/.test(label);
  if (!set && !succession && !generic) return null;

  if (label.includes('[event]')) {
    return { tier: 'event', stones: id && eventClassic.get(id) === label ? classic : null };
  }
  if (/\b(?:lifeguard|all howls['’] eve|badakka|deluxe|special|choose|select)\b/.test(label)) {
    return { tier: 'deluxe', stones: null };
  }
  // Some named sets combine armor slots. Keep their tier for outfit browsing.
  const combined = /\b(?:shudad|kharoxia)\b/.test(label);
  if (succession) return { tier: 'classic', stones: classic };
  switch (set?.[1]) {
    case 'premium': return { tier: 'premium', stones: combined ? null : premium };
    case 'classic':
    case 'succession': return { tier: 'classic', stones: combined ? null : classic };
    case 'awakening': return { tier: 'awakening', stones: awakening };
    case 'standard': return { tier: 'standard', stones: standard };
    default: return { tier: 'standard', stones: id && fourPiece.get(id) === label ? standard : null };
  }
}
