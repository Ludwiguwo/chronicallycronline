# Production and travel estimates

Checked 19 December 2026. Plans are stored separately per market region.
Worker and recovery presets are PC estimates. Adjust for regional changes,
console differences, equipment and active buffs.

## Worker production

[BDO Foundry worker mechanics](https://www.blackdesertfoundry.com/workers/)
and [node investment](https://grumpygreen.cricket/bdo-node-guide/) explain work
time, lodging and connections. The [life artwork register](../../docs/life-art.md)
pairs each market item with its production source. All 11 rows use the BDO
Database Artisan Goblin example with node resources set to 100%. The starting
CP includes the production node and its cheapest path from the listed town.
It excludes lodging. Enter only the additional CP needed for each job.
Connections already funded can cost zero.

To refresh `nodes.ts`, check the linked production pages for the connected
node, town, total CP, cycle seconds including travel and the first product's
items per day. Confirm the production node still costs one CP. The reference
yield is daily quantity times cycle seconds divided by 86,400. Round that and
the minutes per cycle to hundredths for the existing editor. Recompute daily
production using only complete cycles in the chosen window. This may differ
slightly from the reference. The starting estimate excludes byproducts, food
costs, stamina downtime and transport after collection.

Prices use the selected server's [market API](../market/SOURCES.md), tier 0
base price and saved collection bonuses. Use the same single-unit payout as
the tax calculator, rounded down, then multiply by expected units and round to
whole silver. Deduct expenses per cycle before dividing by CP. A manual net
price overrides the market without a second tax. Clearing the override resumes
automatic pricing on known products. Missing prices leave net unknown. Legacy
jobs remain manual. The worker label does not infer a rate.

## Energy

[BDO Foundry](https://www.blackdesertfoundry.com/energy-guide/) lists active
recovery of 1 energy per 3 minutes, offline recovery of 1 per hour, and bed
bonuses of 1 or 2 per active tick. [GrumpyG](https://grumpygreen.cricket/bdo-energy-guide/)
also identifies the four potion sizes and one-time values 10, 20, 30 and 50.
Recovery counts complete ticks from the saved local start time and assumes
one optional potion at start. The timer cannot observe server ticks, buff
expiry or spending. Cancelling keeps the current estimate and clears the
potion. Check these values when patch notes change and update `Energy.tsx`,
`model.ts` and `validation.ts` together. Retain support for existing plans.

## Training and sailing

[Horse and sailing sources](../../docs/life-ride-sail.md) cover measured EXP,
the sale calculations, ship limits, cargo, parley, voyage costs and provenance.

Run `./node_modules/.bin/tsx --test server/__tests__/life*.test.ts` and repeat
the [Barter and Energy walkthroughs](../../docs/player-workflows.md) after updates.
