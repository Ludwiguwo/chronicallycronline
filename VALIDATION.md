# Website acceptance checks

## Desktop drop buffs, 19 December 2026

With synthetic profiles and mocked API responses, the Zephyros Castle
EU reference rose from 11,865 to 15,820 trash/h and 1,966,445,786 to
2,468,651,686 silver/h before costs when switching blue to gold. Herald's
Crystal stayed at 4.65/h. A delayed price update repriced both sides.
Log carried one 50M tent cost for an hour. Entered counts and existing
drafts survived buff changes and zone handoffs.

Mouse and keyboard checks covered focus return at 1280x800 and 1600x900
in both themes. Eight axe scans found no violations in the tested states.
Phone coverage was one quick tap check at 390x844. Typecheck, tests
(214/214) and build passed with a Vite chunk size warning. The detector
returned an empty list.

## Player decisions, 19 December 2026

The [acceptance brief](docs/player-decisions.md) covers the website.
The frozen local build passed `npm run typecheck`, `npm test` (209 of 209)
and `npm run build`. Vite issued one size warning. Both the main bundle
(802.73 kB) and lazy equipment catalog (1,302.18 kB) exceeded 500 kB
after minification. The earlier detector run returned an empty list.

### Decisions exercised

- **Calendar and tasks.** Offline, the final NA Holiday Gift Box at
  05:45 UTC on December 31 appeared at 06:45 in Vienna and 00:45 in
  New York. The cake deadline stayed separate. The gift disappeared
  after 09:00 UTC. Daily progress survived Vienna midnight and cleared
  at UTC midnight. An old 4/4 Crystal exchange became 4/8. Four further
  Crystals and four Embers left Shrine clears unchanged. Both exchange
  counters reset Thursday. Tests covered separate Class 5 and Cliff limits.
- **Market and Tax.** In EU, 5,000 Potato bid units at 3,000 gave a
  low-confidence 2 to 12 minute scenario for one unit. Entering 5,001
  trades per day gave about a day. Selling 1,000 at 2,800 returned
  2,366,000. Deboreka Necklace showed an unknown wait when 241 listed
  units disagreed with 263 in the book. TET Deboreka Ring x13 retained
  quantity on Back. Checked both sides of all three Fame thresholds and
  a net target of 123,456,789,012,345. After fixing a stale Tax link,
  switching Blackstar Wraith Scythe from TET to PEN and opening the
  copied address in a fresh profile restored seven at 17,300,000,000
  each on 320 dark and 1440 light. Order scenarios cannot predict fills.
- **Grind and loot.** The [loot audit](docs/monster-drops.md) covers
  114 spots and 448 distinct item IDs. Both Zephyrus and Zephyros Castle
  resolved to one 90-minute comparison. With +100% rate and amount and
  Value Pack, Distorted Fragment led EU rare drops and Herald's Crystal
  led NA. Changing scrolls preserved rare yields. A capped setup passed
  +500% rate and +250% amount to the log with one 50M tent cost for an
  hour. Players still enter actual drops and review imports.
- **Gear, Enhancement and Crons.** The [PC equipment snapshot](docs/equipment-data.md)
  covers 4,142 items and 48,063 tiers. Agent's NOV Fiery Sovereign Wraith
  Scythe showed 155 AAP. At 300 failstacks, going from OCT to NOV averaged 55.53
  paid tries and 153,271 Crons with a 455,400 maximum. At 310 stacks and
  15 pity the maximum fell to 414,000. Checked full pity, return from
  Crons, equip and reload. Offline journal options showed +10 DR for
  zero silver. Applying Gumiho preserved the saved build. Tests covered
  partial Caphras infusion and missing prices. Players must confirm
  personal journal progress, stacks and pity.

### Data continuity and runtime checks

- Restored ten synthetic records exported from `53de283` on a phone
  viewport and re-exported identical records. All 97 legacy loot ID
  names survived. Saving, editing, import, restore and contribution
  preview sent no samples. Tested offline retry after reload and
  withdrawal with local history retained. Exports excluded removal keys.
- Upgraded isolated Express and local D1 databases twice. Legacy records,
  market data and five grouped samples survived migration 0004 and its
  rerun. Both integrity checks passed using the local backing file for
  D1 because Wrangler refused the integrity pragma. On fresh stores,
  withdrawal before or after upload blocked delayed retries (409).
  Re-sharing under a new key succeeded (200) and retrying did not
  duplicate the sample. Protection covers the latest 4,096 withdrawals.
