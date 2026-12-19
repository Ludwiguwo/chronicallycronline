import type { PooledSpot, PooledItem } from '../../shared/pool';
import type { defaults } from '../market/validation';
import { dropBonus, validManualAmount, type Bonuses, type DropSetup } from './dropBuffs';
import type { Session } from './model';
import type { RegionCode } from '../../shared/types';
import data from './data/prices.json';
import { unitProceeds } from './quotes';
import { allDrops, spotLoot, type Drop } from './rates';
import type { Spot } from './spots';

export const capturedDate = data.date;
export type Prices = { region: RegionCode; prices: Map<number, number>; fetchedAt?: number; stale?: boolean };
const snapshots = Object.entries(data.prices).map(([region, prices]) => ({
  region: region as RegionCode, prices: new Map(Object.entries(prices).map(([id, value]) => [Number(id), value])),
}));

export function snapshot(region: RegionCode): Prices {
  return snapshots.find(r => r.region === region) ?? { region, prices: new Map() };
}

export function byContribution(a: { silver: number | null }, b: { silver: number | null }) {
  // null means no evidence. An observed zero ranks ahead of it. Equal
  // contributions retain catalog order, independent of displayed rounding.
  if (a.silver === null || b.silver === null) return Number(a.silver === null) - Number(b.silver === null);
  return b.silver - a.silver;
}

export type Source = 'Reference' | 'My runs' | 'Community';
export type Pace = { trash: number; amount: number };
export type Estimate = Drop & {
  count: number | null;
  net: number | null;
  silver: number | null;
  samples?: number;
  hours?: number;
};

function factor(bonus: number) {
  return 1 + bonus / 100;
}

export function adjustment(kind: Drop['rate'], { rate, amount }: Bonuses) {
  return kind === 'rate' ? factor(rate) : kind === 'amount' ? factor(amount) : 1;
}

// Rate and amount change the expected number of opportunities, not the
// value of a drop. Only an explicit count (including a recorded zero)
// contributes time to that item's estimate.
export function personalRates(spot: Spot, history: Session[]): PooledSpot | undefined {
  const logged = history.filter(s => s.zone === spot.id && s.buffs && s.durationMs > 0 && s.trash > 0);
  if (!logged.length) return;
  let time = 0, exposure = 0, trash = 0;
  const quantities = new Map<number, { units: number; hours: number; rate: number; amount: number; samples: number }>();
  for (const run of logged) {
    const bonus = dropBonus(run.buffs!, spot.area === 'Edania', run.supplies);
    const hours = run.durationMs / 3_600_000;
    time += hours;
    exposure += hours * factor(bonus.amount);
    trash += run.trash;
    const counted = new Map<number, number>();
    for (const d of run.drops) {
      if (!d.id || d.sid || (!d.quantity && !d.counted)) continue;
      counted.set(d.id, (counted.get(d.id) ?? 0) + d.quantity);
    }
    for (const [id, units] of counted) {
      const row = quantities.get(id) ?? { units: 0, hours: 0, rate: 0, amount: 0, samples: 0 };
      row.units += units;
      row.samples++;
      row.hours += hours;
      row.rate += hours * factor(bonus.rate);
      row.amount += hours * factor(bonus.amount);
      quantities.set(id, row);
    }
  }
  const items = Array.from(quantities, ([id, r]): PooledItem => ({
    id, samples: r.samples, hours: r.hours, base: r.units / r.rate, byAmount: r.units / r.amount,
    observed: r.units / r.hours,
  }));
  return { spot: spot.id, samples: logged.length, hours: time, baseTrash: trash / exposure, items };
}

export function estimate(spot: Spot, setup: DropSetup, bonus: typeof defaults, source: Source, prices: Prices,
  sample?: PooledSpot, input?: Pace) {
  const reference = source === 'Reference' ? spotLoot(spot.id) : undefined;
  const points = source !== 'Reference' && sample?.spot === spot.id ? sample : undefined;
  const buffs = dropBonus(setup, spot.area === 'Edania');
  const baseTrash = points?.baseTrash ?? (reference?.trashPerHour == null ? null : reference.trashPerHour / 2);
  // The player's trash/h already includes the amount bonus at entry.
  // Compare unbuffed yields to estimate relative clear speed once.
  const pace = baseTrash !== null && baseTrash > 0 && spot.price > 0 && input && Number.isInteger(input.trash) &&
    input.trash > 0 && input.trash <= 1_000_000 && validManualAmount(input.amount) ? input : undefined;
  const adjustedTrash = pace ? pace.trash / factor(pace.amount) : baseTrash;
  const speed = baseTrash && adjustedTrash ? adjustedTrash / baseTrash : 1;
  const trash = adjustedTrash === null ? null : Math.round(adjustedTrash * factor(buffs.amount));
  const rows = allDrops(spot.id).map((drop): Estimate => {
    const item = !drop.sid ? points?.items.find(i => i.id === drop.id) : undefined;
    const base = item ? (drop.rate === 'rate' ? item.base : drop.rate === 'amount' ? item.byAmount : item.observed)
      : reference && drop.perHour !== null ? drop.perHour / (['rate', 'amount'].includes(drop.rate) ? 2 : 1) : null;
    const scale = drop.rate === 'amount' || drop.rate === 'rate' ? speed : 1;
    const count = base == null ? null : base * scale * adjustment(drop.rate, buffs);
    const unitPrice = !drop.sid && drop.market ? prices.prices.get(drop.id) ?? null : null;
    const net = drop.vendor ?? unitProceeds(unitPrice ?? undefined, bonus) ?? null;
    return { ...drop, count, net, unitPrice, silver: count == null || net == null ? null : count * net,
      samples: item?.samples, hours: item?.hours };
  }).sort(byContribution);
  const unpriced = rows.filter(r => r.count && r.net == null).length;
  const unknown = rows.filter(r => r.count === null).length;
  const total = trash == null || !spot.price ? null
    : Math.round(trash * spot.price + rows.reduce((sum, d) => sum + (d.silver ?? 0), 0));
  return { source, region: prices.region, rows, trash, total, buffs, unpriced, unknown, baseTrash, pace,
    samples: points?.samples, hours: points?.hours ?? reference?.hours ?? null };
}

export type Forecast = ReturnType<typeof estimate>;
