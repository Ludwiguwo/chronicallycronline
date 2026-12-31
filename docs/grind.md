# Grind Tracker

Open [Summary](http://localhost:5173/grind-tracker/user/summary) in the running app. Choose the PC region before logging a session. Europe is the default. A guest can use the tracker without an account. Each activity has its own locations and history.

**Grinding** and **Lifeskill** are the active choices. To reopen a previous view, choose **All tools → Archived tools**. The [archive](http://localhost:5173/tools?view=archive) contains Scrolls, Dungeon, Bosses, Combat EXP, Grind Timer, Grind League, Class Popularity, Custom Prices, Grind Leaderboard and Monster Zone AP Caps. Existing links, saved runs, price overrides and backup records still work. The separate [Gear Planner caps](http://localhost:5173/character/default/pve/caps) remain in the main planner sidebar.

The [source register](sources/grind-tracker.json) records the public pages, capture date, counts and file checksums. The [journal guide](grind-journal.md) covers the additional calculators, CSV format, private drafts, receipts and historical zone research.

The tracker uses the site navigation and your chosen accent. The tools below the page title move into **More** on smaller screens. While an activity has no entries, **Quick log** opens the session editor directly. Pinned spots appear here first. You can also import a CSV. After the first entry, the summary shows your charts and an **Import / export** button.

## Log a session

1. Choose **Grinding** or **Lifeskill**. For other activities, open their summaries in the archive. Use **Add** to find a recent spot or search by name. To open a location first, select **Browse spots** (the map icon on phones). The star on a spot page pins it to Favorites.
2. Enter hours, minutes, Agris and the quantities you actually received. The top strip scrolls independently. Expand it to see additional drops. The order follows the selected spot. Some drops share a name and have separate columns. Editing a run preserves these columns and existing split stacks.
3. Review **Item Prices** and **Tax**. A change to this run stays with the run. Use [Custom prices](http://localhost:5173/grind-tracker/custom-prices) for future entries. A missing price triggers a review. A recorded zero is valid.
4. Choose a Gear Planner build and weapon specialization, a simple class, or **None**. The build selection records the equipment summary at the time of entry. Crystal presets and the character are separate choices. The Lifeskill editor can save and apply regional equipment presets.
5. Adjust the drop bonuses, date, optional seconds, tax settings and recorded EXP. You can add a YouTube or Twitch link, notes and measured combat damage and time. The damage fields calculate DPS locally. File uploads and automatic desktop analysis are outside this editor.
6. Review total silver and silver per hour, then **Save**. Use the row menu to edit, duplicate or remove an entry. Use the checkboxes for a group of rows. Changes to a saved journal have no effect on a separately published report.

The **+N** button at the end of a history row groups items outside the current loot list. Hover to see the quantities or select it to inspect each item’s silver value. Select the box in the column header to show separate columns. The original items still contribute to the session. When stacks share a column, the table combines quantities after calculating each stack’s proceeds independently.

The five activity groups contain 104 grinding, 71 life, 5 scroll, 12 dungeon and 27 boss locations. The public tracker also offers the four whaling routes from the grinding picker. Across the 219 locations there are 4,495 standard and 4,951 expanded column positions, plus two seasonal choices. The [catalog](../src/features/grind/tracker/locations.ts) distinguishes occurrence, enhancement grade and market item ID.

### Earnings

For a stack sold on the marketplace, multiply the full stack price by 65% and then by one plus the applicable bonuses. A Value Pack adds 30%, the family fame setting adds its selected percentage, and a ring or pass adds 5% once. The result is rounded down to whole silver for that stack. A Value Pack alone pays 84.5%. Vendor sales contribute the full price. Kept loot contributes zero to income. Expenses subtract their full value.

[Net silver](../src/features/grind/session.ts) adds trash, other sales and direct silver, then subtracts fees and costs. Summary rates divide the sum by the active seconds and multiply by 3,600. This weights a two-hour session twice as much as a one-hour session. For example, 3,245,785,851 net silver and 20,600 trash in 65 minutes display as 2,996,110,016 silver and 19,015 trash per hour. This checks both rates. Part of the reference loot row was off-screen, so the automated example supplies the remaining silver directly.

## Summary and history

- **Overview** tracks cumulative silver, hourly earnings, play time, sessions and active dates. The spot bars show shares of income. The class breakdown shows time shares and each specialization’s hourly income. The period comparison uses the preceding span of the same length and the same filters.
- **Spots** and **Classes** rank the selected sessions. The detailed tables, tooltips and charts respond to the filters. **Sessions** opens the matching records. The spot view includes a per-item history, filters, totals, averages and a breakdown of earnings.
- Date presets and calendars use local journal dates. Empty days stay in the series. [Chart buckets](../src/features/grind/tracker/period.ts) use days up to 90 days, Monday-based weeks through 730 days, then months. These boundaries were inferred from public histories. The longer tables display 50 rows at a time.
- Distribution charts use the 10th to 90th percentiles and the middle half of the sample. The consistency and progress views prioritize sessions of at least ten minutes to reduce the effect of short tests. [Statistics](../src/features/grind/tracker/stats.ts) and [progress](../src/features/grind/tracker/journey.ts) document how small samples are handled.
- The [older Summary](http://localhost:5173/grind-tracker/user/summary/old) has class and time views. Use the tool tabs or **More** for the [journal](http://localhost:5173/grind-tracker/user/sessions), [Insights](http://localhost:5173/grind-tracker/insights) and [Discover](http://localhost:5173/grind-tracker/discover). The journal retains the CSV preview, advanced filters, Companion drafts and PNG receipts.

## Agris Fever and loot

The [drop controls](../src/features/grind/tracker/rate.ts) record drop **rate** separately from drop **amount**. Entered quantities are final. Applying a buff never multiplies them again. A new grinding entry starts with the observed 112.5% rate, including a level-one scroll. You can change the base, ecology, family fame, node, additional modifiers and the recorded rate. Use **+** to manage shortcuts and custom bonuses. Existing entries retain a recorded value if the selected effects have changed.

[Pearl Abyss’s item collection guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=391) describes the two scroll levels. The [Agris guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=145) and the [December tracker update](https://garmoth.com/changelog) inform the doubled Agris setting. The site uses the public comparison values of 50% or 100% scroll amount, 300% Agris and 100% coin. [Black Desert Foundry](https://www.blackdesertfoundry.com/item-drop-rate-buff-list/), [server buffs](https://garmoth.com/server-buffs) and [BDO Codex](https://bdocodex.com/us/guildskill/62861/) informed individual values and bonuses outside the regular cap. Some effect names, mutual exclusions and the cap behavior in the private editor are inferred. Enter the observed in-game rate for unusual event combinations.

The [Agris calculator](grind-journal.md#agris-fever-and-loot) in the extended zone guide projects time and spend from independently sourced monster costs. The journal always uses the points entered by the player.
## Prices and market data

[Custom prices](http://localhost:5173/grind-tracker/custom-prices) stores overrides in the selected region. A tax-only change follows future market prices. Use the original [recipe editor](http://localhost:5173/grind-tracker/custom-prices?view=recipes) for a personal estimate or to pause rules. The coin control at a spot lets you compare recorded and current prices without rewriting old sessions.

The [price resolver](../src/features/grind/tracker/economy.ts) uses 997 observed EU unit values, including 165 explicit zeroes and nine expenses. They were recorded on 30 December 2026 at approximately 12:15 UTC. The public custom price and zone controls supplied 72 item formulas and direct tax readings for 410 comparison items. Elsewhere the initial tax setting uses market eligibility and known vendor prices. Confirm the checkbox for unusual event and bound items.

- Personal rules take priority. The resolver handles silver, gold bars, vendor loot, ingredient formulas, marketable items and enhanced variants separately. It checks the grade before applying a market quote. Ordinary and enhanced copies can have different prices.
- The [regional catalog and variant services](market.md) supply current quotes and their timestamps. Newer EU market readings can replace the observation. Other regions use their own market quotes. Fixed vendor values are shared where appropriate. A missing market quote is shown as missing.
- EU formulas retain the observed value until their inputs change. The formula parser uses numerical operations on the configured items. A self-referential consumption cost uses the underlying positive quote. A custom price can alter a dependent estimate. Abbreviated formula inputs and public prices can introduce rounding.
- The values are dated observations of what Garmoth displayed. Its private feed, sampling and refresh schedule could not be established. The local app uses the project's own market service and bundled tables. It needs no Garmoth session or background requests to that site.

## Best Grind Spots

[Best Grind Spots](http://localhost:5173/grind-tracker/best-grind-spots) includes 94 sampled locations. Search, filter by gear or drop, choose a tier and adjust item collection bonuses. Filters and sorting can be shared in the URL. Selecting a zone opens the payout table, weekly dates, source changes and videos. Selecting a drop compares its hourly rate at other locations. The 410 item views supply 1,667 spot and item rates. A missing benchmark stays separate from a measured zero.

**Reproducing the published numbers.** Choose **Use recorded EU prices**. The [calculation](../src/features/grind/tracker/best.ts) preserves the observed trash and silver totals for all three tiers at the eight amount settings (2,256 combinations). The 1,672 underlying contributions are independently rounded. Each zone’s rows are scaled to its headline total before applying new prices. With regular rates the reference case is 100% rate and 100% amount. Changing the amount adjusts trash. Changing the rate scales other drops by `(100 + rate) / 200` where scrolls apply. A personal trash pace is specific to one zone, one amount and Average Tier. Modifying the pace scales the expected quantities.

**Historical dates.** The default intervals vary by zone and can reset after a balance update. For 17–24 and 24–31 December 2026, 167 of 188 individual zone weeks have itemized readings and the other 21 showed **No data available**. The second week was still in progress at capture. An empty week stays empty when you switch tiers. For unmatched dates the app explicitly labels the results as your own history and offers the recorded ranges. Only observed combinations are guaranteed to match at recorded prices. Rate adjustments, weekly high-tier estimates and live regional repricing rely on the displayed breakdown, so they can differ from calculations using unrounded drop quantities.

**Related views.** The [Monster Zone AP Caps table](http://localhost:5173/grind-tracker/monster-ap-caps) uses the [same 105 rows as the Gear Planner](../src/features/gear/comparisonZones.ts). It retains locations without published average loot. The [extended zone guide](http://localhost:5173/grind-tracker/best-grind-spots?view=zones) links independent monster data and Agris costs. Patch links identify the publisher updates. Videos are linked to the submitted source and play only when opened. Class comparisons use the journal and eligible regional reports where the global data is restricted.

## Combat EXP

The [level calculator](http://localhost:5173/grind-tracker/combat-exp) compares 74 zones with 571 monster entries. Use a personal kill rate to replace the observed median. Expand a row to inspect the monster rewards. The [calculation](../src/features/grind/tracker/combat.ts) applies the EXP bonus to each counted monster, clamps the individual result to its percentage of the level requirement, then averages those rewards and multiplies by kills per hour. This order matters when only some enemies hit the cap. Remaining hours divide the experience left at the entered progress by the hourly estimate. Exact requirements were available for 23 levels. Where the requirement is unknown the calculator omits dependent results.

Both the EXP and Best Spots AP and defense filters allow the observed 50-point margin above the selected ceiling. The [manual EXP planner](http://localhost:5173/grind-tracker/combat-exp?view=planner) accepts measured samples, party adjustments and explicit level values. See [independent EXP references](grind-journal.md#publisher-evidence).

## Custom life spots

[Discover](http://localhost:5173/grind-tracker/user/life/discover) contains 714 public templates in nine categories and community posts shared on this server. The five sort orders for the captured templates follow the observed public order. Their hours and usage are dated. The local directory has its own counts. Copying a template creates an independent private location. The creator includes 1,382 distinct item choices and supports pointer, keyboard and touch reordering.

New spots default to private. After two saved sessions, the owner can review a definition and opt in to publishing it. The review limits public fields to the proposed spot definition. Session quantities, character builds and notes stay private. The [older community library](grind-journal.md#discover-custom-spots) also accepts manually prepared suggestions.

## Grind Timer

Open the [timer](http://localhost:5173/grind-timer) from **Archived tools**. Start, pause and resume the stopwatch, choose a reminder, adjust its interval or reorder reminders. Enabling one mid-session aligns it to the ongoing elapsed clock. **Log session** transfers the active time and chosen spot to the editor. Saving a timed entry clears the matching timer. Cancelling leaves the paused run available. A separate Companion draft retains its own loot and original region.

The timer shares a wall-clock anchor across tabs. Notifications require permission. Sound needs a browser gesture. The 19 tone choices play locally synthesized alerts. A suspended device or closed browser can delay or prevent a reminder. See [timer and Companion integration](grind-journal.md#integration-privacy-and-backups).
## Grind League

The [league](http://localhost:5173/grind-tracker/league), [season](http://localhost:5173/grind-tracker/league/season) and [leaderboard](http://localhost:5173/grind-tracker/leaderboard) use explicitly published regional reports. Saving a private run never enters it into a competition. Sign in and review the publication fields. You can independently opt in to sharing eligible loot or collection bonuses. Both options start unchecked. The bonus option shows the recorded drop rate, drop amount when known, Agris and standard buffs. It excludes custom names, presets and their internal IDs. Adjusting either option clears the confirmation. The public profile displays the reports the player shared. A player can withdraw a post independently of the private journal.

Open **Spots** or **Sessions** in a regional player’s full tracker, then choose a location for its read-only session table. Select a date to inspect a report or use **Analytics** to review that location. Time, trash and net silver come from public reports. Item averages use only the subset with a shared breakdown. Missing lists are excluded from that calculation. The buff and Agris filters likewise ignore reports that lack shared bonus data, including when filtering for runs without a bonus. The [public view](../src/features/grind/tracker/sharedSpot.ts) never reads private journal rows, notes, builds or saved prices.

- **Eligibility.** The regional board accepts self-reported combat and life sessions. Credited loot must belong to a listed spot. The [score calculation](../src/features/grind/tracker/competition.ts) uses EU reference values, applies tax where applicable and skips items above 200 million silver per unit. It ignores custom prices, extra silver and expenses. Old reports without a score use a conservative estimate from recognized trash only. A server clock check and field validation do not verify game activity.
- **Calendar.** The observed weekly reset is Thursday at 13:00 UTC. During the next two hours a submission can be assigned to the previous week. The [eight-week schedule](../src/features/grind/rounds.ts) starts from 10 December 2026. A calendar month uses UTC boundaries. There are seven tiers, groups of up to 50, tied ranks, promotion protection, inactivity rules and seasonal resets. Group assignment and movement thresholds are local rules explained in the interface. Garmoth’s private matching service and desktop checks are unavailable.
- **Sample.** When no eligible results are available, the leaderboard identifies the dated **Garmoth sample**. Its week, month and season each contain 50 anonymous public scores. The class replaces the player name. Activity flags there reflect the observation time. No private histories or live presence are reconstructed. Choose the region to see the actual local standings.
- **Older reports.** The [report archive](http://localhost:5173/grind-tracker/league?view=reports) retains the independent quarterly analysis, private rivals, creator filters and PNG cards described in the [journal guide](grind-journal.md#grind-league). Its window and division rules differ from the weekly league.

## Popularity and tier lists

[Class Popularity](http://localhost:5173/grind-tracker/class-popularity) has week and month rankings for 58 class and specialization combinations, plus a 52-week trend through 17 December 2026. The 2,934 nonempty weekly data points come from the public chart tooltips. Missing points stay absent. The chart and gear summaries use different sample sizes. The [journal and regional report view](http://localhost:5173/grind-tracker/class-popularity?view=reports) remains available for comparisons using your own selections.

[Grind Tier Lists](http://localhost:5173/grind-tracker/tier-list) presents eight featured PvE rankings with class artwork, linked videos and brief class notes. The [directory](http://localhost:5173/tier-list) includes 19 observed lists, with search, category, class, age and sort filters. Credits and links identify the authors. Notes are condensed. Switching art styles, local likes and copying a ranking into a draft do not change the original. The [community library](http://localhost:5173/tier-list?view=community) and [your drafts](http://localhost:5173/tier-list?tab=mine) use this site’s own accounts.

## Saves and interoperability

The new screens and the [journal tools](grind-journal.md#integration-privacy-and-backups) share a ledger. Older saves require no migration. The optional `tracker` field stores the location, character and measured session details. A loot line can carry a `dropKey` and an explicit `knownZero` flag. CSV includes optional structured data. Existing IDs are still checked before import. Account backups validate benchmark preferences, prices, pinned session effects, life presets, custom spots, favorites and the independent timer. Back up before replacing a library. A CSV is a private export and can contain names, notes, prices and links.

No Garmoth login, private data sync, game client or external account migration is provided. **Grind Goals**, **App Sessions** and the **Upload** dialog are excluded from this release. The existing [Companion](companion.md), timed drafts and CSV import remain available.

## Reference coverage and verification

The public site was observed in the shared T3 preview browser on 30 December 2026. Signed-out pages, weekly results, visible settings and hover states supplied the data in the [source register](sources/grind-tracker.json). Four signed-in images supplied layout and calculation checks for the summary, recent spot picker, session editor and spot history. These images and account links stay out of the application and comparison package. Test histories, character names and builds used in local screenshots are synthetic. Editing reuses the Add form because a separate authenticated Edit dialog was unavailable.

The [artwork register](sources/tracker-artwork.json) records public icon and portrait addresses from Garmoth and Questlog. [League graphics](sources/tracker-league-art.json) and [tier artwork](sources/tracker-tier-art.json) have separate inventories. Some assets are shared with the Gear Planner. The tracker stores public game artwork locally for offline use. The 14 missing monster portraits use location artwork. Green Weapon has no public item illustration. Personal avatars use class art or initials. The site keeps its own brand and account controls. Third-party rights remain with their owners. Review asset permissions before redistribution.

Run these checks with the project’s supported Node version.

```sh
node scripts/tracker-sources.mjs
npm run typecheck
npm test
npm run build:client
node --test tests/worker/*.test.mjs
node_modules/.bin/playwright test --config tests/desktop/playwright.config.ts
```

The [model tests](../tests/grind-tracker.test.mjs) cover catalog and artwork consistency, rate and amount arithmetic, historical totals, pricing, EXP and restored saves. The [browser tests](../tests/desktop/grind-tracker.spec.ts) exercise desktop and mobile layouts, private entries, filters, account publication, timer transfers, imports and recovery across clean browser contexts. Public samples are dated. Refresh a source table only after rechecking the public readings, then run `node scripts/tracker-sources.mjs --write` and review the register diff.
