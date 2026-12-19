import { route, type voyage } from './model';

// Base weight limits only. See docs/life-ride-sail.md for source and icon IDs.
export const ships = [
  { id: 49011, name: 'Sailboat', capacity: 5000 },
  { id: 49009, name: 'Frigate', capacity: 4000 },
  { id: 49029, name: 'Advance', capacity: 16500 },
  { id: 49030, name: 'Balance', capacity: 15000 },
  { id: 49031, name: 'Volante', capacity: 13500 },
  { id: 49032, name: 'Valor', capacity: 13500 },
];

export function itinerary(plan: typeof voyage) {
  const values = route(plan);
  const { proceeds, expenses, capacity, cargo } = plan;
  // Zero indexes departure. Check unload before loading at every stop.
  const firstCargo = capacity && cargo > capacity ? 0 :
    values.legs.findIndex(leg => leg.shortage || (capacity && leg.over)) + 1 || null;
  const firstParley = values.legs.findIndex(leg => leg.parley < 0) + 1 || null;
  const net = proceeds == null || expenses == null ? null : proceeds - expenses;
  return { ...values, firstCargo, firstParley, net };
}

export function measuredRate(gain: number, minutes: number) {
  if (!gain || !minutes) return null;
  return Math.round(gain * 60 / minutes);
}

export function finishTime(now: number, minutes: number) {
  const finish = new Date(now + minutes * 60_000);
  if (!Number.isFinite(finish.getTime())) return 'Outside calendar range';
  return finish.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    year: new Date(now).getFullYear() === finish.getFullYear() ? undefined : 'numeric',
  });
}
