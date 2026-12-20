import { equipmentFor } from './catalog';
import { equip, exchangeFor, heart, ingredients, modifications, resolve, sameItem } from './equipment';
import { empty, maxCost, pieceSheetStats, totals, type Build, type Limits, type Piece, type Plans } from './model';
import { priceFor, type Prices } from './prices';
import { armor, crafts, journals, materials, stones } from './rewards';
import type { RegionCode } from '../../shared/types';

export type Goal = { hand: 'ap' | 'aap'; attack: number; defense: number };
export type Change = {
  slot: number;
  piece: Piece;
  attack: number;
  defense: number;
  source: string;
  cost: number | null;
  id?: number;
  sid?: number;
  reward?: string;
  estimate?: boolean;
  marketEquipment?: true;
  purchase?: { key: string; quantity: number; stock: number };
};
type Route = { cost: number; changes: Change[]; attack: number; defense: number; rewards: string[] };

const families = /^(Apeiron |Deboreka |Blackstar |Kzarka |Offin Tett|Dandelion |Kutum |Nouver |Griffon|Giath|Bheg|Urugon|Red Nose|Dim Tree|Labreska|Fallen God|Dahn|Ator|Vell|Khan's Heart|Tungrad |Ogre Ring|Basilisk|Ring of Crescent|Narc Ear|Vaha's Dawn|Black Distortion|Laytenn|Eye of the Ruins)/;
const unlisted = /^(Ekleta |Sovereign |Kharazad |Edana -|Primordial Artina )/;
const slumbering = /^(Labreska's Helmet|Fallen God's Armor|Ator's Shoes|Dahn's Gloves)$/;

function gains(slot: number, before: Piece, piece: Piece, goal: Goal) {
  const from = pieceSheetStats(slot, before);
  const to = pieceSheetStats(slot, piece);
  const ap = to.ap - from.ap;
  const aap = to.aap - from.aap;
  const defense = to.dp - from.dp;
  if (ap < 0 || aap < 0 || defense < 0) return;
  return { attack: goal.hand === 'ap' ? ap : aap, defense };
}

export function candidates({ draft, options }: Plans, goal: Goal, limits: Limits) {
  const stats = totals(draft);
  const className = draft.className ?? 'Warrior';
  const actions: Change[] = [];
  const available = limits.available.filter(id => !draft.claimed?.includes(id));
  function useful(attack: number, defense: number) {
    return (stats[goal.hand] < goal.attack && attack > 0) || (stats.dp < goal.defense && defense > 0);
  }
  for (const [slot, before] of draft.pieces.entries()) {
    if (slot > 13 || limits.locks.includes(slot) || before.market === 'reprice' || before.solare) continue;
    const manual = (options ?? []).filter(o => o.slot === slot && o.className === className &&
      (!o.estimate || (before.equipment && !before.equipment.caphras && o.piece.equipment?.id === before.equipment.id &&
        o.piece.equipment.level === before.equipment.level + 1)));
    function add(piece: Piece, source = '', reward?: string, estimate = false) {
      const gain = gains(slot, before, piece, goal);
      if (!gain || !useful(gain.attack, gain.defense) || sameItem(before.equipment, piece.equipment)) return;
      if (!source && !reward && manual.some(o => (!o.estimate || !resolve(piece.equipment)?.tier.market) &&
          sameItem(o.piece.equipment, piece.equipment))) return;
      const material = ingredients(before, piece);
      const market = resolve(piece.equipment)?.tier.market;
      actions.push({ slot, piece, ...gain, source, reward, estimate, cost: source ? piece.cost : null,
        id: material?.id ?? market?.id, sid: material ? 0 : market?.sid });
    }
    for (const option of manual) {
      if (!option.estimate) {
        add(option.piece, option.piece.cost ? 'Your total' : 'Owned spare');
        continue;
      }
      const cost = before.cost + option.piece.cost;
      if (cost <= maxCost) {
        add({ ...option.piece, cost }, 'Enhancement average' + (before.cost ? ' + prior cost' : ''), undefined, true);
      }
    }
    if (!before.name && !limits.includeEmpty) continue;
    const trade = exchangeFor(before, slot, className);
    if (trade) add(trade, 'Clorince exchange / keeps reform');
    const entry = resolve(before.equipment);
    if (entry) {
      const { item, tier, step } = entry;
      if (tier.level === 2 && slumbering.test(item.name)) {
        const reward = stones.find(s => available.includes(s.id));
        if (reward) add({ ...equip(item, item.tiers[3]), market: undefined, cost: before.cost },
          'Distorted Black Stone', 'origin');
      }
      for (const cap of tier.caphras ?? []) {
        if (cap.level > (step?.level ?? 0)) add(equip(item, tier, cap.level));
      }
      for (const variant of modifications(item, tier, slot, className)) {
        const next = equip(variant, variant.tiers[tier.level]);
        const reform = ingredients(before, next);
        if (!reform) continue;
        add(next);
        if (reform.id === heart.id && item.name.startsWith('Sovereign ')) {
          const owned = { ...next, cost: before.cost, market: undefined };
          if (available.includes('heart')) add(owned, 'Olvia heart', 'heart');
          if (available.includes('challenge')) add(owned, 'Challenge heart', 'challenge');
        }
      }
    }
    for (const item of equipmentFor(slot, className)) {
      if (!families.test(item.name) && !unlisted.test(item.name) && entry?.item !== item) continue;
      const quest = armor.find(q => q.item === item.id && available.includes(q.id));
      if (quest) add({ ...equip(item, item.tiers[0]), market: undefined }, quest.name + ' / Journal', quest.id);
      if (item.name.startsWith('Kharazad ')) {
        for (const craft of crafts.filter(q => item.slots.includes(q.slot) && available.includes(q.id))) {
          add(equip(item, item.tiers[5]), '', craft.id);
        }
      }
      for (const tier of item.tiers) {
        if (tier.market || (entry?.item === item && tier.level > entry.tier.level) || unlisted.test(item.name)) {
          add(equip(item, tier));
        }
        if (available.includes('pen') && item.name.startsWith('Blackstar ') && slot < 3 && tier.level === 20) {
          add({ ...equip(item, tier), market: undefined }, 'PEN weapon choice', 'pen');
        }
      }
    }
  }
  for (const [i, reward] of journals.entries()) {
    if (!available.includes(reward.id)) continue;
    const claimed = totals({ ...draft, claimed: [...draft.claimed ?? [], reward.id] });
    const attack = claimed[goal.hand] - stats[goal.hand];
    const defense = claimed.dp - stats.dp;
    if (useful(attack, defense)) {
      // Negative slots keep independent family rewards separate from gear.
      actions.push({ slot: -1 - i, piece: { ...empty, cost: 0, name: reward.name },
        attack, defense, cost: 0, reward: reward.id, source: 'Family reward' });
    }
  }
  return actions;
}

