/** [base item ID, units per box, optional high-quality item ID].
 * Imperial packing accepts a third as many high-quality items.
 * See docs/market.md for patch dates and sources. */
type Pair = [number, number, number?]
export const grades = ['Apprentice', 'Skilled', 'Professional', 'Artisan', 'Master', 'Guru'] as const
export type Trade = 'cooking' | 'alchemy'

/** Pearl Abyss, May 15 2025, "Ingredient Changes for All Imperial Alchemy Boxes". */
const medicine: Pair[][] = [
  [
    [668, 18, 669],
    [708, 9, 709],
    [694, 9, 695],
    [682, 9, 683],
    [710, 12, 711],
    [702, 9, 703],
  ],
  [
    [714, 18, 715],
    [762, 15, 763],
    [678, 15, 679],
    [724, 21, 725],
    [670, 15, 671],
    [706, 9, 707],
  ],
  [
    [704, 12, 705],
    [726, 12, 727],
    [716, 12, 717],
    [688, 12, 689],
    [753, 12, 754],
    [749, 12, 750],
    [773, 12, 774],
  ],
  [
    [690, 12, 691],
    [700, 24, 701],
    [777, 9, 778],
    [692, 12, 693],
    [664, 12, 665],
    [722, 21, 723],
    [676, 15, 677],
    [1156, 15, 1159],
  ],
  [
    [684, 24, 685],
    [696, 12, 697],
    [674, 9, 675],
    [782, 9, 783],
    [761, 9],
    [680, 6, 681],
    [718, 6, 719],
    [1152, 6, 1154],
    [1155, 6, 1158],
    [1180, 6, 1181],
    [1184, 6, 1185],
    [1188, 6, 1189],
  ],
  [
    [686, 6, 687],
    [712, 6, 713],
    [740, 6, 741],
    [672, 6, 673],
    [720, 6, 721],
    [698, 6, 699],
    [1157, 6, 1160],
  ],
]

/** Zero means no measured publisher count was verified. Community
 * quantities live in a separate table and can be excluded or overridden. */
const food: Pair[][] = [
  [
    [9214, 0, 9299],
    [9210, 0],
    [9211, 0],
    [9262, 0, 9279],
    [9216, 0, 9301],
    [9417, 0, 9445],
    [9257, 0, 9278],
    [9213, 60, 9283],
    [9407, 0, 9429],
    [9255, 0, 9275],
    [9494, 0, 9495],
    [9402, 0, 9436],
    [9419, 0, 9446],
    [9205, 0, 9294],
    [9409, 0, 9439],
    [9256, 0, 9271],
    [820831, 30, 820832],
    [820839, 30, 820840],
    [9355, 0, 9356],
    [9378, 0, 9379],
  ],
  [
    [9492, 0, 9493],
    [9412, 0, 9454],
    [9219, 0, 9304],
    [9206, 0, 9295],
    [9208, 0, 9297],
    [9201, 0, 9280],
    [9217, 0, 9302],
    [9421, 0, 9433],
    [9418, 0, 9428],
    [9270, 0, 9292],
    [9411, 0, 9440],
    [9258, 0, 9285],
    [9405, 0, 9450],
    [9413, 0, 9441],
    [9269, 0, 9291],
    [9241, 0, 9284],
    [820833, 36, 820834],
    [820845, 39, 820846],
    [820849, 39, 820850],
    [9327, 0, 9328],
    [9351, 0, 9352],
    [9366, 0],
    [9367, 0, 9368],
  ],
  [
    [9264, 0, 9287],
    [9423, 0, 9449],
    [9473, 0, 9474],
    [9403, 0, 9437],
    [9265, 0, 9288],
    [9204, 0, 9293],
    [9420, 0, 9447],
    [9410, 0, 9453],
    [9488, 0, 9489],
    [9220, 0, 9305],
    [9414, 0, 9442],
    [9471, 0, 9472],
    [9215, 0, 9300],
    [9202, 18, 9281],
    [9260, 0, 9286],
    [9259, 0, 9274],
    [820815, 15, 820816],
    [820825, 15, 820826],
    [820843, 18, 820844],
    [9361, 0, 9362],
    [9349, 0, 9350],
  ],
  [
    [9307, 0, 9310],
    [9309, 0, 9312],
    [9308, 0, 9311],
    [9483, 0, 9484],
    [9218, 0, 9303],
    [9475, 0, 9476],
    [9316, 0, 9317],
    [9424, 0, 9434],
    [9461, 0, 9462],
    [9408, 0, 9452],
    [9427, 0, 9431],
    [9268, 0, 9273],
    [9416, 0, 9444],
    [9406, 0, 9451],
    [9401, 0, 9430],
    [9261, 0, 9276],
    [820811, 21, 820812],
    [820821, 15, 820822],
    [820823, 36, 820824],
    [9339, 0, 9340],
    [9345, 0, 9346],
    [9376, 0],
    [9341, 0, 9342],
    [9371, 0],
  ],
  [
    [9209, 0, 9298],
    [9207, 0, 9296],
    [9263, 0, 9277],
    [9490, 0, 9491],
    [9203, 0, 9282],
    [9426, 0, 9432],
    [9459, 0, 9460],
    [9266, 0, 9289],
    [9425, 0, 9435],
    [9404, 0, 9438],
    [9318, 0, 9319],
    [9422, 0, 9448],
    [9486, 0, 9487],
    [9496, 0],
    [9463, 15, 9464],
    [9415, 15, 9443],
    [9267, 15, 9290],
    [820819, 18, 820820],
    [820829, 15, 820830],
    [820801, 21, 820802],
    [820805, 24, 820806],
    [9337, 0, 9338],
    [9329, 0, 9330],
    [9325, 0, 9326],
    [9333, 0, 9334],
    [9343, 0, 9344],
    [9369, 0, 9370],
  ],
  [
    [9635, 0, 9636],
    [9634, 0],
    [9477, 0, 9478],
    [9603, 0, 9604],
    [9609, 0, 9610],
    [9637, 0],
    [9631, 0],
    [9605, 0, 9606],
    [9607, 0, 9608],
    [9469, 0, 9470],
    [9479, 0, 9480],
    [9632, 27],
    [9601, 24, 9602],
    [9638, 0, 9639],
    [9640, 0, 9641],
    [9359, 0],
    [9360, 0],
    [820856, 0],
    [820857, 0],
    [820858, 0],
  ],
]

