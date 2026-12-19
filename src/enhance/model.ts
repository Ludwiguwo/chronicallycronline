import { NPC_CRON_PRICE, type RegionCode } from '../../shared/types';
import { sets, yieldFor } from '../../shared/extraction';
export { pieces, sets, yieldFor } from '../../shared/extraction';

// PC reference. The displayed in-game success chance takes precedence over any
// stack formula, so presets supply only the threshold and the protection cost.
export const presets: Record<string, [essence: number, crons: number]> = {
  'Blackstar weapon / TRI': [6, 100],
  'Blackstar weapon / TET': [9, 591],
  'Blackstar weapon / PEN': [15, 3670],
  'Sovereign weapon / DUO': [5, 320],
  'Sovereign weapon / TRI': [10, 560],
  'Sovereign weapon / TET': [20, 780],
  'Sovereign weapon / PEN': [30, 970],
  'Sovereign weapon / HEX': [35, 1350],
  'Sovereign weapon / SEP': [50, 1550],
  'Sovereign weapon / OCT': [75, 2250],
  'Sovereign weapon / NOV': [165, 2760],
  'Sovereign weapon / DEC': [330, 3920],
  'Kharazad necklace / DUO': [5, 120],
  'Kharazad necklace / TRI': [7, 280],
  'Kharazad necklace / TET': [8, 540],
  'Kharazad necklace / PEN': [10, 840],
  'Kharazad necklace / HEX': [12, 1090],
  'Kharazad necklace / SEP': [15, 1480],
  'Kharazad necklace / OCT': [20, 1880],
  'Kharazad necklace / NOV': [25, 2850],
  'Kharazad necklace / DEC': [30, 3650],
};

export const startingPlan: {
  preset: string; chance: number; gain: number; cap: number; accrued: number; attempts: number;
  stones: number; unit: number; materials: number; repair: number; protected?: boolean;
} = {
  preset: 'Blackstar weapon / PEN', chance: 4.2, gain: 0, cap: 15, accrued: 0, attempts: 5,
  stones: 3670, unit: NPC_CRON_PRICE, materials: 0, repair: 0,
};

export function forecast(plan: typeof startingPlan, options: {
  chanceAt?: (failures: number) => number;
  freeProtection?: number;
  downgradeRisk?: number;
  regrade?: number;
} = {}) {
  const { cap, accrued, chance, gain, attempts, unit, materials, repair } = plan;
  const stones = plan.protected === false ? 0 : plan.stones;
  const remaining = cap - accrued;
  let reach = 1;
  let expected = 0;
  let within = 0;
  let protectedAttempts = 0;
  let freeAttempts = 0;
  let maxCrons = 0;
  let anvil = 0;
  const outcomes = [];
  for (let i = 0; i <= remaining; i++) {
    // Pay only when we reach this attempt. Protection buys nothing when
    // success is guaranteed. Restoration is due on failure only.
    const guaranteed = i === remaining;
    const probability = guaranteed ? 1 : Math.min(1, (options.chanceAt?.(i) ?? chance + gain * i) / 100);
    if (guaranteed) anvil = reach;
    expected += reach;
    if (probability < 1) {
      if (i < (options.freeProtection ?? 0)) freeAttempts += reach;
      else {
        protectedAttempts += reach;
        maxCrons += stones;
      }
    }
    reach *= 1 - probability;
    const cumulative = 1 - reach;
    if (i < attempts) within = cumulative;
    outcomes.push({ step: i + 1, cumulative, probability, guaranteed });
    if (probability === 1) break;
  }
  const crons = protectedAttempts * stones;
  const protection = crons * unit;
  const supplies = expected * materials;
  const restoration = (expected - 1) * repair;
  const downgrades = (expected - 1) * (options.downgradeRisk ?? 0);
  const regrade = options.downgradeRisk ? (options.regrade ?? 0) : 0;
  const recovery = downgrades * regrade;
  return {
    within, expected, anvil, crons, protection, supplies, restoration, outcomes, maxCrons,
    protectedAttempts, freeAttempts, downgrades, recovery,
    total: protection + supplies + restoration + recovery,
    worst: outcomes.length * materials + maxCrons * unit + (outcomes.length - 1) * (repair + regrade),
  };
}

