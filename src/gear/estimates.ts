import type { RegionCode } from '../../shared/types';
import { equip, resolve } from './equipment';
import { maxCost, type Build } from './model';

// An average from Enhancement covers one attempt sequence, starting from
// the previous level of the identical piece. Preserve the existing slot
// cost separately. Never price a missing prerequisite as an owned item.
export function estimateOffer(params: URLSearchParams, region: RegionCode, draft: Build) {
  if (params.get('from') !== 'enhance' || params.get('region') !== region ||
      params.size !== new Set(params.keys()).size ||
      !['equipment', 'level', 'estimate'].every(k => /^[1-9]\d*$/.test(params.get(k) ?? ''))) return;
  const id = Number(params.get('equipment'));
  const level = Number(params.get('level'));
  const cost = Number(params.get('estimate'));
  const selected = resolve({ id, level, caphras: 0 });
  if (!selected || !Number.isSafeInteger(cost) || cost > maxCost) return;
  const linked = params.has('slot') || params.has('rev');
  if (linked && params.get('rev') !== String(draft.revision ?? 0)) return;
  const slots = selected.item.slots.filter(slot => {
    if (linked && params.get('slot') !== String(slot)) return false;
    const before = draft.pieces[slot];
    const current = before.equipment;
    return current?.id === id && current.level + 1 === level && !current.caphras &&
      before.market !== 'reprice' && before.cost + cost <= maxCost;
  });
  const piece = { ...equip(selected.item, selected.tier), cost, market: undefined };
  return { slots, piece };
}

export function linkBuild(query: string, slot: number, revision = 0, target = 'ap', hand = 'ap') {
  const params = new URLSearchParams(query);
  params.set('from', 'gear');
  params.set('slot', String(slot));
  params.set('rev', String(revision));
  if (['ap', 'aap', 'dp', 'rate'].includes(target)) params.set('target', target);
  else {
    params.set('spot', target);
    params.set('hand', hand);
  }
  return params.toString();
}