- Built Express and local Wrangler each served the expected main script
  and seven checked JavaScript files matched the build by hash. Each
  returned 188 unique positive prices per region for EU and NA, 12
  events, 1,671 outfits, two order rows and 90 history entries. Checked
  202 art files per runtime (188 loot, five Immortal, eight Gear and one
  gift). No published groups remained after cleanup.

### Browser coverage and limits

Headless Chromium checks used synthetic profiles and subsets of 320,
390, 981, 1390 and 1440 CSS pixels in light and dark themes. Checks
included keyboard search, skip navigation, Escape focus, blocked storage,
offline states and icon fallbacks. External requests were blocked and
browser contribution writes intercepted. After a button label fix and
retries of four interrupted views, axe reported no remaining violations
in the scanned states. Physical devices, live game changes, external
services and production databases were outside this pass.

## Historical checks

The sections below retain earlier results and their original test counts.

19 December 2026. Local checkout, Node.js 24 and headless Chromium with
Europe/Vienna local time. No production deployment or remote D1 changes.
Use the [README commands](README.md#local-development) and a fresh browser
profile to repeat the checks. The prices below are either observed test
values or deliberately fixed inputs. They will vary with region and time.

## Grind supplies and duration

- All 135 tests passed with `npm test`. Ran `npm run typecheck`, a separate
  strict TypeScript check of the three supply test files, `npm run build`
  and `git diff --check`. The local app served all 87 new Pearl Abyss PNGs
  byte-for-byte from the build. Its market API matched the exact English
  name, ID, SID 0 and a positive base price for all 80 market supplies in
  EU and NA. The [catalog notes](docs/grind-supplies.md) cover the other
  18 entries, source URLs and limits on effect compatibility.
- Exercised six complete runs in the built client with touch emulation
  at 320 and 390 CSS pixels and a keyboard at 1440, in both themes.
  Checked width and number clipping inside the controls, image loading,
  focus, cancel, reload, presets, import and saved edits. The layout pass
  covered Grind, Spots, Today and Gear at those widths plus 768 and 1024
  in both themes. Axe reported no violations of its automated WCAG 2.0
  and 2.1 A/AA rules in 76 workflow scans, nine catalog searches and
  16 route scans. These checks do not replace physical device testing.
- The first phone screen kept quick picks. In **Browse all 98 items**,
  typed `Harmony Kama` and chose [Party] Harmony Draught - Kamasylvia
  outside the default list. `Frenzy Corr` found Frenzy Draught of
  Corruption and replaced the Harmony charge. Clearing the search kept
  that selection and the meal. Also tried reordered words, punctuation,
  several categories and no results. Checked all three preset slots,
  replacing a preset, **Off**, **Use last** and restoring a local backup.

### Price and time boundaries

With 500M loot, set Simple Cron Meal to 500,000, Frenzy to 2M, Courage
to 5M and Luck V to its fixed 50M. Changing sale bonuses left supply
prices alone. These were the displayed whole-use results.

| Duration | Meal | Frenzy | Courage | Luck V | Supplies | Net |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 30m | 1 | 2 | 2 | 1 | 64.5M | 435.5M |
| 1h | 1 | 3 | 3 | 1 | 71.5M | 428.5M |
| 1h 1m | 1 | 4 | 4 | 2 | 128.5M | 371.5M |
| 2h | 1 | 6 | 6 | 2 | 142.5M | 357.5M |

At 30m the result was 871M/h. Overriding the meal count to zero gave
436M net. Zero time used no timed items. A 20m draught cost one bottle
at 20m and two at 20m plus 1 ms. The latter duration survived import,
save and unrelated edits. Checked hours alone, minutes alone, carrying
excess minutes on blur and changing each field independently. Recovered
older recorded seconds, preserved the existing flat expense once and
checked counted, infinite, custom and free items.

### Regional receipt and recovery

1. Logged **1h 35m at Orc Camp** with 22,170 Oily Orange Mushrooms,
   seven shards, three Hearts of the Arid Forest and 56 Black Stones.
   The observed EU prices yielded 488,750,280 loot and 186,299,000
   supplies. The receipt showed **302,451,280 net and 191,021,861/h**.
2. Edited to 1h 47m. Frenzy and Courage went from five to six each
   at their original prices. Cancel restored the saved run. Applying
   the edit once left one run with 285,271,280 net.
3. Reviewed a 30m loot file and applied a preset in the draft. The
   receipt showed 203,759,000 loot minus 84,759,000 supplies, leaving
   119M net and 238M/h. Both runs together gave 404,271,280 net over
   2h 17m and a weighted 177,053,115/h. Checked history, comparison,
   Today and the goal. Rechecked Gear pricing and time to fund at
   320, 390 and 1440.
4. With the market offline, saved and reopened an incomplete run.
   Correcting only Frenzy removed the partial marker and kept the meal
   and perfume prices intact. A failed retry retained the manual value.
   A separate successful single-item retry left other saved quotes
   unchanged. A four-hour-old draft warned about stale prices until
   refresh. Checked delayed replies, region changes and competing
   edits in two tabs.

## Earlier pricing and purchase decisions

- The earlier pricing pass covered React, Node and the Worker. The tests,
  typecheck, build and whitespace checks passed.
- The focused run checked Market search, an item listing, Gear, Outfits,
  Cron stones, Enhancement, Grind log and Today at 320, 390, 768, 1024 and
  1440 CSS pixels in both themes. All 80 views passed layout, image,
  navigation and runtime checks. Axe found no violations in 32 of those
  views tested at 390 and 1440 and 51 additional workflow checks at 320,
  390 and 1440. Replayed the manual loot file through review, save and
  reload at all three widths with the results below.
- Express/SQLite and the Worker with local D1 served the same built
  client. Both returned the expected names and tier ranges for all 24
  EU armor listings (IDs 719897 to 719900, SIDs 0 to 5). Duplicate SIDs
  returned HTTP 400. Both returned 1,671 tracked EU outfits with matching
  IDs and names in a catalog of 11,697 items. The
  [extraction rules](docs/extraction-data.md) assigned 744 complete-set
  estimates and withheld per-stone prices and savings for the other 927.
  These checks establish catalog coverage. They cannot verify every
  class-specific box in the game.

### Gear quote and budget

1. Reproduced the previous bug by requesting TRI Labreska's Helmet
   (719897, SID 3) and selecting DUO (SID 2). The old build let the
   11.8B DUO price reach TRI and stay through a change to TET.
2. On the new build, DUO and a separate Caphras Stone search both left
   the price action unavailable. One action restored TRI. Checked
   watchlist navigation, refresh after failure, stale results, malformed
   and repeated parameters, missing SID, wrong region, mismatched name,
   changed draft and old links at both ends.
3. Cancel kept a manual 75M. Accepting the 22.2B TRI quote with 21.25B
   available left 950M to fund. At 200M/h the updated display showed 4h 45m.
   Saved a build, changed the draft to TET and saw the price request
   replace the budget, shortfall and hours. Repriced TET, renamed the
   piece and checked the same protection. Exercised backup restore,
   explicit custom-item confirmation, manual prices and owned zero.
4. An independent two-tab check verified that changing Gear expired a
   pending Grind goal even when the same total was restored. Confirmed
   goals survived subsequent edits and reload, with and without the
   optional 50M starting balance.

### Cron estimate and confirmation

The same six EU listings opened from Market and Outfits at 320, 390 and
1440. The links agreed on item, region, price, stock and estimated yield.
These prices were observed preorder estimates during the check.

| Listing | ID | Silver per set | Crons shown on arrival |
| --- | ---: | ---: | --- |
| Lahn Sanguine Petal Premium | 551061 | 2.17B | 993 |
| Succession Classic Box | 45881 | 1.75B | 801 |
| Wukong Karmic Blaze Awakening | 617426 | 1.61B | 735 |
| Wukong Karmic Blaze Outfit | 617427 | 1.18B | 543 |
| Ranger Marine Romance | 21314 | 1.18B | Confirm yield |
| Choose Your Own Badakka | 613687 | 2.4B | Confirm yield |

- With 3,670 needed and none owned, the 993-stone, 2.17B proposal
  showed three sets and 691 vendor stones at 3M each. **8.583B total
  saved 2.427B** against 11.01B from the vendor. The preview and action
  ended within 398 CSS pixels of the top on both phone sizes. Viewing
  the proposal left the saved inputs unchanged.
- Tested full inventory coverage, higher outfit cost, edited prices,
  changed yield, discard and reload. Unknown sets showed the vendor
  baseline until the player confirmed the contents or count. Changing
  that count required confirmation again. Simulated partial stock, a
  missing order book, stale sync, stale orders and an unavailable feed.
- The explicit Enhancement action carried the rounded per-stone rate
  (2,185,297 silver). The separate Grind goal used the whole purchase
  amount (8,583,000,000 silver) after confirmation.

## Earlier whole-site integration pass

The full redesign checks below preceded the focused pricing pass.

- Checked all 20 pages plus a populated Market listing at 320, 390, 768,
  1024 and 1440 CSS pixels in both themes. The 210 viewport checks covered
  page and control overflow, current navigation, headings, attribution,
  image loading and runtime errors. No failures remained. Reviewed contact
  sheets and full-size views. Rechecked the Grind log after limiting its
  sticky totals to the draft form.
- At 390 and 1440, axe-core found no violations of its automated WCAG
  2.0 and 2.1 A/AA rules on the 84 route states. Also checked the populated
  log, import review and saved result at 320, 390 and 1440. Fixed accessible
  names on action buttons, including the Crons link on each outfit row.
- Tested keyboard navigation, focus restoration, narrow phones, 720 x 450
  CSS pixels (1440 x 900 at 200% zoom) and doubled root text. Measured
  actual digit widths, line breaks and available space inside inputs and
  output columns. The 22,200,000,000 gear price and 10,000,000 expense
  remained readable. Checked 12 to 15 digits, focused and blurred.
- Compared the built entry assets and 206 local [game art files](docs/artwork.md)
  with the files served by both local runtimes. Blocked image requests on
  all 20 pages at 320, 390 and 1440. Names and controls remained usable.
  Copied a Bern outfit name, inspected the book, refreshed it, opened
  recent sales and saved a manual run without the artwork.

## Player decisions and exercised changes

The interaction passes used phone and desktop layouts. The functional checks
used live public prices where possible, plus simulated time, fixed quotes,
delayed or failed requests and storage failures for reproducible edge cases.

| Surface | Visible decision and first action | Result after an edit or return |
| --- | --- | --- |
| Navigation | Search by task with Ctrl+K, use arrows and Enter, or open Tools on a phone. | Favorites changed the dock. Escape restored focus. Search did not stack over an existing dialog. |
| Preferences and backup | Select a PC or console region, change appearance, name and tax bonuses, then export. | The restore preview showed scope. Cancellation and invalid input preserved existing work. A quota failure allowed an in-tab export, reload and recovery. |
| Today | Read the next encounter, next reset and earliest event deadlines. Log a claim or open a shortcut. | Weekly counts, tracked events, draft status, saved rates and goals reflected the selected region. Checked all default shortcuts at 320 px in light mode. |
| Boss timer | Filter Garmoth, switch to UTC, choose a day and jump to Next. | Logged one reward and found 1/3 on Weeklies and Today. Simultaneous spawns and partially covered console regions remained identifiable. |
| Events | Search by reward, track Join Guild, Get Gift, open it from Today, hide and restore it. | The track state survived reload and region changes. Offline December login rewards remained through 23:59 UTC and expired at midnight. Twitch Drops ended at noon UTC. |
| Dailies | Mark a task, add a reminder and hide a default. | Restored the default, undid a deletion and checked older checklist records after import. |
| Weeklies | Log Garmoth and a Donghae clear on Wednesday. | Thursday reset only the Thursday group. A new Garmoth claim survived Sunday when the Shrine refreshed. The nearest deadline sorted first. A focused Undo stayed safe across reset. |
| Grind spots | Filter by gear and search for Shard of the Furious Night. Expand Orc Camp. | Matched loot appeared first. Log selected Orc Camp. A different destination could not silently move a draft. Personal rates stayed separate from estimates. |
| Grind log | Enter 30 minutes, 10,000 trash at 18,500, 25M other net loot and 10M expenses. | The result was 200M net and 400M/h. Adding a 100M hour produced 200M/h over 1h 30m. Editing the latter to 45m 30s and 120M updated history and goal after reload. |
| Outfits | Switch Steady and Quick, filter by name, copy and expand an order book. | Verified the first row against each ranking. Steady showed lifetime volume and the queue adjustment separately from current wait and odds. The selected ID and price reached Crons. |
| Central Market | Browse Blackstar Armor, select +19, set a threshold, inspect daily prices by keyboard and open a sale. | Back kept the tier and quantity. Seven units reached the log at the after-tax price. Editing a saved drop reopened tier 19. Wrong-region and malformed refreshes kept the last valid result. |
| Market tax | Enter a price, inspect gross and deductions, toggle Value Pack, then use the net as a target. | The inverse price recovered the original whole price. Zero quantity raised an error. Missing recipe costs kept profit and break-even unknown. |
| Gear | Select an empty helmet by keyboard, choose TRI, open its exact listing and propose the price. | Cancel and a region mismatch kept the old cost. Explicit acceptance set 22.2B. A separate opt-in copied 50M available silver to an empty goal. A 900M shortfall at 200M/h takes 4h 30m. |
| Enhancement | Bring a Cron rate into the calculator, set 50% success and 14/15 essence. | Guaranteed by try two. With 10M materials and 5M recovery the expected cost was 9,257,176,410 at the test rate. The expected goal remained separate from the whole-set purchase total. |
| Cron stones | Preview a ranked set. Set 993 stones per 2.5B outfit and a 3,670 target with none owned. | Three sets plus 691 vendor stones cost 9.573B. Changing yield cleared the named offer. An offline manual price still worked. |
| Caphras | Set boss armor C1 to C3, 37 invested and 100 owned. | At 3M each the remaining 400 stones cost 1.2B. Dismissing the goal kept the existing target. |
| Recipes | Filter Cooking, open Pickled Vegetables, change stock and scale to 20 batches at 2.5. | Got 50 planned units. With 130 cabbage owned the shopping list copied 30. Verified the regular yield for all 43 presets and preservation of old overrides. |
| Imperial delivery | Compare batches against remaining allowance and inspect buying versus crafting. | At 41,000 per craft and 18 per box, production cost 295,200 against 300,000 payout. The margin was +4,800. Unavailable stock no longer won the ranking. Back kept filters. |
| Workers | Open Bartali Farm chicken, enter 12 hours, 30 minutes per cycle and 12 units per cycle. | At 5,000 net per unit less 500 per cycle, 24 cycles gave 1,428,000/day or 714,000 per CP. Added a shared-path job and checked rank and region isolation. |
| Horse training | Enter 500 EXP in 15 minutes and 1,001 remaining. | The estimate was 31 minutes. A 100M listing at 70% versus 60M Imperial, with 1.2M costs, gave 68.8M versus 58.8M. |
| Barter | Begin at 800/1,000 LT, load 300 and unload 200. | The first stop flagged 1,100 LT despite ending at 900. Reverse order and correct the second parley amount to clear both warnings. |
| Energy | Set 95/120 with target 100 at one per three minutes. | Target and full were 15 and 75 minutes away. Reload after one simulated tick showed 96. At target, full remained 60 minutes away. |

## Manual logs and companion handoff

The website has no live grind clock. Old `#/grind?spot=orc-camp-elvia&start=1`
links opened manual entry. A restored running draft from 2023 offered only
the 30 recorded minutes for confirmation. With zero recorded time it
required input. A paused draft preserved all 1,000,123 ms. Exports kept
the region, prices, quantities, notes and history. No test needed to stop
or resume a web session.

The [reviewed file contract](docs/loot-companion.md) was exercised through
a file picker at 320, 390 and 1440. The EU Orc Camp fixture contained 30
minutes, 10,000 trash and two shards (8145). With the test quote of 11.9M
and an 84.5% retained share, the preview gave 10,055,500 net per shard.
Only the explicit draft action applied it. Entering 10M expenses produced
**195,111,000 net and 390,222,000/h**. Saving once and reloading left one
run. No file contents were posted.

- Cancel, reload and a concurrent edit preserved the previous draft.
  Reopening a matching draft blocked replacement. A matching saved run
  triggered a warning. Independently checked 18 invalid file cases,
  including wrong region, duplicate trash, unknown ID, invalid UTF-8,
  supplied prices and files over 32 KiB.
- With shard prices unavailable, the 175M net and 350M/h result stayed
  marked partial after save and reload, including in history, comparison,
  Spots and Today. Editing the same run to supply the two net values
  restored the full rate and cleared the warning without duplication.
  Also checked zero vendor price and an unknown item.

## Local services

Express/SQLite and Wrangler/local D1 served the built app. Applied
`0001_init.sql` to an isolated local database. Started with a cold EU
region and checked it again after synchronization. Both runtimes returned
1,671 outfits, including 288 enriched premium sets. Item 21021 had three
order levels. It and Kzarka Longsword (10010, SID 20) had 90 price points.
Market search found Caphras Stone, the four-item Orc batch priced the
shard and the helmet listing included SID 3. Checked missing tiers,
invalid IDs, malformed searches and unsupported regions.

The local Worker initially returned the event fallback. Its configured
runtime rejected the fetch redirect mode. Both servers now explicitly
reject redirect responses without following them. Both returned the same
12 parsed publisher entries, including past events, from the public feed.
The reviewed catalog separately showed 11 current events on December 19.
Unsupported servers returned their own coverage state and invalid or
repeated regions returned HTTP 400.

## Limits

These are local browser checks. They do not establish device, Firefox,
Safari, live game, desktop capture or production behavior. Automated
accessibility checks cover only tested states. See the [tool coverage
table](README.md#tools-and-data-coverage) for data sources. In particular,
42 of 45 PC zones have comparison estimates, three changed zones need
manual projections, console schedules are partial, and structured events
and verified weekly counters target NA/EU PC. Shrine reset time is a
documented assumption. Recipe returns omit rare output and personal mastery.
