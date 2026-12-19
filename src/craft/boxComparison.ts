import { recipes, type Profession, type Recipe } from './catalog';
import { planFor, delivery, estimate, materials, type Notebook } from './model';

type BoxRecipe = Recipe & { skill: Profession; id: number; box: NonNullable<Recipe['box']> };
export const boxRecipes = recipes.filter((recipe): recipe is BoxRecipe =>
  !!recipe.box && !!recipe.id && recipe.skill !== 'Processing');

// Rank on the same single-box basis even when the player owns no finished goods.
// The packing estimate below the ranking is limited to real or planned supply.
export function boxComparison(recipe: BoxRecipe, book: Notebook, quotes: Map<number, number>,
  reset: number, collection: number, stock?: number) {
  const { box, skill } = recipe;
  const [product, ...ingredients] = materials(recipe, book, quotes);
  const plan = planFor(book, recipe);
  const batch = estimate(plan, recipe.ingredients.map(({ units }, i) => ({ ...ingredients[i], units })),
    product.price, collection);
  const pack = (available: number) => delivery(box, book.cp, book.allowance[skill], reset, available, product.price);
  const owned = pack(product.owned);
  const planned = pack(batch.output);
  const margin = (unit: number | null) => unit === null ? null : owned.payout - unit * box.units;
  const buy = margin(product.price);
  const craft = margin(batch.unit);
  // Show the projected margin, but never rank a full-box purchase above an
  // available alternative when the market has too few units to fill it.
  const short = stock !== undefined && stock < box.units;
  const best = short || buy === null ? craft : craft === null ? buy : Math.max(buy, craft);
  return { recipe, product, plan, batch, owned, planned, stock, short, buy, craft, best };
}

export type BoxComparison = ReturnType<typeof boxComparison>;
