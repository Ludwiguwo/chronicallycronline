import { REGIONS } from '../../shared/types';
import { nodes } from './nodes';
import type { Horse, Job, recovery, voyage } from './model';

const count = (v: number, max: number) => Number.isSafeInteger(v) && v >= 0 && v <= max;
const decimal = (v: number, max: number) => typeof v === 'number' && v >= 0 && v <= max && v === Math.round(v * 100) / 100;
const label = (v: string) => typeof v === 'string' && v.length <= 60;
const money = (v: number | null) => v === null || count(v, 500_000_000_000);
const weight = (v: number) => decimal(v, 1_000_000);

export type Workers = { hours: number; jobs: Job[] };

export function validWorkers(value: unknown): value is Workers {
  const w = value as Workers;
  return !!w && decimal(w.hours, 24) && Array.isArray(w.jobs) && w.jobs.length <= 50
    && w.jobs.every(j => !!j && label(j.name) && count(j.connection, 1000) && count(j.production, 1000)
      && (j.item === undefined || nodes.some(n => n.id === j.item)) && (j.worker === undefined || label(j.worker))
      && decimal(j.minutes, 10080) && decimal(j.units, 500)
      && (j.value === null || count(j.value, 100_000_000)) && count(j.expenses, 1_000_000_000));
}

export function validHorse(value: unknown): value is Horse {
  const h = value as Horse;
  return !!h && count(h.remaining, 1e10) && count(h.rate, 1e10) && money(h.listing) && decimal(h.payout, 100)
    && money(h.imperial) && count(h.purchase, 5e11) && count(h.supplies, 5e11);
}

export function validRoute(value: unknown): value is typeof voyage {
  const r = value as typeof voyage;
  return !!r && label(r.origin) && weight(r.capacity) && weight(r.cargo) && count(r.parley, 1e8)
    && (r.proceeds === undefined || money(r.proceeds)) && (r.expenses === undefined || money(r.expenses))
    && Array.isArray(r.stops) && r.stops.length >= 1 && r.stops.length <= 50
    && r.stops.every(s => !!s && label(s.name) && weight(s.load) && weight(s.unload)
      && count(s.parley, 1e8) && count(s.minutes, 10080));
}

export function validEnergy(value: unknown): value is typeof recovery {
  const e = value as typeof recovery;
  return !!e && count(e.current, 10000) && count(e.maximum, 10000) && count(e.target, 10000)
    && count(e.gain, 10000) && count(e.interval, 1440) && count(e.start, 8e15)
    && [0, 10, 20, 30, 50].includes(e.potion);
}

export const validators: Record<string, (value: unknown) => boolean> = Object.fromEntries(
  REGIONS.flatMap(({ code }) => [
    ['workers.' + code, validWorkers], ['horses.' + code, validHorse],
    ['barter.' + code, validRoute], ['energy.' + code, validEnergy],
  ]),
);