// Additional cooking counts from GrumpyG, April 2024. The rows use local
// market IDs. Keep this table distinct from publisher counts so players can
// choose the evidence they trust. See docs/market.md for item-name mappings.
export const cookingReference = 'https://grumpygreen.cricket/bdo-imperial-cooking/'
const reported: Readonly<Record<number, number>> = {
  9214: 390, // Teff Bread
  9210: 360, // High-quality Carrot Juice
  9211: 180, // Special Carrot Juice
  9262: 180, // Makgeolli
  9216: 60, // Fig Pie
  9417: 180, // Smoked Fish Steak
  9257: 60, // Fruit Juice
  9407: 90, // Fried Fish
  9255: 45, // Grain Soup
  9402: 30, // Boiled Bird Eggs
  9419: 30, // Seafood Mushroom Salad
  9205: 21, // Aloe Cookie
  9409: 30, // Steamed Fish
  9256: 15, // Fried Vegetables
  9492: 90, // Grilled Bird Meat
  9412: 120, // Pickled Fish
  9219: 60, // Date Palm Wine
  9206: 60, // Honey Wine
  9208: 75, // Fish Fillet Chips
  9201: 45, // Fruit Wine
  9217: 36, // Pistachio Fried Rice
  9421: 36, // Seafood Grilled with Butter
  9418: 33, // Fish Soup
  9270: 21, // Tea With Fine Scent
  9411: 30, // Steamed Seafood
  9258: 21, // Fruit and Vegetable Salad
  9405: 18, // Steamed Bird
  9413: 18, // Seafood Pasta
  9269: 18, // Omelet
  9241: 18, // Stir-Fried Vegetables
  9264: 24, // Fruit Pie
  9423: 24, // Fish Fillet Salad
  9473: 24, // Steamed Prawn
  9403: 24, // Fried Bird
  9265: 21, // Meat Pie
  9204: 18, // Aloe Yogurt
  9420: 21, // Stir-Fried Seafood
  9410: 18, // Desert Dumpling
  9488: 18, // Roast Marmot
  9220: 18, // Couscous
  9414: 18, // Meat Stew
  9471: 18, // Prawn Salad
  9215: 15, // Freekeh Snake Stew
  9260: 15, // Soft Bread
  9259: 15, // Fruit Pudding
  9307: 54, // Coconut Cocktail
  9309: 36, // Coconut Fried Fish
  9308: 21, // Coconut Pasta
  9483: 21, // Rainbow Button Mushroom Cheese Melt
  9218: 18, // Teff Sandwich
  9475: 18, // Pan-Fried Oyster
  9316: 18, // Rainbow Button Mushroom Sandwich
  9424: 18, // Meat Soup
  9461: 15, // Grilled Scorpion
  9408: 15, // Borscht
  9427: 15, // Grilled Sausage
  9268: 15, // Cheese Pie
  9416: 15, // Meat Pasta
  9406: 15, // Lizard Kebab
  9401: 15, // Steak
  9261: 15, // Oatmeal
  9209: 27, // Assorted Side Dishes
  9207: 18, // Sute Tea
  9263: 18, // Milk Tea
  9490: 18, // Skewered Llama Cheese Melt
  9203: 18, // Cheese Gratin
  9426: 18, // Stir-Fried Meat
  9459: 18, // Hunter's Salad
  9266: 18, // Honeycomb Cookie
  9425: 18, // Lean Meat Salad
  9404: 18, // Meat Croquette
  9318: 18, // Stir-Fried Bracken
  9422: 15, // Dark Pudding
  9486: 15, // Ghormeh Sabzi
  9496: 15, // Savory Steak
  9635: 33, // Kamasylvia Meal
  9634: 21, // Margoria Seafood Meal
  9477: 21, // Butter-roasted Lobster
  9603: 21, // Serendia Meal
  9609: 18, // Valencia Meal
  9637: 18, // Special Drieghanese Meal
  9631: 18, // Knight Combat Rations
  9605: 18, // Calpheon Meal
  9607: 15, // Mediah Meal
  9469: 12, // Khalk's Fermented Wine
  9479: 12, // Hard-Boiled Shellfish
  9638: 15, // O'dyllita Meal
  9640: 21, // Eilton Meal
  9359: 27, // Balacs Lunchbox
  9360: 39, // Special Eilton Specialty Meal
  9355: 48, // Citron Juice
  9378: 54, // Citron Candy
  9327: 24, // Delotia Juice
  9351: 30, // Citron Cider
  9366: 21, // Well-brewed Mesima Tea
  9367: 15, // Mesima Rice Wine
  9361: 12, // Pickled Citron and Onions
  9349: 12, // Chanterelle Risotto
  9339: 27, // Chanterelle Stew
  9345: 24, // Chanterelle Porridge
  9376: 21, // Fruit Sherbet
  9341: 15, // Chanterelle and Potato Stew
  9371: 15, // Mesima Chicken Soup
  9337: 21, // Frank Sandwich
  9329: 21, // Delotia Milk Tea
  9325: 18, // Delotia Pudding
  9333: 18, // Stir-Fried Bracken and Meat
  9343: 18, // Stir-Fried Chanterelle and Meat
  9369: 18, // Eilton Sandwich
  820856: 12, // Moodle Gukbap
  820857: 12, // Dalbeol Gukbap
  820858: 12, // Byeot County Gukbap
}
const estimated = new Map<number, number>()
for (const [id, units, other] of food.flat()) {
  if (units || !reported[id]) continue
  estimated.set(id, reported[id])
  if (other) estimated.set(other, reported[id] / 3)
}
export function communityQuantity(id: number) {
  return estimated.get(id) ?? 0
}
export function cookingQuantity(recipe: Recipe, custom: number | undefined, community: boolean) {
  return custom || recipe.units || (community ? communityQuantity(recipe.id) : 0)
}