export function selection(stones: number) {
  return sets.find(([, , mask]) => yieldFor(mask) === stones)?.[2];
}

export type Extraction = {
  name: string; price: number; stones: number; vendor: number; target: number; owned: number;
  mask?: number; id?: number;
  checked?: number; stock?: number; stale?: boolean; confirmed?: boolean;
};

export const startingCrons: Extraction = {
  name: '', price: 0, stones: 993, vendor: NPC_CRON_PRICE, target: 3670, owned: 0,
};

export function compareCrons({ target, owned, stones, price, vendor, confirmed }: typeof startingCrons) {
  const need = Math.max(0, target - owned);
  const vendorCost = need * vendor;
  if (!price || !stones || confirmed === false) return { need, vendorCost, offer: null };
  const full = Math.floor(need / stones);
  const remainder = need % stones;
  const packs = Math.ceil(need / stones);
  const allOutfits = packs * price;
  // Below the last full box the cost is linear, so its minimum is at one
  // endpoint. The only other candidate is an extra box with leftover Crons.
  const mixed = full * price + remainder * vendor;
  const best = Math.min(vendorCost, mixed, allOutfits);
  const boxes = best === vendorCost ? 0 : best === mixed ? full : packs;
  return {
    need, vendorCost,
    offer: {
      full, remainder, mixed: Number.isSafeInteger(mixed) ? mixed : null,
      unit: price / stones, allOutfits: Number.isSafeInteger(allOutfits) ? allOutfits : null,
      packs, best, boxes, vendorCount: Math.max(0, need - boxes * stones),
      surplus: Math.max(0, boxes * stones - need), saved: vendorCost - best,
    },
  };
}

export const caphras = {
  'Boss armor': [153, 230, 307, 307, 713, 714, 1098, 1194, 1234, 1274, 1272, 1312, 1352, 1392, 1432, 1472, 1512, 1552, 1592, 1632],
  'Main or sub-weapon': [297, 389, 481, 573, 905, 1020, 1135, 1250, 1365, 1480, 1522, 1637, 1752, 1867, 1982, 2097, 2212, 2327, 2442, 2670],
  'Awakening weapon': [345, 451, 556, 662, 1044, 1176, 1308, 1440, 1573, 1705, 1752, 1884, 2016, 2148, 2280, 2412, 2544, 2676, 2808, 2988],
};

export const startingCaphras = {
  gear: 'Boss armor' as keyof typeof caphras | 'Custom', from: 0, to: 10,
  progress: 0, manual: 0, owned: 0, price: 0,
};

export function priceLevels({ gear, from, to, progress, manual, owned, price }: typeof startingCaphras) {
  let total = 0;
  const rows = (gear === 'Custom' ? [manual] : caphras[gear].slice(from, to))
    .map((cost, index) => {
      const stones = index === 0 && gear !== 'Custom' ? cost - progress : cost;
      total += stones;
      return { level: from + index + 1, stones, total, cost: price ? total * price : null };
    });
  const need = Math.max(0, total - owned);
  return { rows, total, need, cost: price || need === 0 ? need * price : null };
}

export function linkPrice(params: URLSearchParams, region: RegionCode, maximum: number) {
  const raw = params.get('price') ?? '';
  if (params.has('region') && params.get('region') !== region) return null;
  if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > maximum) return null;
  return Number(raw);
}

export function cronRate(p: Extraction) {
  return p.price && p.stones && p.confirmed !== false
    ? Math.min(p.vendor, Math.max(1, Math.round(p.price / p.stones))) : p.vendor;
}

export function stoneQuote(data: unknown, region: RegionCode) {
  const snapshot = data as Partial<import('../../shared/market').MarketQuotes> | null;
  if (!snapshot || snapshot.region !== region || typeof snapshot.stale !== 'boolean' ||
      !Number.isSafeInteger(snapshot.fetchedAt) || !snapshot.fetchedAt || snapshot.fetchedAt < 0 ||
      snapshot.fetchedAt > 8.64e15 || !Array.isArray(snapshot.variants)) return null;
  const price = snapshot.variants.find(item => item?.id === 721003 && item.sid === 0)?.basePrice;
  if (!price || !Number.isSafeInteger(price) || price < 1 || price > 1e8) return null;
  return { price, stale: snapshot.stale, fetchedAt: snapshot.fetchedAt };
}
