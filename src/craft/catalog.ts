export const grades = {
  Apprentice: 130_000, Skilled: 200_000, Professional: 300_000,
  Artisan: 400_000, Master: 550_000, Guru: 800_000,
};
export type Grade = keyof typeof grades;
export type Profession = 'Cooking' | 'Alchemy';
export type Skill = Profession | 'Processing';
export type Item = { name: string; id?: number; vendor?: number };
export type Ingredient = Item & { units: number };
export type Recipe = Item & {
  skill: Skill;
  method: string;
  referenceYield: number;
  ingredients: Ingredient[];
  box?: { grade: Grade; units: number };
};

// Regular-quality ingredients. Use an explicit item for each interchangeable group.
const vendor: Record<string, number> = {
  'Mineral Water': 30, 'Cooking Wine': 40, 'Deep Frying Oil': 40, Sugar: 20,
  'Leavening Agent': 20, Salt: 20,
};

const market = {
  "HP Potion (Small)": 517, "MP Potion (Small)": 520, "Elixir of Frenzy": 672,
  "Elixir of Energy": 682, "Elixir of Wings": 684, "Elixir of Death": 686,
  "Elixir of Wind": 688, "Elixir of Assassination": 696, "Elixir of Detection": 698,
  "Elixir of Concentration": 700, "Elixir of Fury": 704, "Elixir of Life": 708,
  "Elixir of Mentality": 710, "EXP Elixir": 714, "Elixir of Shock": 762,
  "Iron Ore": 4001, "Copper Ore": 4003, "Coal": 4007,
  "Melted Iron Shard": 4051, "Iron Ingot": 4052, "Melted Copper Shard": 4057,
  "Copper Ingot": 4058, "Steel": 4077, "Ash Timber": 4601,
  "Ash Plank": 4651, "Ash Plywood": 4652, "Powder of Darkness": 4801,
  "Powder of Flame": 4802, "Powder of Time": 4805, "Ash Sap": 5001,
  "Pine Sap": 5003, "Old Tree Bark": 5008, "Cedar Sap": 5010,
  "Red Tree Lump": 5011, "Clear Liquid Reagent": 5301, "Pure Powder Reagent": 5302,
  "Sunrise Herb": 5401, "Silver Azalea": 5402, "Dry Mane Grass": 5404,
  "Fortune Teller Mushroom": 5407, "Dwarf Mushroom": 5409, "Cloud Mushroom": 5410,
  "Tiger Mushroom": 5412, "Ghost Mushroom": 5414, "Ancient Mushroom": 5418,
  "Amanita Mushroom": 5419, "Truffle Mushroom": 5420, "Wild Grass": 5439,
  "Flax": 5802, "Flax Thread": 5852, "Flax Fabric": 5856,
  "Trace of Nature": 5960, "Fox Blood": 6203, "Bear Blood": 6213,
  "Clown's Blood": 6353, "Wise Man's Blood": 6355, "Oil of Regeneration": 6601,
  "Oil of Storms": 6602, "Oil of Tranquility": 6605, "Bottle of River Water": 6653,
  "Purified Water": 6656, "Wheat": 7001, "Wheat Flour": 7101,
  "Wheat Dough": 7201, "Garlic": 7302, "Onion": 7303,
  "Apple": 7313, "Cabbage": 7318, "Cooking Honey": 7702,
  "Pork": 7905, "Chicken Meat": 7921, "Red Sauce": 9004,
  "Essence of Liquor": 9057, "Cream": 9061, "Cheese": 9062,
  "Butter": 9063, "Egg": 9064, "Milk": 9065,
  "Vinegar": 9066, "Fruit Wine": 9201, "Pickled Vegetables": 9202,
  "Cheese Gratin": 9203, "Beer": 9213, "Fig Pie": 9216,
  "Teff Sandwich": 9218, "Date Palm Wine": 9219, "Couscous": 9220,
  "Stir-Fried Vegetables": 9241, "Oatmeal": 9261, "Makgeolli": 9262,
  "Milk Tea": 9263, "Meat Pie": 9265, "Honeycomb Cookie": 9266,
  "Ham Sandwich": 9267, "Tea With Fine Scent": 9270, "Steak": 9401,
  "Boiled Bird Eggs": 9402, "Meat Croquette": 9404, "Smoked Fish Steak": 9417,
  "Dark Pudding": 9422, "Lean Meat Salad": 9425, "Grilled Sausage": 9427,
  "King of Jungle Hamburg": 9463, "Grilled Bird Meat": 9492, "Balenos Meal": 9601,
  "Serendia Meal": 9603, "Mediah Meal": 9607, "Valencia Meal": 9609,
};

