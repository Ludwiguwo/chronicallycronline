# Chronically Cronline redesign brief

Product direction, 19 December 2026. This is the acceptance plan for the
whole site. The current implementation and its previous review are the
baseline. Preserve saved work, URLs, regional behavior, official artwork and
the full depth of every tool. Keep guides out. Include time-limited events.

## What went wrong

In the delivered desktop views, Workers opens on an empty "Node 1", Gear
asks for a build name before equipping anything, and a silver goal occupies
half the Grind workspace before the first run. On a 390 px phone the first
destination is over 500 px down the screen, with a price per trash item and
no estimate for an hour. On most pages the only recognizable game object
is beside the title. A player has to understand the form to discover the
payoff. Passing an overflow check did nothing to catch this.

Players use these tools between pulls, at the market and before a reset.
In the first few seconds they should recognize the object they are acting
on, the answer or the next choice, and what to press. Check the first
viewport with the page title covered. Can someone tell Gear from Workers,
and choose the next action without opening help?

## Evidence and direction

- In Garmoth's [rankings](https://assets.garmoth.com/changelog/146_0.png),
  scan down the silver column or across the row for requirements and drops.
  Its [spot finder](https://garmoth.com/grind-tracker/best-grind-spots)
  separates estimates by tier and supports finding a drop. Its
  [session view](https://garmoth.com/app) keeps elapsed time, earnings,
  rate and item quantities together. Keep those relationships in a manual
  post-session log. The website has no grind clock or screen capture.
- The [equipment view](https://assets.garmoth.com/changelog/58_0.png) puts
  item slots and sheet stats together. The [market](https://garmoth.com/market)
  offers browse paths before a search. [BDO Atlas](https://bdoatlas.com/market/pearl-items/)
  pairs sales with demand. The [tax calculation](https://bdoatlas.com/market/tax-calculator/)
  shows where silver went. Carry the chosen item through the entire journey.
- [Garmoth's Imperial tool](https://garmoth.com/imperial-crates) starts
  with profession, mastery and capacity. [BDO Atlas](https://bdoatlas.com/imperial/)
  compares buy and craft margins side by side. [Worker Empire](https://bdoworker.com/home)
  makes CP efficiency comparable. [Horse calculator](https://horsecalc.blisschen.co/)
  starts with what a rider can observe. [Barter mechanics](https://grumpygreen.cricket/bdo-barter-sailing/)
  put weight and parley in tension. Give each constraint its own visible state.

### Visual language

Use the density and familiar interactions of a polished BDO companion.
Keep our wordmark. Favor a deep ink-blue work surface with quieter navigation,
clear light-mode equivalents, crisp neutral sans labels, tabular figures,
restrained gold for the primary action, and legible game item colors.
Reserve prominent artwork for a place, encounter or event the player can
act on. Let the content take most of the viewport. Remove decorative
introductions, repeated headers, excessive outlines and equal-sized boxes.
Use alignment, space and thin dividers within a tool. Give each task a
recognizable composition, including the phone version.

Use genuine Pearl Abyss icons **at the point of choice** in pickers,
equipment, loot, shopping lists, goals, events, navigation and results.
Use consistent interface glyphs for actions, with brief verb labels for
unfamiliar ones, accessible names and touch alternatives to hover. No AI
art or competitor assets. Record subject, ID, origin and fallbacks in the
[artwork register](artwork.md). Avoid piles of identical generic icons.

Keep the main value, its units and the action in view as quantities change.
Use clear signs on losses and deltas. Format long amounts, expose the exact
figure, distinguish missing data from zero, show which figures are estimates.
Use compact controls or presets for frequent choices. Reveal custom numbers,
assumptions, methodology and rare options on demand. A visible problem should
have a recovery action. Never seed fake personal runs, inventory or earnings.

## Review every surface

These are player outcomes. A new heading, icon set or common stylesheet
alone fails this review. Nested views, incoming links, empty, active,
failed and returning states count.

| Surface | Player question | Required interaction and proof |
| --- | --- | --- |
| Navigation and search | Where do I go to do this? | Group by activity. Show recognizable icons and short names, obvious current location, direct access to pinned tools, and a thumb-friendly switcher. Find by task terms such as "weekly", "sell", "pity", "train", "loot" and "profit". Every page stays addressable. |
| Preferences and saved work | Which server and whose data am I looking at? | Keep region and platform visible. Separate appearance, bonuses and backup controls. Make export, restore scope, failure, storage warnings and recovery intelligible. Preserve names, pins, keyboard focus, browser history and old backups. |
| Today | What can I still do before reset? | Lead with the next boss, local time and prominent countdown. Put ending events and outstanding weekly progress directly in reach. Use compact icon shortcuts including Outfits, useful price or spot data on first use and real saved activity on return. Remove placeholder panels. |
| Boss timer | Who spawns next and when? | Portrait timeline with simultaneous bosses together, local day and time, timezone and countdown. Switch day, filter boss, jump to next, see relevant weekly claims. Keep the week usable on phones. |
| Events | What ends soon and what do I get? | Dedicated searchable destination and Today entry. Sort upcoming deadlines, show the benefit and eligibility in a few words, official imagery when verified, end time, official detail link and a way to track or dismiss locally. Handle ongoing, upcoming, expired and unsupported states. |
| Dailies and weeklies | Which clears or claims remain? | Visible weekly entry from navigation and Today. Group by actual reset with progress, recognizable icons, per-activity counts, undo and hide/customize. Custom reminders and existing completions survive. Keep "add task" secondary. |
| Grind spots | Where can I earn silver with my gear? | Start with comparable destinations, estimated silver/h, AP/DP, real drop icons and a direct Log session action. Search by spot and featured loot, filter by gear or use saved stats, sort by rate. Details open in place. Keep custom spots. Show at least three useful choices on a common phone without opening filters. |
| Grind log | What did I keep after buffs? | Enter hours and minutes, select [Fairy buffs](grind-buffs.md) or a saved preset and count drops. Calculate uses and purchase costs. Show net and hourly earnings. Offer a reviewed local loot file to fill the draft. Save only on request. Show editable history, trends, weighted comparisons and an optional goal. Preserve drafts across tools and reload. Old Start links open manual entry. Recover only recorded time from old timers. |
| Outfits | Which box should I preorder? | Ranked icon list. Make both buying strategies understandable through their predicted outcome. Show demand, recent sales and estimated wait together. Copy or compare directly. Tier/search, order depth, history, recent sales, freshness and refresh stay discoverable. |
| Central Market | What is this tier worth and can I buy it? | Visual item search and useful browse/watch entries before typing. Selected item, tier and price anchor a legible history chart, order depth and stock. Keep thresholds, refresh, alert status, sell calculation and loot/upgrade actions beside the selected item. |
| Market tax | What will I keep or need to charge? | Switch sale to target proceeds. Show a receipt from gross through bonuses and deductions to net, quantity and break-even. Show impact of toggling Value Pack immediately. |
| Gear | Which upgrade gets me to the next bracket? | Directly selectable equipment layout with slot silhouettes or verified items, levels, sheet stats and next bracket progress. Pick a slot to edit one item. Keep sheet-only entry clear. Show saved versus draft changes, signed gains, cost and hours to afford. Save, load, compare and delete safely. |
| Enhancement | Can I afford this attempt? | Choose recognizable item and tier. Show next chance, pity progress, cumulative odds by attempt and expected versus guaranteed spending. Keep Cron protection, materials and advanced recovery inputs connected. Surface missing costs before setting a goal. |
| Cron stones | How many outfits should I buy? | Show the selected set or pieces converting to stones, whole sets and vendor remainder. Compare viable routes by total and unit cost. Preserve live outfit context, inventory, overrides and transfer to enhancement. |
| Caphras | How many stones do I still need? | Select gear visually. Use an interactive level track with current, invested and target values. Show shortfall after inventory and resulting regional purchase cost, plus level breakdown. [Reference](https://garmoth.com/caphras-calculator) |
| Recipes | Cook, process, buy or sell? | Search visual outputs by discipline. Scale a batch to see an ingredient list with icons, owned, missing, unit price and shopping total. Compare cost and sale proceeds before navigating to boxes. Keep overrides, copying and custom recipes. |
| Imperial delivery | Which boxes pay best today? | Compare eligible boxes, quantities and margins before selection. Show a profession-specific remaining allowance, payout and shortage. Move between recipe and delivery with the correct item. Keep estimates separate from actual deliveries. |
| Workers | Which job deserves my CP? | Start from recognizable, sourced node/product choices plus custom. Show worker to resource to daily return and ranked net per CP. Edit one job at a time. Make connection cost, travel/cycle and manual quantities clear. Preserve shared CP handling. |
| Horse training | How long, and where should I sell? | Training to target with time/finish, then side-by-side Horse Market and Imperial proceeds after costs. Allow training and sale estimates independently. Make measured EXP/rate and unknown offers obvious. |
| Barter | Will I overload or run out of parley? | Ordered island itinerary with cargo and parley as stops change. Visualize peaks and the first violation at its stop. Add, remove and reorder legs with keyboard/touch, see time and net value. No implied geographic routing. |
| Energy | When can I gather again? | Current to target gauge with time to ready. Choose active, offline, bed or custom rate and potion visibly. Start, revisit and cancel the timer. Show recovery after elapsed ticks and a clear ready state. [Reference](https://www.blackdesertfoundry.com/energy-guide/) |

## Data decisions

### Earnings

Use the [BDOGT spot directory](https://bdogt.com/spots) and per-zone pages.
Use attributed, dated casual-tier figures. Higher tiers can go in details.
For example, [Orc Camp](https://bdogt.com/spots/orc-camp) lists 559.87M/h
at 17,494 trash/h on this check. [Tungrad Ruins](https://bdogt.com/spots/tungrad-ruins)
lists 1.55B/h. These are comparison estimates. They do not measure our
player, guarantee a drop rate, or represent a live regional average. Tier
estimates and logged community samples are separate. Never derive earnings
from AP, treat unrecorded as zero, or apply market tax twice.

Audit all 45 zones by variant, including Upper, Underground, Elvia and
Dehkia. Review the 41 matching BDOGT rates and the two Garmoth estimates
below for patch compatibility. Document exceptions.
[Gyfin Underground and Jade changed on December 17](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962).
The new vendor amounts are 60,524 and 131,278. Retire affected benchmarks
until there is suitable post-patch evidence. The same patch changed
Honglim Base monster defense and loot. Show its older [704M/h figure](https://bdogt.com/spots/honglim-base)
only as historical context outside current rankings, or omit it. Some
Outer Edania zones gained drops. Previous estimates may exclude those.
[Scales of Judgment](https://bdogt.com/spots/scales-of-judgment)
and [Event Horizon](https://bdogt.com/spots/event-horizon) lack directory
rates. [Garmoth's public Average Tier](https://garmoth.com/grind-tracker/best-grind-spots)
provides a separate benchmark for those two. The indexed table checked on
19 December lists 3.70B/h over 3,438 hours for Scales and 4.01B/h over
72,492 hours for Event Horizon. Identify the source and tier on these rows.
In gaps offer an editable trash/h estimate using the actual vendor
price and label it trash only. Keep personal net rates distinct and available
when there is history. Include provenance and a maintainable refresh path.

### Events and weekly activities

The [official event roundup](https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=5119)
and [active list](https://www.naeu.playblackdesert.com/en-US/News/Notice?boardType=3)
give today's NA/EU PC coverage. Direct server requests to the web pages
sometimes returned an interstitial. I verified the public [Steam news feed](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=582660&count=30)
returns the publisher's Dec 17 post with multiple date ranges and individual
links. Use a refreshable official source with a checked fallback, cache and
source timestamp. For Steam, restrict to the game's own announcements, link
only trusted destinations and extract facts without rendering upstream HTML.
Never turn each news story or every sub-deadline into a game event.

Check Holiday Spirit in Velia, Grim Reaper's Trial and [Calpheon Ball Hot Time](https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=10981)
against official dates. Show "before maintenance" where that is all we know.
Daily Twitch Drops ends Jan 1 at 12:00 UTC. December login rewards end
Dec 31 at 23:59 UTC. Test both. Entries must age out even when offline.
Provide accurate region coverage, including official regional links where
no structured data is verified. Never substitute NA/EU PC for console or
other regions. Keep references compact whenever data is partial.

For NA/EU PC keep Garmoth claims and track [Morning Light token
exchanges](https://www.blackdesertfoundry.com/world-bosses-loml-guide/).
The individual Morning Light world boss quests were retired. Include
separate [Donghae and Hwanghae](https://senseos.gg/guides/black-desert/bdo-black-shrine/)
counters of five on the Sunday server reset. Verify assumptions for server
time, other regions and additional activities. Check [Edana](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=457),
[reset rules](https://senseos.gg/guides/black-desert/bdo-maintenance-and-resets/)
and [player priorities](https://www.reddit.com/r/blackdesertonline/comments/1snt71g/dailyweeklies_list/).
Keep a checkbox for one-offs, use counts for repeat clears. Do not equate
a spawn with a claim or imply the app can claim in-game rewards.

## How to decide whether it works

1. Establish the common language using actual rendered, populated and
   first-visit screens for different jobs, including a dense list, a spatial
   equipment view and a time-sensitive action. Have the independent design
   team challenge the first pass early. Fix issues before propagating them.
2. Exercise every row of the table on desktop. Record
   the visible answer, first action, action after editing, and any friction
   the reviewer fixed. Reject screens that still require reading a paragraph,
   entering a wall of numbers or hunting below the fold for their purpose.
   Review real screenshots together at thumbnail size and close up.
3. Exercise the connected journeys. Try a drop search to session to history,
   boss to weekly to Today, event to saved reminder to expiry, outfit to
   Crons to upgrade to savings, listing to proceeds or loot, gear comparison
   to a suitable zone, and ingredients to imperial margin. Check back and
   cancel, interruptions, switching regions, legacy import and offline data.
4. Validate both desktop themes, zoom, keyboard, mouse, focus, contrast
   and long numbers. Spot-check key actions on a phone for touch and
   legibility. Test source freshness, reset boundaries,
   timers, calculations, malformed responses, asset failure and production
   build. Verify both local server paths for API changes. Ship evidence of
   the new flows, including remaining limitations. A test count alone does
   not answer the product questions.

### Walkthroughs for product review

These are test inputs, never starting values for a player's account.

- Pick Orc Camp, log 30 minutes, enter 10,000 trash at 18,500, add 25M net
  loot and subtract 10M. The save should say 200M net and 400M/h. Follow
  with 100M in 60 minutes. The history now shows 200M/h across 90 minutes,
  with the public rate still labeled separately.
- Save a Garmoth claim and a solo Shrine clear on Wednesday. Cross Thursday
  midnight UTC. Only Garmoth should refresh. Record another claim and cross
  Sunday reset. The claim should persist as the Shrine resets. Return to
  Today and verify the same counts, including after a region round trip.
- Quote a 993-stone set at 2.5B with 3,670 stones needed and none owned.
  At 3M per vendor stone the least expensive route costs 9.573B for three
  sets plus 691 loose stones. Check that the selected gear, price basis and
  quantity stay understandable into the next calculation.
- Start with 800 LT of 1,000 LT. Load 300 at one stop and unload 200 at
  another. A final load of 900 must still flag the first stop. Reverse the
  stops and confirm the warning clears if parley is sufficient.
- Start at 95 of 120 energy. Set a target of 100 at one per three minutes.
  The target is 15 minutes away and the full bar is 75 minutes away. Check
  the two times remain distinct after navigating away and returning.
