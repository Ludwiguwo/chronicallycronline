import { sale } from '../market/tax';
import { grades, type Grade, type Recipe, type Profession } from './catalog';

export type Stock = { owned: number; price: number | null };
export type Plan = { batches: number; yield: number; costs: number };
export type Entry = Stock & { name: string; units: number };
export type Delivery = { mastery: number; delivered: number; reset: number };
export type Notebook = {
  items: Record<string, Stock>;
  plans: Record<string, Plan>;
  custom: { name: string; rows: Entry[] };
  cp: number;
  allowance: Record<Profession, Delivery>;
};

export const empty: Stock = { owned: 0, price: null };
export const blank = (): Entry => ({ ...empty, name: '', units: 1 });
// Keep saved plans intact, including a player's deliberate yield of one or zero.
export function planFor(book: Notebook, recipe?: Recipe): Plan {
  return book.plans[String(recipe?.id ?? 'custom')] ??
    { batches: 100, yield: recipe?.referenceYield ?? 1, costs: 0 };
}
const allowance: Delivery = { mastery: 0, delivered: 0, reset: 0 };
export const initial: Notebook = {
  items: {}, plans: {}, custom: { name: '', rows: [blank()] },
  cp: 300, allowance: { Cooking: allowance, Alchemy: allowance },
};

export function materials(recipe: Recipe, book: Notebook, market: Map<number, number>) {
  return [recipe, ...recipe.ingredients].map(item => {
    const manual = book.items[item.name] ?? empty;
    const quote = item.id ? market.get(item.id) : undefined;
    return {
      ...item, owned: manual.owned, price: manual.price ?? item.vendor ?? quote ?? null,
      source: manual.price !== null ? 'Manual' : item.vendor ? 'Vendor' : quote ? 'Market' : 'Missing',
    };
  });
}

// Preserve the distinction between an unknown quote and an explicit zero.
export function unitCount(plan: Plan) {
  return Math.floor(Math.round(plan.yield * 100) * plan.batches / 100);
}

export function estimate(plan: Plan, entries: Entry[], outputPrice: number | null, bonus: number) {
  const { batches, costs } = plan;
  const output = unitCount(plan);
  const rows = entries.map(row => {
    const need = row.units * batches;
    const buy = Math.max(0, need - row.owned);
    return { ...row, need, buy };
  });
  const shopping = rows.some(r => r.buy > 0 && r.price === null) ? null :
    rows.reduce((total, r) => total + r.buy * (r.price ?? 0), 0);
  const cost = rows.some(r => r.price === null) ? null :
    rows.reduce((total, r) => total + r.need * r.price!, costs);
  const result = outputPrice === null ? null : sale(outputPrice, output, 0, 0, bonus);
  return {
    output, rows, shopping, cost, result,
    unit: cost !== null && output > 0 ? Math.ceil(cost / output) : null,
    profit: cost !== null && result ? result.received - cost : null,
    savings: cost !== null && result ? result.gross - cost : null,
  };
}

// Basis points, per 50 mastery. Applied to the underlying trade value, not the 250% payout.
const masteryBps = [
  0, 185, 296, 433, 595, 784, 999, 1239, 1505, 1798, 2116,
  2460, 2830, 3226, 3648, 4096, 4570, 5069, 5595, 6147, 6724,
  7327, 7957, 8612, 9293, 9584, 9880, 10181, 10486, 10795, 11109,
  11428, 11751, 12078, 12410, 12746, 13087, 13433, 13783, 14137, 14496,
  14677, 14859, 15040, 15221, 15402, 15584, 15765, 15946, 16127, 16309,
  16490, 16671, 16852, 17034, 17215, 17396, 17577, 17759, 17940, 18125,
];

export function delivery(box: { grade: Grade; units: number }, cp: number, entry: Delivery,
  reset: number, available: number, price: number | null) {
  const bonus = masteryBps[Math.min(60, Math.floor(entry.mastery / 50))];
  const payout = Math.floor(grades[box.grade] * (25000 + bonus) / 25000);
  const daily = Math.floor(cp / 2);
  const delivered = entry.reset === reset ? entry.delivered : 0;
  const remaining = Math.max(0, daily - delivered);
  const boxes = Math.min(remaining, Math.floor(available / box.units));
  const revenue = boxes * payout;
  const consumed = boxes * box.units;
  const costs = price === null && consumed > 0 ? null : (price ?? 0) * consumed;
  return { bonus: bonus / 100, payout, daily, delivered, remaining, boxes, revenue, consumed,
    left: available - consumed, costs, profit: costs === null ? null : revenue - costs };
}


// Sell only the leftovers when comparing a whole production run to a market-only sale.
export function compareDelivery(batch: ReturnType<typeof estimate>, packed: ReturnType<typeof delivery>,
  price: number | null, bonus: number) {
  const proceeds = packed.left === 0 ? 0 : price === null ? null : sale(price, packed.left, 0, 0, bonus)?.received ?? null;
  const total = proceeds === null ? null : proceeds + packed.revenue;
  return {
    profit: total !== null && batch.cost !== null ? total - batch.cost : null,
    advantage: total !== null && batch.result ? total - batch.result.received : null,
  };
}