type Material = keyof typeof market | 'Mineral Water' | 'Cooking Wine' | 'Deep Frying Oil' | 'Sugar' | 'Leavening Agent' | 'Salt';
function recipe(
  method: Profession | 'Heating' | 'Chopping' | 'Grinding' | 'Shaking' | 'Drying' | 'Filtering',
  name: keyof typeof market, referenceYield: number, materials: Partial<Record<Material, number>>, grade?: Grade, units?: number,
): Recipe {
  return {
    id: market[name], name, method, referenceYield,
    skill: method === 'Cooking' || method === 'Alchemy' ? method : 'Processing',
    ingredients: Object.entries(materials).map(([name, units]) => ({
      name, units, id: market[name as keyof typeof market], vendor: vendor[name],
    })),
    box: grade && units ? { grade, units } : undefined,
  };
}

export const recipes = [
  recipe('Cooking', 'Beer', 2.5, { Wheat: 5, 'Mineral Water': 6, 'Leavening Agent': 2, Sugar: 1 }, 'Apprentice', 60),
  recipe('Cooking', 'Vinegar', 1, { Wheat: 1, Apple: 1, 'Leavening Agent': 1, Sugar: 1 }),
  recipe('Cooking', 'Essence of Liquor', 1, { 'Wheat Flour': 1, Apple: 1, 'Leavening Agent': 1 }),
  recipe('Cooking', 'Boiled Bird Eggs', 2.5, { Egg: 3, 'Mineral Water': 6, Salt: 1, 'Cooking Wine': 1 }, 'Apprentice', 30),
  recipe('Cooking', 'Grilled Bird Meat', 2.5, { 'Chicken Meat': 2, 'Deep Frying Oil': 6, 'Cooking Wine': 2, Salt: 1 }, 'Skilled', 90),
  recipe('Cooking', 'Pickled Vegetables', 2.5, { Cabbage: 8, Vinegar: 4, 'Leavening Agent': 2, Sugar: 2 }, 'Professional', 18),
  recipe('Cooking', 'Oatmeal', 2.5, { 'Wheat Flour': 9, Milk: 3, 'Cooking Honey': 2, Onion: 3 }, 'Artisan', 15),
  recipe('Cooking', 'Steak', 2.5, { Pork: 8, Garlic: 2, 'Red Sauce': 2, Salt: 2 }, 'Artisan', 15),
  recipe('Cooking', 'Milk Tea', 2.5, { 'Tea With Fine Scent': 2, Milk: 3, 'Cooking Honey': 3, 'Wheat Flour': 2 }, 'Master', 18),
  recipe('Cooking', 'Honeycomb Cookie', 2.5, { 'Cooking Honey': 6, 'Wheat Dough': 4, Milk: 4, Egg: 2 }, 'Master', 18),
  recipe('Cooking', 'Balenos Meal', 2.5, { 'Cheese Gratin': 1, 'Meat Croquette': 1, 'Smoked Fish Steak': 1, 'Stir-Fried Vegetables': 2, Beer: 2 }, 'Guru', 24),
  recipe('Cooking', 'Serendia Meal', 2.5, { 'Ham Sandwich': 1, 'Honeycomb Cookie': 1, 'Fruit Wine': 2, 'Boiled Bird Eggs': 2, 'Meat Pie': 1 }, 'Guru', 21),
  recipe('Cooking', 'Mediah Meal', 2.5, { 'Dark Pudding': 1, 'Lean Meat Salad': 1, Oatmeal: 1, Makgeolli: 2, 'Grilled Sausage': 2 }, 'Guru', 15),
  recipe('Cooking', 'Valencia Meal', 2.5, { Couscous: 1, 'Teff Sandwich': 1, 'Date Palm Wine': 2, 'Fig Pie': 2, 'King of Jungle Hamburg': 1 }, 'Guru', 18),

  recipe('Alchemy', 'Clear Liquid Reagent', 1, { Salt: 1, 'Sunrise Herb': 1, 'Purified Water': 1, 'Wild Grass': 1 }),
  recipe('Alchemy', 'Pure Powder Reagent', 1, { Sugar: 1, 'Silver Azalea': 1, 'Purified Water': 1, 'Wild Grass': 1 }),
  recipe('Alchemy', 'Elixir of Life', 2.5, { 'Pure Powder Reagent': 1, 'HP Potion (Small)': 3, 'Silver Azalea': 3, 'Fox Blood': 5 }, 'Apprentice', 9),
  recipe('Alchemy', 'Elixir of Energy', 2.5, { 'Pure Powder Reagent': 1, 'MP Potion (Small)': 2, 'Fox Blood': 4, 'Purified Water': 3 }, 'Apprentice', 9),
  recipe('Alchemy', 'Elixir of Mentality', 2.5, { 'Clear Liquid Reagent': 1, 'MP Potion (Small)': 3, 'Ash Sap': 4, 'Purified Water': 3 }, 'Apprentice', 12),
  recipe('Alchemy', 'Elixir of Shock', 2.5, { "Clown's Blood": 1, 'Tiger Mushroom': 5, 'Powder of Time': 3, 'Cedar Sap': 7 }, 'Skilled', 15),
  recipe('Alchemy', 'EXP Elixir', 2.5, { "Clown's Blood": 1, 'Dry Mane Grass': 7, 'Powder of Flame': 2, 'Pine Sap': 5 }, 'Skilled', 18),
  recipe('Alchemy', 'Elixir of Fury', 2.5, { 'Ash Sap': 1, 'Dwarf Mushroom': 4, 'Bear Blood': 4, 'Purified Water': 3 }, 'Professional', 12),
  recipe('Alchemy', 'Elixir of Wind', 2.5, { "Wise Man's Blood": 1, 'Fortune Teller Mushroom': 5, 'Powder of Darkness': 2, 'Pine Sap': 5 }, 'Professional', 12),
  recipe('Alchemy', 'Elixir of Concentration', 2.5, { 'Clear Liquid Reagent': 1, 'Cloud Mushroom': 3, 'Bear Blood': 3, 'Wild Grass': 2 }, 'Artisan', 24),
  recipe('Alchemy', 'Elixir of Wings', 2.5, { 'Ash Sap': 1, 'Silver Azalea': 2, 'Purified Water': 5, 'Bear Blood': 4 }, 'Master', 24),
  recipe('Alchemy', 'Elixir of Assassination', 2.5, { 'Oil of Regeneration': 1, 'Pure Powder Reagent': 5, 'Amanita Mushroom': 4, 'Trace of Nature': 2, 'Red Tree Lump': 2 }, 'Master', 12),
  recipe('Alchemy', 'Elixir of Death', 2.5, { 'Oil of Tranquility': 1, 'Clear Liquid Reagent': 6, 'Ancient Mushroom': 2, 'Trace of Nature': 2, 'Ash Sap': 7 }, 'Guru', 6),
  recipe('Alchemy', 'Elixir of Frenzy', 2.5, { 'Oil of Regeneration': 1, 'Clear Liquid Reagent': 5, 'Ghost Mushroom': 2, 'Trace of Nature': 3, 'Cedar Sap': 5 }, 'Guru', 6),
  recipe('Alchemy', 'Elixir of Detection', 2.5, { 'Oil of Storms': 1, 'Pure Powder Reagent': 6, 'Truffle Mushroom': 3, 'Trace of Nature': 3, 'Old Tree Bark': 2 }, 'Guru', 6),

  recipe('Heating', 'Melted Iron Shard', 2.5, { 'Iron Ore': 5 }),
  recipe('Heating', 'Iron Ingot', 2.5, { 'Melted Iron Shard': 10 }),
  recipe('Heating', 'Melted Copper Shard', 2.5, { 'Copper Ore': 5 }),
  recipe('Heating', 'Copper Ingot', 2.5, { 'Melted Copper Shard': 10 }),
  recipe('Heating', 'Steel', 2.5, { 'Melted Iron Shard': 5, Coal: 5 }),
  recipe('Chopping', 'Ash Plank', 2.5, { 'Ash Timber': 5 }),
  recipe('Chopping', 'Ash Plywood', 2.5, { 'Ash Plank': 10 }),
  recipe('Heating', 'Flax Thread', 2.5, { Flax: 5 }),
  recipe('Grinding', 'Flax Fabric', 2.5, { 'Flax Thread': 10 }),
  recipe('Grinding', 'Wheat Flour', 2.5, { Wheat: 1 }),
  recipe('Shaking', 'Cream', 2.5, { Milk: 1, Sugar: 1 }),
  recipe('Shaking', 'Butter', 2.5, { Cream: 1, Salt: 1 }),
  recipe('Drying', 'Cheese', 2.5, { Milk: 1 }),
  recipe('Filtering', 'Purified Water', 2.5, { 'Bottle of River Water': 1 }),
];