export function priceIds(actions: Change[]) {
  return actions.flatMap(a => a.reward?.startsWith('alustin') ? materials.map(m => m.id) :
    !a.source && a.id ? [a.id] : []);
}

export function craftCost(prices: Prices) {
  let cost = 0, stock = Infinity;
  for (const part of materials) {
    const row = prices.get(part.id + ':0');
    if (!row || row.id !== part.id || row.name !== part.name || row.sid !== 0 ||
        row.minEnhance !== 0 || row.maxEnhance !== 0 || row.basePrice <= 0) return;
    cost += part.count * row.basePrice;
    stock = Math.min(stock, Math.floor(row.currentStock / part.count));
  }
  if (Number.isSafeInteger(cost) && cost <= maxCost) return { cost, stock };
}

export function priceChanges(actions: Change[], draft: Build, prices: Prices, region: RegionCode, stock: boolean) {
  const craft = craftCost(prices);
  return actions.map(action => {
    const quest = crafts.find(c => c.id === action.reward);
    if (quest) {
      const source = 'Alustin ' + quest.name + (!craft ? ' / missing materials' : !craft.stock ? ' / order needed' : '');
      if (!craft || stock && !craft.stock) return { ...action, source };
      return { ...action, source, piece: { ...action.piece, cost: craft.cost, market: undefined }, cost: craft.cost,
        purchase: stock ? { key: 'alustin', quantity: 1, stock: craft.stock } : undefined };
    }
    if (action.source) return action;
    const price = priceFor(action.piece, draft.pieces[action.slot], prices, region);
    if (!price) return { ...action, source: action.id ? 'Missing price' : 'Manual cost needed' };
    const source = (price.material ? price.count.toLocaleString() + ' x ' + price.name : 'Market') +
      (price.currentStock < price.count ? ' / order needed' : ' / ' + price.currentStock.toLocaleString() + ' listed');
    if (stock && price.currentStock < price.count) return { ...action, source };
    return { ...action, source, cost: price.quoted.cost, piece: price.quoted,
      ...(!price.material && !action.reward && !action.estimate ? { marketEquipment: true as const } : {}),
      purchase: stock ? { key: price.id + ':' + price.sid, quantity: price.count, stock: price.currentStock } : undefined };
  });
}

