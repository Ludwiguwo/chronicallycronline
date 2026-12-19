import { VALID_REGIONS, type RegionCode } from './types.js';
import { dropIds } from './dropIds.js';

// Only numeric observations and two enumerated codes can enter the pool.
// Each item is [base item ID, counted units]. Omitted means unobserved.
export const POOL_RULES = 1;
export type Observation = {
  rules: number;
  region: RegionCode;
  spot: string;
  minutes: number;
  rate: number;
  amount: number;
  trash: number;
  items: [number, number][];
};
export type PooledItem = { id: number; samples: number; hours: number; base: number; byAmount: number; observed: number };
export type PooledSpot = { spot: string; samples: number; hours: number; baseTrash: number; items: PooledItem[] };
export type Pool = { region: RegionCode; spots: PooledSpot[] };
export const GROUP_SIZE = 5;
export const MAX_BODY = 8192;
export const MAX_ITEMS = 128;
// Blue/yellow, journal, and one compatible amount consumable.
const amounts = new Set([0, 50, 100].flatMap(scroll => [0, 100, 150].flatMap(fever =>
  [0, 50, 60, 70, 80, 85, 90, 100].map(benefit => scroll + fever + benefit))));

export function exact(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}

function integer(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
}

export function validPoolAmount(n: unknown): n is number {
  return integer(n, 0, 350) && amounts.has(n);
}

export function validObservation(value: unknown): value is Observation {
  if (!exact(value, ['rules', 'region', 'spot', 'minutes', 'rate', 'amount', 'trash', 'items'])) return false;
  const { region, spot, minutes, rate, amount, trash, items } = value;
  if (value.rules !== POOL_RULES || typeof region !== 'string' || !VALID_REGIONS.has(region as RegionCode) ||
    typeof spot !== 'string' || !Object.hasOwn(dropIds, spot) || !integer(minutes, 5, 360) ||
    typeof rate !== 'number' || !integer(rate * 2, 0, 1000) ||
    !validPoolAmount(amount) ||
    !integer(trash, 1, Math.min(1_000_000, minutes * 3000)) ||
    !Array.isArray(items) || items.length > MAX_ITEMS) return false;
  const seen = new Set<number>();
  for (const pair of items) {
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    const [id, quantity] = pair;
    if (!dropIds[spot].includes(id) || seen.has(id) || !integer(quantity, 0, minutes * 200)) return false;
    seen.add(id);
  }
  return true;
}
