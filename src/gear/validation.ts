import { REGIONS, VALID_REGIONS, type RegionCode } from '../../shared/types';
import { empty, limit, maxCost, slots, type Build, type Piece, type Plans, type Stat } from './model';
import { validClass, validSelection } from './identity';
import { matchesListing } from './quote';
import { allRewards } from './rewards';
import { validAuxiliary } from './auxiliary';
import { validCharacter } from './character';
import { validLifeGear } from './lifeGear';
import { validPresets } from './presets';
import { validProgress } from './progress';
import { validSolare } from './solare';

const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const number = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const stats = Object.keys(empty).filter(k => k !== 'name' && k !== 'cost') as Stat[];

function validPrice(p: Piece, slot: number, region?: RegionCode) {
  const source = p.market;
  if (source === undefined) return true;
  if (source === 'reprice') return p.cost === 0;
  return record(source) && !!p.cost && !!p.name.trim() &&
    typeof source.region === 'string' && VALID_REGIONS.has(source.region) && (!region || region === source.region) &&
    number(source.id, 1, 999_999_999) && number(source.sid, 0, 99) &&
    typeof source.listing === 'string' && !!source.listing.trim() && source.listing.length <= 280 &&
    matchesListing(slot, p.name, source.id, source.sid, source.listing, p.equipment, !p.equipment);
}

function validPiece(p: Piece, index: number, className = 'Warrior', region?: RegionCode) {
  if (!record(p) || typeof p.name !== 'string' || p.name.length > 100 || !number(p.cost, 0, maxCost)) return false;
  if (p.solare !== undefined) return validSolare(p, index, className);
  const valid = p.equipment === undefined
    ? stats.every(k => slots[index].fields.includes(k) ? number(p[k], -999, 999) : p[k] === 0)
    : record(p.equipment) && validSelection(p.equipment, p, index, className);
  return valid && validPrice(p, index, region);
}

function validRewards(value: unknown): boolean {
  return Array.isArray(value) && new Set(value).size === value.length &&
    value.every(id => allRewards.some(r => r.id === id));
}

function validBuild(value: unknown, region?: RegionCode): value is Build {
  const build = value as Build;
  return record(value) && typeof build.name === 'string' && build.name.length <= 60 &&
    (build.className === undefined || validClass(build.className)) &&
    (build.claimed === undefined || validRewards(build.claimed)) &&
    (build.limits === undefined || (record(build.limits) && typeof build.limits.stock === 'boolean' &&
      typeof build.limits.includeEmpty === 'boolean' && validRewards(build.limits.available) &&
      Array.isArray(build.limits.locks) && new Set(build.limits.locks).size === build.limits.locks.length &&
      build.limits.locks.every(i => number(i, 0, 13)))) &&
    (build.revision === undefined || number(build.revision, 0, Number.MAX_SAFE_INTEGER)) &&
    (build.character === undefined || validCharacter(build.character)) &&
    (build.presets === undefined || validPresets(build.presets)) &&
    (build.progress === undefined || validProgress(build.progress)) &&
    (build.auxiliary === undefined || validAuxiliary(build.auxiliary)) &&
    (build.lifeGear === undefined || validLifeGear(build.lifeGear)) &&
    [build.ap, build.aap, build.dp].every(v => number(v, 0, 999)) &&
    Array.isArray(build.pieces) && build.pieces.length === slots.length &&
    build.pieces.every((p, index) => validPiece(p, index, build.className, region));
}

export function validPlans(value: unknown, region?: RegionCode): value is Plans {
  return record(value) && validBuild(value.draft, region) && number(value.budget, 0, maxCost * slots.length) &&
    Array.isArray(value.builds) && value.builds.length <= limit &&
    value.builds.every(b => validBuild(b, region) && b.name && b.name === b.name.trim()) &&
    new Set(value.builds.map(b => b.name.toLowerCase())).size === value.builds.length &&
    (value.options === undefined || Array.isArray(value.options) && value.options.length <= 60 &&
      value.options.every(o => o && validClass(o.className) && number(o.slot, 0, slots.length - 1) &&
        o.piece?.equipment && (o.estimate === undefined || (o.estimate === true &&
          !o.piece.market && o.piece.cost > 0 && o.piece.equipment.level > 0 && !o.piece.equipment.caphras)) &&
        o.piece.market !== 'reprice' && validPiece(o.piece, o.slot, o.className, region))) &&
    (value.compare === '' || value.builds.some(b => b.name === value.compare));
}

export const validators: Record<string, (value: unknown) => boolean> =
  Object.fromEntries(REGIONS.map(({ code }) => ['gear.' + code, (value: unknown) => validPlans(value, code)]));
