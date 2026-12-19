import catalog from './data/catalog.js';

export { catalog };
export const DAY = 86_400_000;
const ids = new Map(Object.entries(catalog.lootNames).map(([id, name]) => [name, Number(id)]));
const regionExists = code => catalog.regions.some(region => code === region.code);
const spotExists = id => catalog.spots.some(spot => id === spot.id);
export const itemKey = name => name.trim().normalize('NFKC').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ');
const count = n => Number.isSafeInteger(n) && n > 0;
const validEntry = row => typeof row?.item === 'string' && count(row.quantity);

export function fresh(region = 'eu', spotId = 'orc-camp-elvia') {
  return { region, spotId, elapsedMs: 0, items: [], trashItem: null, review: [], status: 'idle' };
}

// A stored running session is a checkpoint, never permission to capture on launch.
export function recover(draft) {
  if (!draft || !regionExists(draft.region) || !spotExists(draft.spotId)
    || !Number.isSafeInteger(draft.elapsedMs) || draft.elapsedMs < 0 || draft.elapsedMs > DAY
    || !['idle', 'running', 'paused', 'stopped'].includes(draft.status)
    || !(draft.trashItem === null || typeof draft.trashItem === 'string')
    || !Array.isArray(draft.items) || !draft.items.every(validEntry)
    || !Array.isArray(draft.review) || !draft.review.every(row =>
      typeof row?.item === 'string' && (row.quantity === null || count(row.quantity)))) {
    throw new Error('This draft could not be restored. Check the last saved export.');
  }
  return { ...draft, status: draft.status === 'running' ? 'paused' : draft.status };
}

export function record(session, { accepted, review }) {
  for (const { item, quantity } of accepted) {
    const current = session.items.find(row => itemKey(row.item) === itemKey(item));
    if (current) current.quantity += quantity;
    else session.items.push({ item, quantity });
  }
  if (session.trashItem === null) {
    const expected = catalog.spots.find(spot => spot.id === session.spotId).trashName;
    session.trashItem = session.items.find(row => itemKey(row.item) === itemKey(expected))?.item ?? null;
  }
  for (const { item, quantity, confidence } of review) {
    session.review.push({ item, quantity, confidence });
  }
}

export function exportLoot(session) {
  const { region, spotId, elapsedMs: durationMs, status, items, trashItem, review } = session;
  if (status !== 'stopped') throw new Error('Stop capture to save the run.');
  if (!count(durationMs) || durationMs > DAY) throw new Error('Session length must be positive and at most 24 hours.');
  if (!regionExists(region) || !spotExists(spotId)) throw new Error('Choose a supported PC region and spot.');
  if (review.length) throw new Error('Resolve the remaining reads before saving.');
  if (trashItem !== null && !items.some(row => row.item === trashItem)) {
    throw new Error('Choose the vendor trash again or clear the selection.');
  }
  const vendor = catalog.spots.find(spot => spot.id === spotId).trashName;
  const seen = new Set();
  const drops = [];
  let trash = 0;
  for (const row of items) {
    if (!validEntry(row) || row.quantity > 1_000_000) {
      throw new Error('Use whole counts between 1 and 1,000,000 for each item.');
    }
    const item = row.item.trim();
    if (!item || item.length > 80 || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(item)) {
      throw new Error('Use item names of 1 to 80 characters on a single line.');
    }
    if (seen.has(itemKey(item))) throw new Error('Combine duplicate entries for ' + item + '.');
    seen.add(itemKey(item));
    if (row.item === trashItem) {
      trash = row.quantity;
    } else {
      if ([itemKey(vendor), 'trash', 'trash loot'].includes(itemKey(item))) {
        throw new Error('Select ' + item + ' as the vendor trash or correct the item name.');
      }
      const drop = { item, quantity: row.quantity };
      if (ids.has(item)) drop.id = ids.get(item);
      drops.push(drop);
    }
  }
  if (drops.length > 30) throw new Error('The website accepts up to 30 drops plus vendor trash. Review the list.');
  return { format: 'chronically-cronline/loot-v1', region, spotId, durationMs, trash, drops };
}
