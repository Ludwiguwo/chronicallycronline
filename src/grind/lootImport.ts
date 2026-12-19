import { VALID_REGIONS, type RegionCode } from '../../shared/types';
import { lootNames } from './rates';
import { SPOTS } from './spots';

export type LootFile = {
  format: 'chronically-cronline/loot-v1';
  region: RegionCode;
  spotId: string;
  durationMs: number;
  trash: number;
  drops: { item: string; quantity: number; id?: number }[];
};

// Primary vendor item only. Additional vendor items with different prices
// stay separate. Sources and patch exceptions are in SOURCES.md.
export const vendorItems: Record<string, string> = {
  'desert-naga-temple': "Desert Naga's Webfoot",
  'cadry-ruins': "Cadry's Token",
  'pollys-forest': "Mushroom Hypha",
  'blood-wolf-settlement': "Blood Wolf Mane",
  'centaurus-herd': "Centaurus Mane",
  'roud-sulfur-mine': "Sulfur Fragment",
  'pila-ku-jail': "Warder's Token Piece",
  'manshaum-forest': "Narc Magic Mark",
  'mirumok-ruins': "Degraded Wood Fragment",
  'biraghi-den-elvia': "Proof of Reckless Courage",
  'aakman-temple': "Aakman Guardian's Token",
  'kratuga-ancient-ruins': "Iridescent Rock Piece",
  'hystria-ruins': "Hystria Ruins Fragment",
  'tunkuta': "Broken Horn Fragment",
  'orc-camp-elvia': "Oily Orange Mushroom",
  'bloody-monastery-elvia': "Proof of Blind Faith",
  'abandoned-monastery': "Shadow Knight's Armor Ornament",
  'primal-giant-post-elvia': "Scornful Spear",
  'oluns-valley': "Golem's Heart Fragment",
  'honglim-base': "Faded Bandit Mask",
  'sycraia-ruins-upper': "Destroyed Ancient Weapon Power Stone",
  'hexe-sanctuary-elvia': "Howling Bone Fragment",
  'crypt-of-resting-thoughts': "Abyssal Ash",
  'ash-forest': "Specter's Cloth",
  'roud-sulfur-mine-dehkia': "Tainted Sulfur Fragment",
  'yzrahid-highlands': "Corrupt Power Source",
  'quint-hill-elvia': "Fiery Troll Hide",
  'city-of-the-dead': "Mark of the Black Sands",
  'tungrad-ruins': "Tungrad Ruins Fragment",
  'cadry-ruins-dehkia': "Tainted Cadry's Token",
  'dokkebi-forest': "Discarded Kkebicap",
  'darkseekers-retreat': "Decayed Cloth",
  'gyfin-rhasia-temple-underground': "Bronze Fragment of Deep Delusion",
  'nymphamare-castle': "Contaminated Coral Piece",
  'jade-starlight-forest': "Shining Starlit Jade Powder",
  'orbita-castle': "Lightlost Core",
  'tenebraum-castle': "Ancient Soldier Fragment",
  'stars-end': "Corrupted Sanguine Crystal",
  'zephyrus-castle': "Hardened Lava Chunk",
  'gavinya-coastal-cliff': "Sulfur Golem Fragment",
  'aphrodon-temple': "Branch of Abundance",
  'hermesia-inner-castle': "Black Crystal Fragment",
  'magaia-temple': "Elion Follower's Helmet",
  'scales-of-judgment': "Elion Follower's Mark",
  'event-horizon': "Broken Gloves of the Void",
};

function fields(value: unknown, keys: string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) &&
    Object.keys(value).every(key => keys.includes(key));
}

function integer(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
}

function itemKey(item: string) {
  return item.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
}

export function parseLoot(value: unknown, region: RegionCode): LootFile {
  if (!fields(value, ['format', 'region', 'spotId', 'durationMs', 'trash', 'drops']) ||
      value.format !== 'chronically-cronline/loot-v1') {
    throw new Error('Choose a companion loot-v1 file. Only reviewed counts can be imported.');
  }
  if (typeof value.region !== 'string' || !VALID_REGIONS.has(value.region) || value.region.startsWith('console_')) {
    throw new Error('The loot file needs a supported PC region.');
  }
  if (value.region !== region) {
    throw new Error('Switch to ' + value.region.toUpperCase() + ' (PC) to open this file.');
  }
  const spot = SPOTS.find(s => s.id === value.spotId);
  if (!spot) throw new Error('The loot file needs a built-in grind spot.');
  if (!integer(value.durationMs, 1, 86_400_000)) throw new Error('Enter a duration over zero and up to 24 hours.');
  if (!integer(value.trash, 0, 1_000_000)) throw new Error('Check the trash count in the file (0 to 1,000,000).');
  if (!Array.isArray(value.drops) || value.drops.length > 30) throw new Error('Use a list of up to 30 drops.');
  const seen = new Set<string>();
  const drops = value.drops.map((drop, index) => {
    const row = 'Drop ' + (index + 1);
    if (!fields(drop, ['item', 'quantity', 'id']) || typeof drop.item !== 'string' ||
      !drop.item || drop.item.trim() !== drop.item || drop.item.length > 80 ||
      /[\p{Cc}\p{Cf}\p{Cs}]/u.test(drop.item) || !integer(drop.quantity, 1, 1_000_000)) {
      throw new Error(row + ' needs a name up to 80 characters and a count from 1 to 1,000,000.');
    }
    const key = itemKey(drop.item);
    if (key === itemKey(vendorItems[spot.id]) || key === 'trash' || key === 'trash loot') {
      throw new Error(row + ' belongs in the trash count. Check it in the companion.');
    }
    if (seen.has(key)) throw new Error(row + ' repeats an earlier drop. Combine its counts in the companion.');
    seen.add(key);
    const { item, quantity, id } = drop;
    if (id === undefined) return { item, quantity };
    if (!integer(id, 1, 999_999_999) || lootNames[id] !== item) {
      throw new Error(row + ' has an unknown item ID or a mismatched name.');
    }
    return { item, quantity, id };
  });
  return { format: value.format, region, spotId: spot.id, durationMs: value.durationMs, trash: value.trash, drops };
}

export async function readLootFile(file: File, region: RegionCode) {
  if (file.size > 32 * 1024) throw new Error('Choose a loot JSON file up to 32 KB.');
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()));
  } catch {
    throw new Error('Cannot read this file. Choose a UTF-8 JSON export from the companion.');
  }
  return parseLoot(value, region);
}
