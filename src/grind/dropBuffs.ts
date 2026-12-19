import { itemFor } from './catalog';
import { addSupply } from './supplies';
import type { Supply } from './supplyTypes';

// Drop chance and junk amount are independent. Sources, patch and limits
// are documented in docs/drop-forecasts.md. Percentages are bonuses.
export const dropDefaults = {
  scroll: 0, fever: 0, blessing: 0, rateScroll: 0, workshop: 0, camp: 0,
  hot: 0, ecology: 0, luck: 0, pet: 0, lightstone: 0, other: 0,
  ball: false, fortuna: 0, fortune: false,
  kama: false, fame: false, otp: false, girin: false,
  arsha: false, shrine: false, conquest: 0, node: 0, edana: false, dellus: false,
};
// An omitted total follows the selected sources. Zero is an explicit total.
export type DropSetup = typeof dropDefaults & { manualRate?: number; manualAmount?: number };

export function validManualRate(n: number) {
  return typeof n === 'number' && n >= 0 && n <= 500 && Number.isInteger(n * 2);
}

export function validManualAmount(n: number) {
  return Number.isInteger(n) && n >= 0 && n <= 350;
}

export function validSetup(value: unknown): value is DropSetup {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const setup = value as DropSetup;
  if ((setup.manualRate !== undefined && !validManualRate(setup.manualRate)) ||
      (setup.manualAmount !== undefined && !validManualAmount(setup.manualAmount))) return false;
  const keys = Object.keys(dropDefaults) as (keyof typeof dropDefaults)[];
  if (Object.keys(value).some(k => k !== 'manualRate' && k !== 'manualAmount' && !Object.hasOwn(dropDefaults, k)) || keys.some(k => {
    if (['ball', 'fortuna', 'fortune'].includes(k) && !Object.hasOwn(value, k)) return false;
    const n = setup[k];
    return typeof dropDefaults[k] === 'boolean' ? typeof n !== 'boolean'
      : typeof n !== 'number' || !Number.isInteger(n) || n < 0;
  })) return false;
  return setup.scroll <= 2 && [0, 100, 150].includes(setup.fever) &&
    setup.blessing < amounts.length && setup.rateScroll <= 4 && setup.workshop <= 2 && setup.camp <= 5 &&
    setup.hot <= 300 && setup.ecology <= 30 && setup.luck <= 5 && setup.pet <= 5 &&
    setup.lightstone <= 30 && setup.other <= 300 && setup.node <= 20 &&
    [0, 20, 30].includes(setup.fortuna ?? 0) && [0, 20, 30, 50].includes(setup.conquest);
}

export const amounts = [0, 100, 100, 50, 60, 70, 80, 85, 90, 100];
export const ballEnds = Date.UTC(2026, 11, 31);
export const dellusEnds = Date.UTC(2026, 11, 24);
export function forPlanning(setup: DropSetup, region: string, now = Date.now()) {
  // A maintenance date isn't a known time. Stop offering the limited item
  // on that UTC date, without changing historical records or their math.
  const eligible = regionalDefaults(region);
  return { ...dropDefaults, ...setup,
    ball: eligible && !!setup.ball && now < ballEnds, dellus: eligible && setup.dellus && now < dellusEnds,
  };
}

export function tentLevel(lines: Supply[] = []) {
  const camp = lines.find(s => /^luck-[1-5]$/.test(s.key));
  return camp ? Number(camp.key.slice(-1)) : 0;
}

// The paid supply is the sole source of tent luck on a log. The plan
// also stores the tier so a clean handoff can materialize it exactly once.
export function applyBuffs(setup: DropSetup, lines: Supply[], durationMs: number) {
  const camp = tentLevel(lines);
  const supplies = setup.camp === camp ? lines : setup.camp
    ? addSupply(lines, itemFor('luck-' + setup.camp)!, durationMs)
    : lines.filter(line => !/^luck-[1-5]$/.test(line.key));
  return { supplies, buffs: { ...setup, camp: tentLevel(supplies) } };
}

export function calculatedBonus(s: DropSetup, edania: boolean, supplies?: Supply[]) {
  const camp = supplies ? tentLevel(supplies) : s.camp;
  const ordinary = (s.scroll ? 100 : 0) + (s.blessing === 2 ? 100 : 0) +
    [0, 50, 100, 100, 30][s.rateScroll] + s.workshop * 50 + camp * 10 +
    Math.max(s.hot, s.ball ? 100 : 0) + (s.fortuna ?? 0) + (s.fortune ? 20 : 0) +
    s.ecology + s.luck * 2.5 + s.pet + s.lightstone + s.other +
    (s.kama ? 20 : 0) + (s.fame ? 10 : 0) + (s.otp ? 5 : 0) + (s.girin ? 10 : 0);
  const regular = Math.min(ordinary, 300);
  const extra = (s.arsha ? 50 : 0) + (s.shrine ? 20 : 0) + s.conquest + s.node * 0.5 +
    (edania && s.edana ? 100 : 0) + (s.dellus ? 50 : 0);
  const rate = Math.min(500, regular + extra);
  const amount = s.scroll * 50 + s.fever + amounts[s.blessing];
  return { rate, amount, ordinary, regular, extra, capped: ordinary - regular,
    beyondCap: regular + extra - rate, camp };
}

export function dropBonus(s: DropSetup, edania: boolean, supplies?: Supply[]) {
  const calculated = calculatedBonus(s, edania, supplies);
  return { ...calculated, rate: s.manualRate ?? calculated.rate, amount: s.manualAmount ?? calculated.amount };
}

export type Bonuses = ReturnType<typeof dropBonus>;
export type DropPlan = { setup: DropSetup; spot: string };

export function atSpot(plan: DropPlan, spotId: string, region: string, now = Date.now()) {
  const setup = forPlanning(plan.setup, region, now);
  if (plan.spot === spotId) return setup;
  return { ...setup, node: 0, edana: false };
}

export function regionalDefaults(region: string) {
  return region === 'eu' || region === 'na';
}
