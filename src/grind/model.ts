import { SPOTS, type Spot } from './spots';
import { supplyTotals, validPresets, validSupplies } from './supplies';
import type { Supply, SupplyPreset } from './supplyTypes';

export type Drop = { id?: number; sid?: number; item: string; quantity: number; unitNet: number };
export type Loot = {
  trash: number;
  price: number;
  drops: Drop[];
  extra: number;
  costs: number;
  supplies?: Supply[];
  notes: string;
};
// Keep the backup schema. "banked" is the entered duration in milliseconds.
// A non-null legacy timestamp means the player must verify the duration.
export type Draft = Loot & { spotId: string; banked: number; started: number | null };
export type Session = Loot & { spot: string; durationMs: number; ended: number };
export type Profile = {
  custom: Spot[];
  draft: Draft;
  history: Session[];
  goal: number;
  opening: number;
  presets?: SupplyPreset[];
};

export function fresh(spot: Spot): Draft {
  return {
    spotId: spot.id, banked: 0, started: null, trash: 0, price: spot.price,
    extra: 0, costs: 0, drops: [], notes: '',
  };
}

export const initial: Profile = {
  custom: [], draft: fresh(SPOTS[0]), history: [], goal: 0, opening: 0,
};

export function hasDraft(draft: Draft) {
  return !!(draft.started !== null || draft.banked || draft.trash || draft.drops.length ||
    draft.notes || draft.extra || draft.costs || draft.supplies?.length);
}

export function needsDuration(draft: Draft) {
  return draft.started !== null || draft.banked <= 0;
}

export function gross(loot: Loot): number {
  return loot.trash * loot.price + loot.extra +
    loot.drops.reduce((sum, d) => sum + d.quantity * d.unitNet, 0);
}

export function profit(loot: Loot): number {
  return gross(loot) - loot.costs - supplyTotals(loot.supplies).total;
}

// Zero-valued lines still use the existing arithmetic and save format. Only
// a positive quantity can make a result partial, including older sessions.
export function unpricedLoot(loot: Loot): boolean {
  return (loot.trash > 0 && !loot.price) || loot.drops.some(d => d.quantity > 0 && !d.unitNet);
}

export function unpriced(loot: Loot): boolean {
  return unpricedLoot(loot) || supplyTotals(loot.supplies).partial;
}

export function rate(net: number, durationMs: number): number | null {
  return durationMs > 0 ? Math.round(net / durationMs * 3_600_000) : null;
}

export function totals(sessions: Session[]) {
  const net = sessions.reduce((sum, s) => sum + profit(s), 0);
  const durationMs = sessions.reduce((sum, s) => sum + s.durationMs, 0);
  return { net, durationMs, perHour: rate(net, durationMs), partial: sessions.some(unpriced) };
}

export function bySpot(sessions: Session[]) {
  const groups = new Map<string, Session[]>();
  for (const entry of sessions) {
    const group = groups.get(entry.spot) ?? [];
    group.push(entry);
    groups.set(entry.spot, group);
  }
  return Array.from(groups, ([spot, sessions]) => ({
    spot, count: sessions.length, ...totals(sessions),
  })).sort((a, b) => (b.perHour ?? 0) - (a.perHour ?? 0));
}

export function findSpot(profile: Profile, id: string) {
  return SPOTS.find(s => s.id === id) ?? profile.custom.find(s => s.id === id);
}

export function summarize(profile: Profile) {
  const { draft, history, goal, opening } = profile;
  const { net, perHour, partial } = totals(history);
  const last = history[0];
  return {
    spot: findSpot(profile, draft.spotId)!.name,
    hasDraft: hasDraft(draft), elapsedMs: draft.banked,
    draftNeedsDuration: hasDraft(draft) && needsDuration(draft),
    sessions: history.length, totalNet: net, silverPerHour: perHour, partial,
    goal, saved: opening + net,
    latest: last ? { spot: last.spot, net: profit(last), durationMs: last.durationMs } : null,
  };
}

export function saveSession(profile: Profile, now: number): Profile {
  const { banked, started, spotId, ...loot } = profile.draft;
  const durationMs = banked;
  const spot = findSpot(profile, spotId);
  if (!spot || started !== null || !count(durationMs) || !durationMs || !count(now)
    || !validLoot(loot, durationMs) || !Number.isSafeInteger(profit(loot))) return profile;
  const entry = { ...loot, spot: spot.name, ended: now, durationMs };
  if (loot.supplies) entry.supplies = loot.supplies.map(line => ({ ...line }));
  return {
    ...profile,
    draft: { ...fresh(spot), price: loot.price },
    history: [entry, ...profile.history],
  };
}

export const MAX_SILVER = 999_999_999_999_999;
const count = (n: unknown, max = MAX_SILVER): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max;
const str = (v: unknown, max = 80): v is string => typeof v === 'string' && v.length <= max;
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function validLoot(v: unknown, durationMs: number): v is Loot {
  return record(v) && count(v.trash, 1_000_000) && count(v.price, 100_000_000)
    && count(v.extra) && count(v.costs) && str(v.notes, 240)
    && (v.supplies === undefined || validSupplies(v.supplies, durationMs))
    && Array.isArray(v.drops) && v.drops.length <= 30
    && v.drops.every(d => record(d) && (d.id === undefined || count(d.id, 999_999_999))
      && (d.sid === undefined || (d.id && count(d.sid, 99))) && str(d.item) && count(d.quantity, 1_000_000)
      && count(d.unitNet) && count(d.quantity * d.unitNet));
}

export function validProfile(v: unknown): boolean {
  if (!record(v) || !Array.isArray(v.custom) || !record(v.draft) || !Array.isArray(v.history)) return false;
  const d = v.draft;
  const ids = new Set(SPOTS.map(s => s.id));
  for (const spot of v.custom) {
    if (!record(spot) || !str(spot.id) || !/^custom-[a-z0-9-]+$/.test(spot.id) || ids.has(spot.id)
      || !str(spot.name) || !spot.name.trim() || !str(spot.area) || !count(spot.ap, 999)
      || !count(spot.dp, 999) || !count(spot.price, 100_000_000)) return false;
    ids.add(spot.id);
  }
  return str(d.spotId) && ids.has(d.spotId) && count(d.banked)
    && (d.started === null || count(d.started)) && validLoot(d, d.banked)
    && (v.presets === undefined || validPresets(v.presets))
    && count(v.goal) && count(v.opening)
    && v.history.every(s => record(s) && str(s.spot) && count(s.durationMs) && s.durationMs > 0
      && count(s.ended) && validLoot(s, s.durationMs) && Number.isSafeInteger(profit(s)));
}
