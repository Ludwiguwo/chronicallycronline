import { POOL_RULES, GROUP_SIZE, validObservation, type Observation, type Pool } from '../../shared/pool';
import type { RegionCode } from '../../shared/types';
import { dropBonus, dropDefaults } from './dropBuffs';
import type { Session } from './model';
import { allDrops, lootNames } from './rates';
import { SPOTS } from './spots';

export function measurement(run: Session, region: RegionCode, includeZero: boolean) {
  const spot = SPOTS.find(s => s.id === run.zone);
  if (!spot) return;
  const { rate, amount } = dropBonus(run.buffs ?? dropDefaults, spot.area === 'Edania', run.supplies);
  const known = allDrops(spot.id).filter(d => !d.sid && d.id !== 1);
  const counts = new Map<number, number>();
  for (const d of run.drops) {
    if (!d.id || d.sid || !known.some(item => item.id === d.id) || d.item !== lootNames[d.id] ||
      (!d.quantity && !d.counted)) continue;
    counts.set(d.id, (counts.get(d.id) ?? 0) + d.quantity);
  }
  const unseen = known.filter(d => !counts.has(d.id));
  if (includeZero) for (const d of unseen) counts.set(d.id, 0);
  const sample: Observation = {
    rules: POOL_RULES, region, spot: spot.id, minutes: Math.round(run.durationMs / 60_000),
    rate, amount, trash: run.trash, items: [...counts],
  };
  return { sample, unseen };
}

export type Receipt = { key: string; region: RegionCode; sample?: Observation; pending: boolean; withdrawing?: boolean };
const prefix = 'cc.removal.v1.';

export function receipts(region: RegionCode) {
  const rows: Receipt[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const storageKey = localStorage.key(i);
      if (!storageKey?.startsWith(prefix + region + '.')) continue;
      const key = storageKey.slice((prefix + region + '.').length);
      if (!/^[0-9a-f]{64}$/.test(key)) continue;
      let sample: Observation | undefined, pending = false, withdrawing = false;
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Receipt;
        if (validObservation(saved?.sample) && saved.sample.region === region) {
          sample = saved.sample;
          withdrawing = saved.withdrawing === true;
          pending = !withdrawing && saved.pending === true;
        }
      } catch { /* Only the key is required to withdraw a contribution. */ }
      // Withdrawals must survive rule changes, retired item IDs, and
      // corrupted previews. Never render or retry invalid measurements.
      rows.push({ key, region, sample, pending, ...(withdrawing && { withdrawing }) });
    }
  } catch { /* Sending is blocked unless we can first save a removal key. */ }
  return rows;
}

function remember({ key, region, sample, pending, withdrawing }: Receipt) {
  const id = prefix + region + '.' + key;
  const value = JSON.stringify({ sample, pending, withdrawing });
  try {
    localStorage.setItem(id, value);
    return localStorage.getItem(id) === value;
  } catch {
    return false;
  }
}

function forget(receipt: Receipt) {
  try {
    localStorage.removeItem(prefix + receipt.region + '.' + receipt.key);
  } catch { /* Removals are idempotent and can be retried. */ }
}

// Only a newly reviewed sample can create a receipt. A retry from an
// older tab must never recreate a withdrawn or superseded receipt.
const fresh = new WeakSet<Receipt>();

export function startReceipt(sample: Observation): Receipt {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
  const receipt = { key, region:sample.region, sample, pending: true };
  fresh.add(receipt);
  return receipt;
}

const anonymous = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' } as const;

export async function publish(receipt: Receipt, remove = false) {
  const { key, sample } = receipt;
  if (!/^[0-9a-f]{64}$/.test(key) ||
      (!remove && (!validObservation(sample) || sample.region !== receipt.region || !receipt.pending))) return 'invalid';
  const initial = fresh.has(receipt);
  if (!remove && initial) {
    if (!remember(receipt)) return 'storage';
    fresh.delete(receipt);
  } else {
    const current = receipts(receipt.region).find(row => row.key === key);
    if (remove) {
      // Keep withdrawal available offline, but retire the retry action.
      if (current?.sample && !remember({ ...current, pending:false, withdrawing:true })) {
        // At quota, shrink to a withdrawal-only record instead of leaving a retry.
        remember({ key, region:receipt.region, pending:false });
      }
    } else if (!current?.pending || JSON.stringify(current.sample) !== JSON.stringify(sample)) {
      return 'invalid';
    }
  }
  try {
    const response = await fetch('/api/grind-pool', {
      ...anonymous, method: remove ? 'DELETE' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(remove ? { key } : { key, sample }),
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 409 && !remove) {
      // A damaged retry may conflict with the original sample under this
      // key. Keep the ability to withdraw it without trusting the preview.
      if (initial) forget(receipt);
      else {
        const current = receipts(receipt.region).find(row => row.key === key);
        if (current?.pending) remember({ key, region:receipt.region, pending:false });
      }
      return 'duplicate';
    }
    if (!response.ok || (await response.json()).ok !== true) return 'unconfirmed';
    if (remove) forget(receipt);
    else {
      const current = receipts(receipt.region).find(row => row.key === key);
      if (!current) return 'invalid';
      if (current.withdrawing) return 'withdrawing';
      if (current.pending) remember({ ...current, pending: false });
    }
    return remove ? 'removed' : 'sent';
  } catch {
    return 'unconfirmed';
  }
}

export async function readPool(region: RegionCode, signal: AbortSignal): Promise<Pool> {
  const response = await fetch('/api/grind-pool?region=' + region, { ...anonymous, signal });
  if (!response.ok) throw new Error();
  const data = await response.json() as Pool;
  const count = (n: number) => Number.isSafeInteger(n) && n >= GROUP_SIZE && n % GROUP_SIZE === 0;
  const value = (n: number) => Number.isFinite(n) && n >= 0;
  if (data?.region !== region || !Array.isArray(data.spots) || data.spots.some(p =>
    !p || typeof p.spot !== 'string' || !count(p.samples) || !value(p.hours) || !value(p.baseTrash) ||
    !Array.isArray(p.items) || p.items.some(i => !i || !count(i.samples) || !value(i.hours) ||
      !value(i.base) || !value(i.observed) || !value(i.byAmount)))) throw new Error();
  return data;
}
