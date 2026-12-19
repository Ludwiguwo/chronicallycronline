# Production data

Checked on 19 December 2026 against English PC references. Events and console
versions can differ. The app links directly from each preset to its item page.

- [BDO Atlas](https://bdoatlas.com/) supplies the regular-grade material
  counts and methods. Examples include [Beer](https://bdoatlas.com/item/9213/beer/),
  [Pickled Vegetables](https://bdoatlas.com/item/9202/pickled-vegetables/),
  [Elixir of Life](https://bdoatlas.com/item/708/elixir-of-life/) and
  [Steel](https://bdoatlas.com/item/4077/steel/). Each of the 43 presets uses
  one specific set of ingredients. Use the saved custom worksheet for
  substitutions, special qualities or an unlisted recipe.
- [Food vendor inventory](https://bdodb.wiki/npcs/nerasabi-alom) supplies
  six fixed shop prices. Market item IDs were cross-checked against the
  [Arsha EU catalog](https://api.arsha.io/v2/eu/market?lang=en).
  The app loads the selected region's base prices in groups of up to 16 via the
  [market API](../market/SOURCES.md). Market availability, stock and actual
  execution prices vary. Manually entered unit prices override vendor and
  market quotes until reset. Zero is an explicit price. Unknown quotes leave
  dependent calculations unavailable.
- The [BDO Foundry tables](https://www.blackdesertfoundry.com/imperial-crafting-delivery-guide/)
  supply 25 regular item quantities across all six box grades, mastery bonus
  steps, and separate cooking and alchemy allowances. The [payout formula](https://bdo-foxtrading.com/en/guide/imperial.html)
  adds the mastery bonus to the 250% rate on the underlying trade value.
  Both allowances start at half the contribution points, rounded down.
  Enter already delivered boxes for each profession. Those counts expire at
  the [regional daily boundary](../calendar/SOURCES.md). The defaults of
  300 contribution points and zero mastery are editable examples.

## Reference yields

Checked on 19 December 2026. Each preset in [the catalog](catalog.ts)
specifies the expected regular units from one successful batch. The yield
field is editable. Saved plans always win, including older ones set to 1.
The picker, batch calculator and Imperial comparison use the same plan.

- [Cooking](https://bdolifespot.com/en/cooking/) and
  [Alchemy](https://bdolifespot.com/en/alchemy/) list 2.5 for all 25 of
  our Imperial outputs. Vinegar, Essence of Liquor, Pure Powder Reagent and
  Clear Liquid Reagent each list 1. These are reference averages without
  personal mastery or rare output adjustments.
- For Processing we use the [Processing for Money table](https://grumpygreen.cricket/bdo-processing-guide-t2/)
  at the indicated skill thresholds, an estimate of 2.5 regular units for
  the 14 included outputs. This covers heated shards, ingots including
  mixed ingots, thread, fabric, flour, planks, plywood, cream, butter,
  cheese and filtered water. Some rows are category estimates. Lower skill
  can produce fewer units. Cross-checks for individual outputs include
  [Melted Iron Shard](https://bdolifespot.com/en/processing/heating/),
  [Ash Plank and Ash Plywood](https://bdolifespot.com/en/processing/chopping/),
  [Wheat Flour and Flax Fabric](https://bdolifespot.com/en/processing/grinding/),
  [Butter and Cream](https://bdolifespot.com/en/processing/shaking/) and
  [Cheese](https://bdolifespot.com/en/processing/drying/). The LifeSpot
  filtered water row uses cactus sap. Our river water recipe uses the
  general Purified Water estimate from the Processing for Money table.

## Assumptions

A new plan starts with 100 batches and the reference yield. Custom plans start with one output per batch. These editable inputs
do not predict mastery, bonus products, failures or rare variants. Yields are
rounded down once for the whole run. The shopping list deducts owned quantities
from each requirement. Production costs still value every ingredient at its
unit price plus any extra costs entered for the run. Intermediate goods use
their unit price directly. Plans share stock and price overrides by item and
region. The custom worksheet has separate manual entries.

The market alternative uses the standard sale calculation and the player's
saved collection bonuses. For planned output, the delivery comparison charges
the whole run, pays out only complete boxes that fit the allowance, and sells
remaining units at the estimated market price after tax. The separate purchase
margin values only units packed at their finished item price. Simulations
leave both inventory and submitted box counts unchanged. Seals, special
events and packaging bonuses are excluded.

The recipe picker compares saved batch sizes and yields. New plans use the
defaults above. Imperial rows compare one box at a time using either the
finished item's unit price or the production cost per unit, rounded up.
The detailed plan charges the exact batch cost. A separate editable count
tracks actual submissions. Inventory, estimates and recipe edits never
increment it automatically. The oldest quote retrieval time in the requested
batches is shown, and partial responses leave missing prices editable.


Buy margins project a purchase at the finished item price. If observed stock
cannot cover one box, the projected figure remains visible with a warning and
is excluded from the best-margin calculation. Manual estimates remain usable
when stock is unknown. A blank batch cost carried to Tax leaves profit and
break-even unknown, even when the sale price is available.
