# Chronically Cronline product plan

The [player decision brief](docs/player-decisions.md) sets the current
priorities for scheduling, the market, grinding and equipment. It updates
the [whole-site design brief](docs/player-workflows.md). The original
feature plan below records the starting point. The README describes current
coverage and development commands.

## What should a player be able to do?

Open the site with 45 minutes to play. See when the next boss spawns, check off
a daily and pick a grind spot. Record the run, then use the earnings to decide
whether to buy an upgrade or fund enhancement attempts with outfit Crons.
Someone who spends those 45 minutes cooking should be able to compare the
cost of ingredients with selling the meal or packing boxes.

Keep the outfit tracker one action away. Give each tool its own address. Put
frequent actions and the player's saved work on the home screen. Keep the
interface focused on decisions, with units and short notes at the inputs where
assumptions matter. Include active game events and weekly reward tracking.
Exclude guides, generic news feeds and promotional pages.

## Research and priorities

| Reference | What stands out | Product decision |
| --- | --- | --- |
| [Garmoth](https://garmoth.com/tools) | Market, gear, enhancement, boss and grind tools cover the same play session. | Connect the outfit ranking to Cron costs, a budget and a way to measure progress. |
| [BDOlytics](https://bdolytics.com/en/map) | The map, life skill calculators, storage and planning tools support production work. | Deduct owned materials from the shopping list while keeping their value visible in the profit estimate. |
| [BDO Database](https://bdodb.wiki/) | Its planners handle multiple recipes, barter cargo and equipment comparisons. | Keep working inputs editable. Preserve the original build and show deltas before a player chooses an upgrade. |
| [BDO Fox Trading](https://bdo-foxtrading.com/en/) | Compares buying and crafting against market conditions. | Separate the cost of making an item for personal use from proceeds after selling it. |
| [BDO Worker Empire](https://bdoworker.com/?node=914) | Compares production by day and by contribution point. | Show the cost of connecting a node separately from money spent operating it. |
| [BDO Atlas](https://bdoatlas.com/tools/) and [BDO Fish Map](https://bdofish.com/) | Search, collection progress and location filters make large datasets useful. | Start with actionable, sourced selections. Add more records as each dataset can be kept current. |

## Implementation sequence

The first three phases form the implementation target. Features below are
acceptance targets, not a claim that every dataset or region is complete.

### 1. Daily use and the existing market

| Workstream | Deliverable | Acceptance check |
| --- | --- | --- |
| Navigation and personal data | Search, favorites, dark and light themes, persistent region, local backup and restore. | A returning player can open a favorite directly on a phone. An invalid backup leaves their work intact. |
| Today | Boss times, repeatable tasks, a way to resume work and shortcuts driven by saved state. | The screen works on a first visit and while market data is unavailable. Checking a task is reflected on return. |
| Bosses and resets | Timetable, next spawn, countdown, daily and weekly checklists with custom tasks. | Display the selected server and timezone. Handle multiple bosses, the end of the week and daylight saving changes. Identify unsupported schedules. |
| Outfits | Preserve both strategies, tier and text filters, copy, refresh and order details. Use history and trades to explain prices and estimates. | Missing orders stay unknown. Switching regions during a refresh cannot show the old region's winner. A selected outfit can be costed in Crons. |
| Central Market | Find non-outfit items, inspect regional prices and stock, watch targets and calculate net proceeds or required sale price. | A price belongs to one region, item and enhancement level. Show when it was checked and distinguish missing history from zero sales. |

### 2. Progression and combat

| Workstream | Deliverable | Acceptance check |
| --- | --- | --- |
| Grind spots and sessions | Filter destinations, log hours and minutes, choose the [buffs used](docs/grind-buffs.md), enter or import loot, save history and track a silver goal. | Derive supply costs from timed uses and regional or vendor prices. A 30-minute session with 500 million silver in net loot and one 50 million silver Luck V scroll yields 900 million per hour. Combine runs by total time. |
| Equipment | Name, save and compare builds by slot. Show AP, awakening AP, DP, bracket bonuses, next thresholds and upgrade costs. | Moving from 260 to 261 sheet AP changes the bonus from 83 to 101. Comparing a variant leaves the original intact. Check against the [bracket table](https://bdoatlas.com/brackets/). |
| Enhancement | Compare Cron costs from outfits and vendors, estimate attempts and material cost with Agris Essence, and price Caphras upgrades. | At 50% fixed chance with one failure left before the guaranteed attempt, expected attempts are 1.5. At full essence the next attempt is guaranteed. Separate materials from protection costs. [Ancient Anvil reference](https://www.blackdesertfoundry.com/agris-essence-enhancing-guide/) |

### 3. Production and travel

| Workstream | Deliverable | Acceptance check |
| --- | --- | --- |
| Cooking, alchemy and processing | Select a recipe, scale batches, edit yields and costs, account for stock and calculate sale proceeds. | Ten batches needing five units each with 18 owned leave 32 to buy. A missing price is visible. A player can use a manual quote during an outage. |
| Imperial delivery | Compare box revenue and costs under daily limits for cooking and alchemy. | Cap deliveries by materials and remaining allowance. Keep the two allowances distinct. [Delivery rules](https://www.blackdesertfoundry.com/imperial-crafting-delivery-guide/) |
| Workers, mounts and travel | Compare production per contribution point, estimate horse proceeds and check barter loads. Add map or route views where location data supports them. | A zero cost cannot produce infinite profit per point. Flag overloaded legs even if cargo fits at the destination. Keep approximate locations visibly approximate. |

## UI and interaction review

The design team reviews the running desktop product independently at
integration and after refinements. Start with a new profile, then repeat with
saved work, large values and long names. Check both themes using the keyboard
and mouse. Present desktop examples first.

| Player decision | What to look for |
| --- | --- |
| What can I do before the next boss? | The next spawn, timezone and active session are easy to find. A countdown stays legible when two bosses share a slot. |
| Can I afford this upgrade? | The outfit quote, Cron requirement, estimated cost and goal are recognizable at each step. Large amounts have readable units. A missing quote is visually distinct from zero. |
| Which build should I use? | A first-time player can tell where to enter sheet stats and how to avoid counting equipment twice. Saved and draft values are distinguishable when comparing builds. |
| What will I earn? | A player can change a quantity and see its effect on profit or net proceeds without repeatedly scrolling the full form. Losses and stale prices remain identifiable without color. |
| Can I resume where I left off? | Search, favorites and the mobile menu lead to the same tools. Dismissing a dialog returns focus to its trigger. A draft and its entered duration survive a round trip to the market. |

Inspect zoom, missing art, empty states and slow requests. Give the main
actions a brief phone check. Review the first viewport and the last action of
each flow. Record specific obstacles, fix them, then revisit the affected
screens with the same data and viewport.

## Data and release checks

- [Arsha v2](https://www.postman.com/bdomarket/arsha-io-bdo-market-api/collection/qpavrc8/bdo-market-api-v2)
  documents a 30-minute upstream cache. A local poll records an observation.
  Keep the last sale time, last observation and estimated fill odds distinct.
  Check both a single result such as [Caphras Stone](https://api.arsha.io/v2/eu/item?id=721003&lang=en)
  and a list of enhancement tiers such as [Kzarka Longsword](https://api.arsha.io/v2/eu/item?id=10010&lang=en).
- Use the same normal sale calculation for loot, crafting and tax. With no
  other bonuses a 100 million silver sale returns 65 million, or 84.5 million
  with a Value Pack. Identify special item exceptions. [Market tax reference](https://bdoatlas.com/market/tax-calculator/)
- Keep time rules separate from the viewer's timezone. Check the [NA and EU
  timetables](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=482)
  separately. Test [Rawr-Rawr](https://garmoth.com/guides/post/rawr-rawr-world-boss)
  at 17:00 UTC in EU and 00:00 UTC in NA alongside bosses that use
  [regional wall time](https://senseos.gg/wiki/black-desert/boss-timer/).
  Changing a schedule should leave completed tasks and saved
  sessions intact. Check [daily and weekly resets](https://senseos.gg/guides/black-desert/bdo-maintenance-and-resets/)
  separately from spawns.
- Check zone variants and patch dates. For example, the [17 December TH/SEA
  update](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
  puts Gyfin Rhasia Temple Underground at 360 recommended AP with a 1,595 AP
  limit. A sheet AP recommendation and a total AP cap answer different questions.
- Record a source and coverage for patch-sensitive tables. Prefer a manual
  input over an invented rate, drop table or guaranteed return. Preserve the
  prices used for past sessions when estimates change.
- Run type checking, tests, production builds and whitespace checks. Exercise
  both API runtimes, mobile and desktop navigation, keyboard controls, reload,
  failure recovery and one complete workflow per workstream. Confirm the
  original tracker still works with a populated region.
- Save personal records on the device. Contributing an anonymous sample is a
  separate choice after saving. Preserve existing settings and market history.
  If a release must be reversed, restore the previous client and API together,
  retaining saved data and the D1 database.

## Follow-on opportunities

These are candidates for further expansion. Each depends on data or ongoing
operations beyond the basic calculators.

1. **Upgrade financing.** Extend milestone pricing with optional resale of
   replaced gear. Distinguish silver needed up front from the cost after the
   sale, including tax and any extraction costs.
2. **Build detail.** Validate crystal groups, lightstone combinations, food
   and draught conflicts, skill prerequisites and PvP caps by ruleset. Add
   shareable, read-only builds that exclude personal history and balances.
3. **Production network.** Expand ingredients recursively, merge shopping lists
   across recipes, account for shared nodes and lodging, and find routes under
   a contribution budget. Require verified node coordinates and links.
4. **Collections and exploration.** Link fish, titles, knowledge, journals,
   treasure pieces and hunting locations to searchable maps. Keep discovery
   filters and personal records usable independently.
5. **Longer-term tracking.** Add historical price comparisons and optional
   background notifications once retention, delivery and opt-in are defined.
   Keep saved prices and manual logs useful without a hosted account.
