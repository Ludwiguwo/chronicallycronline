import type { Listing } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import { levels, maxCost, revise, slots, totals, type Build } from './model';

// Only these verified armor listings use Base through PEN as SIDs 0-5.
const armor = [719897, 719898, 719899, 719900].map((id, i) =>
  ({ id, slot: i + 3, item: slots[i + 3].item! }));

export function armorTier(item: Listing) {
  if (armor.some(a => a.id === item.id && a.item === item.name) &&
      Number.isInteger(item.sid) && item.sid >= 0 && item.sid <= 5 &&
      item.minEnhance === item.sid && item.maxEnhance === item.sid) return levels[item.sid];
}

// Keep the canonical (+3) in links and backups. Show the same TRI label as Market.
export function listingTitle({ id, sid, listing }: { id: number; sid: number; listing: string }) {
  const known = armor.find(a => a.id === id);
  return known ? known.item + ' (' + levels[sid] + ')' : listing;
}

function compact(name: string) {
  return name.normalize('NFKC').toLowerCase().replace(/[^a-z0-9+]/g, '');
}

function target(slot: number, name: string) {
  const clean = compact(name);
  const known = armor.find(a => clean.replaceAll('+', '').includes(compact(a.item)));
  if (!known) return { manual: true, expected: null };

  // Recognize typed variants such as "tri: Labreska's Helmet" and "+3".
  // Ambiguous tiers and misplaced armor cannot fall back to a custom quote.
  const item = compact(known.item);
  const sid = levels.slice(0, 6).findIndex((level, i) =>
    [level.toLowerCase(), '+' + i].some(tier => clean === tier + item || clean === item + tier));
  return { manual: false, expected: slot === known.slot && sid >= 0 ? { ...known, sid } : null };
}

export function matchesListing(slot: number, name: string, id: number, sid: number, listing: string) {
  const { expected, manual } = target(slot, name);
  if (!manual && (!expected || expected.id !== id || expected.sid !== sid)) return false;
  const known = armor.find(a => a.id === id);
  if (known) return sid <= 5 && listing === known.item + ' (' + (sid ? '+' + sid : 'Base') + ')';
  return target(slot, listing).manual;
}

export function gearSearch(region: RegionCode, slot: number, name: string, revision = 0) {
  const clean = name.trim();
  const level = clean.split(/[: ]/)[0].toUpperCase();
  const term = levels.some(l => l.toUpperCase() === level) || /^\+\d+$/.test(level)
    ? clean.slice(level.length).replace(/^:?\s*/, '') : clean;
  const { expected } = target(slot, name);
  const params = new URLSearchParams(expected
    ? { id: String(expected.id), sid: String(expected.sid) } : { q: term || clean });
  if (clean) {
    params.set('slot', String(slot));
    params.set('piece', name);
    params.set('region', region);
    params.set('rev', String(revision));
  }
  return '#/market?' + params;
}

export function gearDestination(region: RegionCode, slot: number, name: string, revision = 0) {
  const { item, group } = slots[slot];
  const level = levels.findIndex(l => l + ' ' + item === name);
  if (!item || (name && level < 0) || group === 'Armor') {
    // An empty slot can browse, but has no draft piece to price yet.
    return { label: 'Market', href: name ? gearSearch(region, slot, name, revision)
      : '#/market?' + new URLSearchParams({ q: item || '' }) };
  }
  // Unlisted gear must never send players to an empty search. Only these
  // exact item groups have a verified enhancement table in the calculator.
  const kind = group === 'Weapons' ? 'Sovereign weapon' : item === 'Kharazad Necklace' ? 'Kharazad necklace' : null;
  if (!kind || level < 2) return null;
  return { label: 'Enhance to ' + levels[level], href: '#/enhance?' +
    new URLSearchParams({ gear: kind + ' / ' + levels[level], region }) };
}

function single(params: URLSearchParams, key: string) {
  const values = params.getAll(key);
  return values.length === 1 ? values[0] : '';
}

// A proposed goal in another tab can outlive the quote that funded it.
// Once the player confirms a goal it belongs to the grind log independently.
export function gearGoal(params: URLSearchParams, region: RegionCode, draft: Build) {
  if (single(params, 'from') !== 'gear' || single(params, 'region') !== region ||
      (params.has('rev') ? single(params, 'rev') !== String(draft.revision ?? 0)
        : draft.revision !== undefined)) return 0;
  const { cost } = totals(draft);
  return cost && single(params, 'goal') === String(cost) ? cost : 0;
}

export function gearContext(params: URLSearchParams, region: RegionCode, draft: Build) {
  const name = single(params, 'piece');
  const slot = Number(single(params, 'slot'));
  const rev = single(params, 'rev');
  if (!name.trim() || name.length > 100 || single(params, 'region') !== region ||
      !slots[slot] || single(params, 'slot') !== String(slot) ||
      draft.pieces[slot].name !== name || rev !== String(draft.revision ?? 0)) return null;
  const { manual, expected } = target(slot, name);
  const suffix = '&' + new URLSearchParams({ slot: String(slot), piece: name, region, rev });
  return { slot, name, label: slots[slot].label, suffix, manual, expected,
    requested: expected ? gearSearch(region, slot, name, draft.revision) : null };
}

// Check raw fields before Market can default a missing SID to Base or coerce
// invalid numbers. Both the outbound action and the return link go through here.
export function gearOffer(params: URLSearchParams, region: RegionCode, draft: Build) {
  const context = gearContext(params, region, draft);
  const listing = single(params, 'name');
  const id = Number(single(params, 'id'));
  const sid = Number(single(params, 'sid'));
  const price = Number(single(params, 'price'));
  if (!context || !listing.trim() || listing.length > 280 ||
      !/^[1-9]\d{0,8}$/.test(single(params, 'id')) || !/^(0|[1-9]\d?)$/.test(single(params, 'sid')) ||
      !/^[1-9]\d*$/.test(single(params, 'price')) || price > maxCost ||
      params.size !== 8) return null;

  if (!matchesListing(context.slot, context.name, id, sid, listing)) return null;
  return { ...context, listing, id, sid, price };
}

export function gearQuote(params: URLSearchParams, region: RegionCode, draft: Build, item: Listing) {
  if (params.has('price') || params.has('name') || single(params, 'id') !== String(item.id) ||
      single(params, 'sid') !== String(item.sid) || !item.name.trim()) return null;
  const tier = item.minEnhance === item.maxEnhance
    ? (item.sid ? '+' + item.sid : 'Base') : '+' + item.minEnhance + ' to +' + item.maxEnhance;
  const quote = new URLSearchParams(params);
  quote.set('price', String(item.basePrice));
  quote.set('name', item.name + ' (' + tier + ')');
  const offer = gearOffer(quote, region, draft);
  if (!offer || (armor.some(a => a.id === item.id) && !armorTier(item))) return null;
  return '#/gear?' + quote;
}

export function applyQuote(params: URLSearchParams, region: RegionCode, draft: Build) {
  const quote = gearOffer(params, region, draft);
  if (!quote) return draft;
  const { id, sid, listing, price, slot } = quote;
  const pieces = draft.pieces.map((p, i) => i === slot
    ? { ...p, cost: price, market: { region, id, sid, listing } } : p);
  return revise(draft, { pieces });
}
