import { SPOTS, type Spot } from './spots';
import { itemFor } from './catalog';
import { recall, supplyTotals, validPresets, validSupplies } from './supplies';
import type { Supply, SupplyPreset } from './supplyTypes';
import { applyBuffs, dropDefaults, forPlanning, tentLevel, validSetup, type DropSetup, type DropPlan } from './dropBuffs';

export type Drop = { id?: number; sid?: number; item: string; quantity: number; unitNet: number; kept?: boolean; counted?: boolean };
export type Loot = {
  trash: number;
  price: number;
  drops: Drop[];
  extra: number;
  costs: number;
  supplies?: Supply[];
  buffs?: DropSetup;
  notes: string;
};
// Keep the backup schema. "banked" is the entered duration in milliseconds.
// A non-null legacy timestamp means the player must verify the duration.
export type Draft = Loot & { spotId: string; banked: number; started: number | null };
export type Session = Loot & { spot: string; zone?: string; durationMs: number; ended: number };
export type Profile = {
  custom: Spot[];
  draft: Draft;
  history: Session[];
  goal: number;
  opening: number;
  presets?: SupplyPreset[];
  plan?: DropPlan;
  forecast?: import('./forecast').Source;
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
    draft.notes || draft.extra || draft.costs || draft.supplies?.length || draft.buffs);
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
  return (loot.trash > 0 && !loot.price) || loot.drops.some(d => d.quantity > 0 && !d.unitNet && !d.kept);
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

// Original saves stored a display name only. Match the old spelling without
// changing the receipt or treating an explicitly identified custom zone as it.
export function zoneId(run: Session) {
  return run.zone ?? (run.spot === 'Zephyrus Castle' ? 'zephyrus-castle'
    : SPOTS.find(s => s.name === run.spot)?.id);
}

export function sessionName(run: Session) {
  const id = zoneId(run);
  return SPOTS.find(s => s.id === id)?.name ?? run.spot;
}

// Keep the index in the full history for edits and deletions. More than
// one imported session can have the same timestamp.
export function historyRows(sessions: Session[], days = 0, zone = '', now = Date.now()) {
  const start = now - days * 86_400_000;
  return sessions.map((session, index) => ({ session, index })).filter(({ session }) =>
    (!days || (session.ended >= start && session.ended <= now)) && (!zone || sessionName(session) === zone));
}

export function bySpot(sessions: Session[]) {
  const groups = new Map<string, Session[]>();
  for (const entry of sessions) {
    const name = sessionName(entry);
    const group = groups.get(name) ?? [];
    group.push(entry);
    groups.set(name, group);
  }
  return Array.from(groups, ([spot, sessions]) => ({
    spot, count: sessions.length, ...totals(sessions),
  })).sort((a, b) => (b.perHour ?? 0) - (a.perHour ?? 0));
}

export function findSpot(profile: Profile, id: string) {
  return SPOTS.find(s => s.id === id) ?? profile.custom.find(s => s.id === id);
}

function repeatSpot(profile: Profile, run: Session) {
  const id = zoneId(run);
  return id ? findSpot(profile, id) : profile.custom.find(s => s.name === run.spot);
}

export function repeatReason(profile: Profile, run: Session): string | undefined {
  const { draft } = profile;
  if (hasDraft(draft)) return 'Finish the current draft first.';
  if (draft.price !== findSpot(profile, draft.spotId)?.price) return 'The current draft has an edited trash price.';
  if (!repeatSpot(profile, run)) return 'This zone is no longer available.';
}

export function repeatRun(profile: Profile, run: Session, region: string, now = Date.now()): Profile {
  if (repeatReason(profile, run)) return profile;
  // The history may have changed in another tab since the button rendered.
  const receipt = JSON.stringify(run);
  if (!profile.history.some(s => s.ended === run.ended && JSON.stringify(s) === receipt)) return profile;
  const spot = repeatSpot(profile, run)!;
  const active = (run.supplies ?? []).filter(line => itemFor(line.key)?.group !== 'Potions');
  const supplies = recall(active, 0, false);
  const setup = forPlanning(run.buffs ?? dropDefaults, region, now);
  if (run.supplies) setup.camp = tentLevel(supplies);
  const draft = { ...fresh(spot), ...applyBuffs(setup, supplies, 0) };
  return { ...profile, draft };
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

export function saveSession(profile: Profile, now: number, region = ''): Profile {
  const { banked, started, spotId, ...loot } = profile.draft;
  const durationMs = banked;
  const spot = findSpot(profile, spotId);
  if (!spot || started !== null || !count(durationMs) || !durationMs || !count(now)
    || !validLoot(loot, durationMs) || !Number.isSafeInteger(profit(loot))) return profile;
  const entry = { ...loot, spot: spot.name, zone: spot.id, ended: now, durationMs,
    buffs: { ...forPlanning(loot.buffs ?? dropDefaults, region, now), camp: tentLevel(loot.supplies) } };
  if (loot.supplies) entry.supplies = loot.supplies.map(line => ({ ...line }));
  return {
    ...profile,
    draft: { ...fresh(spot), price: loot.price },
    history: [entry, ...profile.history],
  };
}

export const MAX_SILVER = 999_999_999_999_999;
// This guards local storage and backup size. It is separate from the
// companion v1 file contract (30) and larger than any built-in table.
export const MAX_LINES = 256;
const count = (n: unknown, max = MAX_SILVER): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max;
const str = (v: unknown, max = 80): v is string => typeof v === 'string' && v.length <= max;
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function validLoot(v: unknown, durationMs: number): v is Loot {
  return record(v) && count(v.trash, 1_000_000) && count(v.price, 100_000_000)
    && count(v.extra) && count(v.costs) && str(v.notes, 240)
    && (v.supplies === undefined || validSupplies(v.supplies, durationMs))
    && (v.buffs === undefined || validSetup(v.buffs))
    && Array.isArray(v.drops) && v.drops.length <= MAX_LINES
    && v.drops.every(d => record(d) && (d.id === undefined || count(d.id, 999_999_999))
      && (d.sid === undefined || (d.id && count(d.sid, 99))) && str(d.item, d.id ? 140 : 80) && count(d.quantity, 1_000_000)
      && (d.counted === undefined || typeof d.counted === 'boolean')
      && (d.kept === undefined || d.kept === false || (d.kept === true && d.unitNet === 0))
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
    && (v.forecast === undefined || v.forecast === 'Reference' || v.forecast === 'My runs' || v.forecast === 'Community')
    && (v.plan === undefined || (record(v.plan) && str(v.plan.spot) && validSetup(v.plan.setup)))
    && (d.started === null || count(d.started)) && validLoot(d, d.banked)
    && (v.presets === undefined || validPresets(v.presets))
    && count(v.goal) && count(v.opening)
    && v.history.every(s => record(s) && str(s.spot) && (s.zone === undefined || str(s.zone))
      && count(s.durationMs) && s.durationMs > 0
      && count(s.ended) && validLoot(s, s.durationMs) && Number.isSafeInteger(profit(s)));
}
