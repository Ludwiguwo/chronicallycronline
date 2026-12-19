import type { Pool } from '../../shared/pool';
import type { defaults } from '../market/validation';
import { atSpot, forPlanning, type DropPlan, type DropSetup } from './dropBuffs';
import { capturedDate, estimate, personalRates, type Forecast, type Pace, type Prices, type Source } from './forecast';
import type { Session } from './model';
import type { Spot } from './spots';

export type BuffPreview = {
  spot: Spot;
  forecast: Forecast;
  forecastFor: (setup: DropSetup) => Forecast;
  priceLabel: string;
  poolStatus?: 'loading' | 'unavailable';
};

export function priceLabel({ region, prices, fetchedAt, stale }: Prices) {
  const server = region.startsWith('console_') ? 'Console ' + region.slice(8).toUpperCase() : 'PC ' + region.toUpperCase();
  const age = fetchedAt ? (stale ? 'stale ' : '') +
    new Date(fetchedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : prices.size ? 'reference ' + capturedDate : 'NPC prices only';
  return server + ' ' + age;
}

export function buildForecasts(spots: Spot[], plan: DropPlan, history: Session[], source: Source,
  prices: Prices, bonus: typeof defaults, pool: Pool | null | undefined, now: number,
  paces?: Record<string, Pace>): Map<string, BuffPreview> {
  const label = priceLabel(prices);
  const shared = source === 'Community' && pool?.region === prices.region ? pool.spots : undefined;
  const poolStatus = source !== 'Community' || shared ? undefined : pool === null ? 'unavailable' : 'loading';
  return new Map(spots.map(spot => {
    const sample = source === 'My runs' ? personalRates(spot, history) : shared?.find(p => p.spot === spot.id);
    // Both sides of the comparison follow the current evidence, even when
    // regional prices or a community sample arrive while editing.
    const project = (setup: DropSetup) => estimate(spot, setup, bonus, source, prices, sample, paces?.[spot.id]);
    return [spot.id, {
      spot, forecast: project(atSpot(plan, spot.id, prices.region, now)),
      forecastFor: setup => project(forPlanning(setup, prices.region, now)),
      priceLabel: label, poolStatus,
    }];
  }));
}

export function selectedPreview(filtered: Spot[], open: string | null, forecasts: Map<string, BuffPreview>) {
  return open && filtered.some(s => s.id === open) ? forecasts.get(open) : undefined;
}

export function editPlan(plan: DropPlan, spotId: string | undefined, setup: DropSetup): DropPlan {
  // Keep the original area's effects on global edits, even if another
  // zone is open. An explicit local choice moves them to the new zone.
  const { node, edana } = plan.setup;
  if (!spotId || (spotId !== plan.spot && (node || edana) && !setup.node && !setup.edana)) {
    return { spot: plan.spot, setup: { ...setup, node, edana } };
  }
  return { spot: spotId, setup };
}
