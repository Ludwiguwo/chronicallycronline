import { REGIONS } from '../../shared/types';
import { recipes } from './catalog';
import type { Delivery, Notebook, Stock } from './model';

export const maxPrice = 100_000_000;
export const maxCount = 100_000_000;
const count = (n: unknown, max: number, min = 0): n is number =>
  Number.isSafeInteger(n) && Number(n) >= min && Number(n) <= max;
const stock = (s: Stock) => !!s && count(s.owned, maxCount)
  && (s.price === null || count(s.price, maxPrice));
const label = (v: unknown) => typeof v === 'string' && v.length <= 60;
const record = (v: unknown) => v && typeof v === 'object' && !Array.isArray(v);
const allowance = (a: Delivery) => !!a && count(a.mastery, 3000) && count(a.delivered, 500)
  && count(a.reset, 8.64e15);
const items = new Set(recipes.flatMap(recipe => [recipe, ...recipe.ingredients]).map(item => item.name));
items.add('custom');
const plans = new Set(recipes.map(recipe => String(recipe.id)));
plans.add('custom');

export function validBook(value: unknown): value is Notebook {
  const b = value as Notebook;
  return !!record(b) && count(b.cp, 1000)
    && allowance(b.allowance?.Cooking) && allowance(b.allowance?.Alchemy)
    && !!record(b.items) && Object.entries(b.items).every(([name, row]) => items.has(name) && stock(row))
    && !!record(b.plans) && Object.entries(b.plans).every(([id, plan]) =>
      plans.has(id) && !!plan && count(plan.batches, 100000) && count(plan.costs, 1_000_000_000_000)
      && typeof plan.yield === 'number' && plan.yield >= 0 && plan.yield <= 100
      && plan.yield === Math.round(plan.yield * 100) / 100)
    && label(b.custom?.name) && Array.isArray(b.custom.rows)
    && b.custom.rows.length >= 1 && b.custom.rows.length <= 12
    && b.custom.rows.every(row => stock(row) && label(row.name) && count(row.units, 50));
}

export const validators: Record<string, (value: unknown) => boolean> = Object.fromEntries(
  REGIONS.map(({ code }) => ['craft.' + code, validBook]),
);
