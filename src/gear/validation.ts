import { REGIONS, VALID_REGIONS, type RegionCode } from '../../shared/types';
import { empty, limit, maxCost, slots, type Build, type Plans, type Stat } from './model';
import { matchesListing } from './quote';

const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const number = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const stats = Object.keys(empty).filter(k => k !== 'name' && k !== 'cost') as Stat[];

function validPrice(p: Record<string, unknown>, slot: number, region?: RegionCode) {
  const source = p.market;
  if (source === undefined) return true;
  if (source === 'reprice') return p.cost === 0;
  return record(source) && !!p.cost && typeof p.name === 'string' && !!p.name.trim() &&
    typeof source.region === 'string' && VALID_REGIONS.has(source.region) && (!region || region === source.region) &&
    number(source.id, 1, 999_999_999) && number(source.sid, 0, 99) &&
    typeof source.listing === 'string' && !!source.listing.trim() && source.listing.length <= 280 &&
    matchesListing(slot, p.name, source.id, source.sid, source.listing);
}

function validBuild(value: unknown, region?: RegionCode): value is Build {
  return record(value) && typeof value.name === 'string' && value.name.length <= 60 &&
    (value.revision === undefined || number(value.revision, 0, Number.MAX_SAFE_INTEGER)) &&
    [value.ap, value.aap, value.dp].every(v => number(v, 0, 999)) &&
    Array.isArray(value.pieces) && value.pieces.length === slots.length &&
    value.pieces.every((p, index) => record(p) && typeof p.name === 'string' && p.name.length <= 100 &&
      number(p.cost, 0, maxCost) && validPrice(p, index, region) &&
      stats.every(k => slots[index].fields.includes(k) ? number(p[k], -999, 999) : p[k] === 0));
}

export function validPlans(value: unknown, region?: RegionCode): value is Plans {
  return record(value) && validBuild(value.draft, region) && number(value.budget, 0, maxCost * slots.length) &&
    Array.isArray(value.builds) && value.builds.length <= limit &&
    value.builds.every(b => validBuild(b, region) && b.name && b.name === b.name.trim()) &&
    new Set(value.builds.map(b => b.name.toLowerCase())).size === value.builds.length &&
    (value.compare === '' || value.builds.some(b => b.name === value.compare));
}

export const validators: Record<string, (value: unknown) => boolean> =
  Object.fromEntries(REGIONS.map(({ code }) => ['gear.' + code, (value: unknown) => validPlans(value, code)]));
