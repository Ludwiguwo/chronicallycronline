# Grind data

The explorer and the log cover 114 PC combat zones and variants. Sheet AP/DP recommendations and vendor trash values were checked against [BDOGT](https://bdogt.com/spots), [BDO Database](https://bdodb.wiki/zones) and their per-zone listings on 2026-12-19. See [coverage and exceptions](../../docs/monster-drops.md) for all 112 database zones, two extra variants and missing estimates. These are comparison references, not hard entry limits, total AP caps or guaranteed earnings. [Pearl Abyss NA/EU's 2026-12-17 patch](https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=10989) takes precedence for revised AP and the new Gyfin Underground and Jade junk items. Those two zones and Orzekea omit DP pending confirmation after the rework. Unknown DP is excluded by an active DP filter.

All servers display the same labeled PC reference. Use a custom spot or override the trash value for other builds of the game. A spot tracks one primary vendor item when available. North Kaia Mountain has no listed primary junk. Enter extra vendor loot at its full value. For additional market drops, calculate the net from the listed price or enter known net proceeds directly. No tax is deducted a second time. No sample income is included.

A regional profile stores the current draft, starting balance, goal, custom zones, supply presets and saved runs. Enter hours, minutes or both. Extra minutes carry into hours on leaving the field. Edits preserve recorded seconds and milliseconds unless the player drops them or chooses a duration shortcut. Older running drafts require confirmation of recorded time or manual entry before saving. No time away is added. Rates divide total net by total time. The goal includes the opening balance plus every saved run in this region, including losses. Deleting a run also removes it from the goal and comparisons.

See [drop forecasts](../../docs/drop-forecasts.md) for rate and amount scaling,
regional price snapshots, sample eligibility and withdrawal limits.

## Earnings and featured drops

Checked December 19, 2026. [The data table](rates.ts) keys references by the
stable local zone ID. Each row gives the BDOGT slug where available (append to
`https://bdogt.com/spots/`), approximate silver/h, trash/h, featured item IDs
and, only for Garmoth, the number of submitted hours. The directory's
Casual column and the corresponding spot's Casual tier provide 85
benchmarks. We expand the displayed M and B figures to silver without
assuming additional precision. For example [Orc Camp](https://bdogt.com/spots/orc-camp)
lists 559.87M/h at 17,494 trash/h. These figures are separate from submitted
hours, player records and local market prices. Estimates exclude the
player's personal adjustments and do not enter the loot calculator.

[Event Horizon](https://bdogt.com/spots/event-horizon) and
[Scales of Judgment](https://bdogt.com/spots/scales-of-judgment)
have no Casual rows. The [Garmoth Average Tier](https://garmoth.com/grind-tracker/best-grind-spots)
public indexed table instead gives 4,013,356,605 silver/h at 12,976
trash/h (72,492 recorded hours) and 3,703,865,059 at 13,394 trash/h
(3,438 hours) respectively. These are separately labeled community estimates.
[Aresion Temple](https://garmoth.com/grind-tracker/best-grind-spots/216/)
and [Forest Ronaros Area, also called Tooth Fairy Forest](https://garmoth.com/grind-tracker/best-grind-spots/26)
use the same tier for their benchmark. In total 89 zones have a silver
benchmark. The independent item-level model covers 84 zones. See the
[historical samples](data/averages.ts) for the corresponding dates and hours.
Do not substitute Garmoth's maximum monster-zone AP for sheet AP.

Cross-check the [Dec 17 patch](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962).
Four reworks require manual trash projections. These include Gyfin Rhasia Temple
Underground and Jade Starlight Forest (new junk items, 60,524 and 131,278
silver), and Honglim Base (305 sheet AP, changes to monster DP, trash
amount and drops, including Essence of Dawn). Orzekea also changed to 370
sheet AP with new artifact drops and junk quantities. Do not use prior rates
for these. An entered trash/h multiplied by the in-game vendor value is
only the trash component, outside the estimate ranking. Other changes
to AP recommendations or newly added rare drops, including Edania, may
affect returns. There is no adjustment inferred from requirements.

To refresh, compare all slugs against [the directory](https://bdogt.com/spots)
and per-zone pages, keeping Elvia, Dehkia and normal variants separate.
Use current Upper and Lower Sycraia, excluding both old versions. Keep
Upper, Underground and Dehkia Upper Gyfin separate. Check the latest official patch for reworks
before carrying rates forward. Leave both numeric fields null if the
basis changed without compatible data. Check featured items against
the zone's loot table, then verify item name and ID with the market
catalog and inspect the official image before saving it. Update dates
and exceptions here and in the UI. Re-run the grind tests, search by a
featured drop and open the result to check the source and item links.
See the [combat artwork register](../../docs/gear-grind-art.md).

The session log requests regional market prices in batches of up to 16
item IDs and matches each drop by exact item ID and enhancement tier (SID).
Version 1 imports and forecast market prices use the base tier (SID 0).
Value Pack, ring, Family Fame and extra sale bonuses apply as configured.
Round net proceeds down per unit before multiplying by quantity. A first edit captures the displayed net. Refreshing, navigating,
late responses and changing bonuses never reprice saved quantities.
Use the offered price explicitly to replace a different saved net.
Zero, missing and failed quotes leave the drop unpriced. Retry a quote
or enter a price. The market timestamp and stale label identify cached
data, including fallback responses and quotes at least 30 minutes old.

## Supplies and net income

The [catalog and sources](../../docs/grind-supplies.md) document effect
durations, replacement rules, vendor costs and assumptions. A new log
starts empty. For a timed item, divide the exact session length by the
effect duration and round up to whole uses. This assumes one use at the
start and another only while time remains. Zero elapsed time costs no
automatic uses. Override the count, including zero, or return to automatic.
The picker offers 100 supplies. Four legacy potion entries remain available
only on historical runs, preserving their recorded costs. A custom item accepts a quantity and a personal price.

Regional market requests use up to 16 item IDs per batch and check the
region, English name, ID, SID 0 and positive base price. The purchase
estimate does not guarantee stock. Sale tax only applies to sold drops.
Draft quotes at least 30 minutes old and fallback quotes are marked stale.
A failed refresh keeps previous prices. Personal prices, including free
items, remain until explicitly changed.

Each of three regional presets and **Use last** recalls item choices and
personal prices. The new run gets fresh automatic counts and requests
market quotes. Counted items need new counts. Saved sessions keep the
effect lengths, quantities, prices, price sources and quote timestamps.
Editing time recalculates only automatic counts. Requesting a quote for
one missing price leaves the other saved prices intact.

Net silver equals vendor trash plus after-tax drops and other net loot
minus supplies and other expenses. The original flat expense stays in
other expenses. A missing count or unpriced quantity makes the result
partial. Incomplete lines are excluded from the total until corrected.
History, spot comparisons, Today and the goal use the same deductions.

## Companion loot files

The PC Grind log reviews local loot-v1 JSON files before replacing the
editable draft. Matching English names and verified IDs use the same local
regional price and sale bonus rules. Unmatched items stay unpriced.
No price, bonus or expense comes from the file. The primary vendor names
come from BDOGT's individual spot loot tables. The Dec 17 Pearl Abyss
patch above supplies Shining Starlit Jade Powder for Jade and Bronze
Fragment of Deep Delusion for Underground Gyfin. Repeating the primary
vendor item in the market drops list would count it twice and is rejected.