// Multiple-choice knapsack. Each step offers one replacement per slot or
// keeping it intact. Scores above a target are equivalent, so retaining the
// three cheapest partial routes per score and scarce reward state is exact
// for the three least costly outcomes. All eligible deltas are nonnegative.
export function rank(draft: Build, goal: Goal, priced: Change[], available: string[]) {
  const stats = totals(draft);
  const attack = Math.max(0, goal.attack - stats[goal.hand]);
  const defense = Math.max(0, goal.defense - stats.dp);
  if ((!attack && !defense) || stats.cost === null) return [];
  const unused = stones.filter(s => available.includes(s.id) && !draft.claimed?.includes(s.id));
  const groups = new Map<number, Change[]>();
  for (const c of priced) {
    if (c.cost === null || (c.reward && draft.claimed?.includes(c.reward))) continue;
    const group = groups.get(c.slot) ?? [];
    group.push(c);
    groups.set(c.slot, group);
  }
  const slots = [...groups.entries()];
  const future = slots.map((_, i) => {
    const rest = slots.slice(i + 1);
    const sum = (k: 'attack' | 'defense') => rest.reduce((n, [, items]) => n + Math.max(...items.map(c => c[k])), 0);
    const reusable = new Set(rest.flatMap(([, items]) => items.flatMap(c =>
      c.reward === 'origin' ? unused.map(s => s.id) : c.reward ? [c.reward] : [])));
    const remaining = new Set(rest.flatMap(([, items]) => items.flatMap(c => c.purchase?.key ?? [])));
    return { attack: sum('attack'), defense: sum('defense'), reusable, remaining };
  });

  function compare(a: Route, b: Route) { return a.cost - b.cost || a.changes.length - b.changes.length; }
  const compareEstimates = priced.some(c => c.estimate);
  const requireStock = priced.some(c => c.purchase);
  let routes: Route[] = [{ cost: stats.cost, changes: [], attack: 0, defense: 0, rewards: [] }];
  for (const [i, [slot, choices]] of slots.entries()) {
    const next = new Map<string, Route[]>();
    const currentCost = draft.pieces[slot]?.cost ?? 0;
    for (const r of routes) {
      const estimated = compareEstimates && r.changes.some(c => c.estimate);
      const used = new Map<string, number>();
      if (requireStock) for (const { purchase } of r.changes) {
        if (purchase) used.set(purchase.key, (used.get(purchase.key) ?? 0) + purchase.quantity);
      }
      for (const c of [undefined, ...choices]) {
        const a = Math.min(attack, r.attack + (c?.attack ?? 0));
        const d = Math.min(defense, r.defense + (c?.defense ?? 0));
        if (a + future[i].attack < attack || d + future[i].defense < defense) continue;
        const id = c?.reward === 'origin' ? unused.find(s => !r.rewards.includes(s.id))?.id : c?.reward;
        if (c?.reward && (!id || r.rewards.includes(id))) continue;
        const rewards = id ? [...r.rewards, id] : r.rewards;
        const cost = r.cost + (c ? c.cost! - currentCost : 0);
        const purchase = c?.purchase;
        if (purchase && (used.get(purchase.key) ?? 0) + purchase.quantity > purchase.stock) continue;
        // Only carry scarce claims while another slot can use them.
        let key = [a, d, ...rewards.filter(id => future[i].reusable.has(id)).sort()].join('/');
        if (estimated || c?.estimate) key += '/estimate';
        if (requireStock) {
          const inventory = new Map(used);
          if (purchase) inventory.set(purchase.key, (used.get(purchase.key) ?? 0) + purchase.quantity);
          for (const [k, n] of inventory) if (future[i].remaining.has(k)) key += '/' + k + '=' + n;
        }
        const list = next.get(key) ?? [];
        if (list.length === 3 && cost > list[2].cost) continue;
        list.push(c ? { cost, attack: a, defense: d, changes: [...r.changes, c], rewards } : r);
        list.sort(compare);
        if (list.length > 3) list.pop();
        next.set(key, list);
      }
    }
    routes = [...next.values()].flat();
  }
  const ranked = routes.filter(r => r.attack >= attack && r.defense >= defense).sort(compare);
  const best = ranked.slice(0, 3);
  // Keep the comparison visible even when three purchases beat the
  // imported estimate, or three estimated routes beat buying outright.
  if (compareEstimates) {
    for (const kind of [true, false]) {
      const match = ranked.find(r => r.changes.some(c => c.estimate) === kind);
      if (match && !best.includes(match)) best.push(match);
    }
  }
  return best;
}

export function preview(draft: Build, route: Route): Build {
  const pieces = draft.pieces.map((p, i) => route.changes.find(c => c.slot === i)?.piece ?? p);
  const limits = draft.limits && { ...draft.limits, available: draft.limits.available.filter(id => !route.rewards.includes(id)) };
  return { ...draft, pieces, limits, claimed: [...draft.claimed ?? [], ...route.rewards] };
}