export type Recipe = { id: number; grade: number; units: number; quality: boolean }
export type RecipeOverride = { units?: number; price?: number }
export type RecipeOverrides = Record<number, RecipeOverride>
function flatten(tiers: Pair[][]): Recipe[] {
  return tiers.flatMap((recipes, grade) =>
    recipes.flatMap(([id, units, other]) => [
      { id, grade, units, quality: false },
      ...(other ? [{ id: other, grade, units: units / 3, quality: true }] : []),
    ]),
  )
}
export const recipes = { cooking: flatten(food), alchemy: flatten(medicine) }
export const boxValues = [130000, 200000, 300000, 400000, 550000, 800000]
const pairs = new Map<number, number>()
for (const [id, , special] of [...food, ...medicine].flat()) {
  if (special) {
    pairs.set(id, special)
    pairs.set(special, id)
  }
}
export const pairedId = (recipe: Recipe) => pairs.get(recipe.id)
export function substitution(recipe: Recipe, units: number) {
  const id = pairedId(recipe)
  const count = recipe.quality ? units * 3 : units / 3
  return id && Number.isInteger(count) && count > 0 && count <= 10000 ? { id, units: count } : null
}
export function packaging(quantity: number, mode: string, cordPrice: number, powderPrice: number) {
  const cords = mode === 'single' ? 0 : Math.floor(quantity / 10)
  const powder = mode === '100' ? Math.floor(quantity / 100) : 0
  return { cords, powder, cost: cords * cordPrice + powder * powderPrice }
}
