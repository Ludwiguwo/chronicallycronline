<img src="assets/icon.svg" width="56" alt="Chronically Cronline">

# Chronically Cronline

Today and 18 tools for Black Desert Online on PC and console. See the next
boss, choose activities before reset, value a grind and compare upgrades.
Press `Ctrl+K` or `Cmd+K` to search by task. On a phone, choose **Tools**
from the bottom bar. The star next to a tool title pins it for quick access.

[Existing live site](https://chronicallycronline.ludwigzeppin.workers.dev) ·
[Product plan and benchmarks](ROADMAP.md)

## Tools and data coverage

Each tool has a bookmarkable hash route. For example, open
`http://localhost:5173/#/market?id=721003` for Caphras Stone. These links
select a tool or item. Your saved character data stays in your browser.

| Routes | What you can do | Reference and limits |
| --- | --- | --- |
| `#/home`, `#/bosses`, `#/tasks`, `#/weekly` | Browse a local week or day, filter encounters and track daily and weekly activities together. The weekly link filters the same checklist. Use **Customize** to add counters, hide or restore activities and find one-time goals. | [Schedule and reset sources](src/calendar/SOURCES.md). NA/EU PC has 93 selectable activities on Dec 19, including 14 limited-time choices. Other regions have personal reminders. Console schedules are partial. Check maintenance dates. |
| `#/events` | Search by reward, track a deadline on Today, hide or restore an event and check the official notice. | [Event sources](src/events/SOURCES.md). Selected NA/EU PC gameplay events from publisher announcements, plus regional links for other servers. The offline list continues to age by UTC. |
| `#/outfits`, `#/crons` | Rank outfit boxes, switch buying strategy, filter by tier or name, copy the name, inspect the order book, snapshots, price history and recent sales. Preview whole sets, vendor top-ups and savings. | [Verified yields and exceptions](docs/extraction-data.md). Check uncertain pieces before comparing. |
| `#/market`, `#/tax` | Browse categories and favorites by region or search by name or ID. Inspect tiers, stock, price history and demand. Choose a listing directly in Tax to calculate proceeds, target price and break-even. | [Arsha and tax details](src/market/SOURCES.md). Supply scenarios carry uncertainty. Matching can be random. Watch thresholds refresh on visits. The site cannot place an order. |
| `#/spots`, `#/grind` | Search 114 zones by loot or gear. Change scrolls and buffs, compare expected drops, then log actual time, counts and supplies. Track a silver goal. | [Loot coverage](docs/monster-drops.md). 84 zone projections use item counts. 89 separate historical benchmarks have different samples. Four reworks omit old forecasts. Unmeasured yields and missing prices stay unknown. |
| `#/gear` | Edit 18 slots, compare builds and find the lowest priced route among eligible upgrades for a bracket or chosen zone. Check class, level, reforms, rewards and funding before applying. | [Equipment data](docs/equipment-data.md) and [upgrade comparison](docs/gear-decisions.md). 4,142 items across 32 classes. Some effects and unlisted costs need manual inputs. |
| `#/enhance`, `#/crons`, `#/caphras` | Select equipment and target, enter stacks and pity, compare expected attempts, maximum protection and purchase costs, then return an estimate to Gear. Price Caphras after progress and inventory. | [Odds and protection](docs/enhancement-decisions.md). 8,233 steps list Cron costs. Missing mechanics and material costs limit estimates. [Manual calculators and Caphras](src/enhance/SOURCES.md) remain available. |
| `#/recipes`, `#/imperial` | Scale 43 cooking, alchemy and processing recipes or enter a custom batch. Compare production with buying, apply inventory to a shopping list and evaluate 25 box options. | [Recipes and delivery](src/craft/SOURCES.md). Check yields, mastery, stock and editable prices. Cooking and alchemy use separate allowances. |
| `#/workers`, `#/horses`, `#/barter`, `#/energy` | Compare daily worker income per contribution point, estimate training time and horse proceeds, reorder island stops to check cargo and parley, and time energy recovery. | [Life skill assumptions](src/life/SOURCES.md). Player-entered cycles and sailing legs. No automatic pathfinding or game-client access. |

Reference tables were checked on 19 December 2026. Individual source notes
identify the region, assumptions and editable fields. Check for server-specific
patch differences before spending silver. Update the linked tables and
boundary tests together when the game changes.

### Connected workflows

- Pick a slot in Gear or enter sheet totals. Search by common shorthand
  such as `NOV sov`, `pen BS`, `Eklete`, `TET debo` or `disto`.
  Selecting a match with an explicit tier preselects that level.
  Open compatible zones, search for a drop and choose **Log**. Enter hours, minutes or both.
  Count the named trash item and drops. Choose the supplies you used or
  recall a preset. Check the receipt for loot, costs, net silver and silver
  per hour before saving. Today shows the draft and saved results.
  Published PC benchmarks stay separate.
- Open a specific armor tier from Gear. You can browse other items and
  jump back to the requested listing. Review its regional base price before
  applying it. Changing a quoted piece pauses the budget until you reprice
  it or mark it owned. Compare available silver and hours, then propose
  a grind goal. A new log can use the gear budget as its opening balance.
  An unconfirmed proposal expires on a draft change. A goal you already
  accepted stays in the log.
- Track Morning Light Boss Token exchanges separately from the next
  encounter. One token buys one Ember up to four times a week or eight
  Crystals up to eight times. The schedule, checklist and Today share
  progress. Thursday and Sunday activities reset independently. No
  game account is connected and the site cannot claim an in-game reward.
- On NA/EU PC, check off Grim Reaper's Trial each day from December 18
  through January 13 UTC. The seal exchange keeps its own progress.
  **Customize** also lists unverified notices for review when available.
- Open a set from Outfits or Market, or preview a ranked quote in Crons.
  Confirm pieces or an in-game yield for uncertain boxes. Adjust the target
  and owned Crons to see the cheapest mix and savings before saving. For
  3,670 stones, three 993-stone sets at 2.17B and 691 vendor stones at 3M
  cost 8.583B, saving 2.427B. The [replacement rate](src/enhance/SOURCES.md)
  can be applied to Enhancement. The silver goal uses the whole purchase
  cost and keeps the existing balance and earnings.
- **Best match** puts exact names first, so searching for Deboreka Ring
  shows it above Deboreka Earring. Choose **Highest price** or click a
  column heading to sort all matches by name, stock, trades or base price.
  Click again to reverse the order. On a listing, choose a bid and
  quantity to see how much stock you could buy now. Recent trades for
  that regional tier inform the estimate for the rest. At a contested
  price cap, demand turnover cannot predict your individual wait.
- In Tax, **Choose item** applies a single fresh listing immediately.
  For multiple tiers, choose the price for the exact enhancement level.
  You can still edit the price or restore the quote.
- Select a market item and enhancement listing. **Add to grind loot** proposes
  the chosen quantity at its after-tax price using your saved bonuses.
  The log fetches regional prices for recognized listings and rounds down per
  item. For other drops, enter a known net value or calculate it from the
  sale price. The average rate uses total net divided by total entered hours.
- Plan a batch, enter stock and overrides, then compare imperial delivery.
  Owned materials reduce purchases but keep their value in full production
  cost. A missing price is different from an explicit zero.

### Grind drafts and local files

The web log uses an entered duration. Old Start links select a destination
without starting a clock. When a previous version left a running timer,
confirm the time already recorded or enter the full duration. Time spent
away is never inferred. Saved runs and older backups keep their prices.
The log preserves recorded seconds and milliseconds unless you explicitly
drop them or choose a new duration shortcut.

In Spots, compare the **Reference**, **My runs** and **Community** sources.
The [forecast model](docs/drop-forecasts.md) treats chance and extra junk
separately. Pick buffs or enter a total drop rate (0-500% in half points)
and drop amount (0-350% in whole points). Each typed total replaces its
calculated bonus, including when you enter zero. Clear either field to
use its buffs again. The log shows all zone drops by default, with
primary trash first. Other drops sort by expected units
per hour times net unit price before rounding. Your actual quantities
never come from a forecast. Logging a selected plan carries its buffs
into an empty draft. A paid tent tier creates one matching expense.

A blank log starts with supplies off. Pick common items directly or open
the catalog and use **Find supplies** across all groups. The log estimates
timed uses from the run length. Change the count if a buff was already
active. Historical potion charges stay on their original runs. Save up to three
setups per region or choose **Use last**. Each recall resets counts for
the new run and requests regional prices, keeping personal price overrides.
See [supply data and assumptions](docs/grind-supplies.md).

Missing prices or counts leave a partial receipt. You can save offline
and use **Edit run** in history to fill the gap. Changing the duration
updates automatic counts at the saved prices. **Other loot and expenses**
keeps any older flat expense. Enter only costs outside the supply list there.

Optionally, open **Import loot** in the log and choose a reviewed
[companion export](docs/loot-companion.md). The web app reads a local
UTF-8 JSON file up to 32 KiB. It checks the PC region, built-in spot,
duration and counts. Check the preview before replacing a draft. The
file supplies no prices or consumables. Market requests use only known item
IDs and the region. Apply a preset if needed, review the receipt and use
**Save session**. Opening the file never appends history.

### Storage, regions and backup

The region selector covers EU, NA, SEA, KR, RU, SA and TH on PC, plus EU and
NA console. Tasks, events, energy recovery, runs, quotes and plans use
separate regional keys. Theme, region, adventurer name, favorites and standard
tax bonuses are shared preferences. The app reads the previous region and
theme keys on first use.

Personal data lives in browser local storage under `cc.v1.`. No account is
required. Use the settings button to export a JSON backup before changing
browser, origin or device. Import validates the file before confirmation,
replaces only the included records and keeps other records. A record can
contain an entire list. If the browser blocks writes or runs out of space,
changes stay in the current tab and a warning appears. Export before closing.
Treat the backup as private. It contains names, notes and financial plans.
The server stores public market observations separately. Market queries use
the local API and item images can load from the Pearl Abyss trade CDN.

### Optional community estimates

Saving a run is local. After saving a new session, choose **Review anonymous
sample** to see its zone, market region, rounded minutes, drop bonuses,
trash and counted base items. Only **Share this one sample** sends those
measurements, the rules version and a random removal key. There is no
background sharing. Names, notes, prices, builds and play timestamps stay
out of the payload. A sample is a run. One person can share several runs.
Manual amounts outside the pool's 38 supported totals stay local.

**Manage shared samples** lets you withdraw a contribution from the active
pool on the same browser. Removal keys live separately under `cc.removal.v1.`
and stay out of profile exports. Withdraw before clearing site data.
Deleting a local run leaves a shared sample in place. [D1 recovery
history](https://developers.cloudflare.com/d1/reference/time-travel/) can
retain earlier database states for seven or thirty days, depending on plan.
The latest 4,096 distinct withdrawal key digests block delayed uploads until eviction.
See the [sampling, retention and privacy limits](docs/drop-forecasts.md).

### Event and market services

Both backends support `GET /api/events?region=eu`. A supported response
includes the regional code and a dated bulletin, or a null bulletin when
the upstream service is unavailable. The client also carries a reviewed
list. Other valid regions return `supported: false`. Invalid or repeated
regions return HTTP 400. See the [refresh procedure](src/events/SOURCES.md).

Express and the Worker share the market and community endpoints.

```bash
curl 'http://127.0.0.1:3001/api/health'
curl 'http://127.0.0.1:3001/api/market?region=eu&q=caphras'
curl 'http://127.0.0.1:3001/api/market?region=eu&id=10010&sid=20'
curl 'http://127.0.0.1:3001/api/market?region=eu&ids=721003,16001'
curl 'http://127.0.0.1:3001/api/market?region=eu&grind=prices'
curl 'http://127.0.0.1:3001/api/grind-pool?region=eu'
```

Arsha v2 can cache data for 30 minutes. The market API uses bounded per-process
or per-isolate caches. Dated fallback results are marked stale. A failed
lookup with no usable observation returns 502. An unavailable listing can
still carry other valid choices for the same item. Order and history data
stay unavailable until the selected listing matches.

The outfit service exposes `GET /api/regions`, `GET /api/outfits?region=eu`,
`GET /api/outfits/21021?region=eu&refresh=1`, `GET /api/feed?region=eu` and
`POST /api/sync?region=eu`. A cold region populates in the background. The
poller indexes Pearl apparel and prioritizes order checks for premium sets,
recent sales and stock. A missing book leaves competition unknown. The
ranking assumes random allocation among competing maximum bids, giving one
new order a modeled chance of `1 / (N + 1)` per listing with N competing
orders. The steady strategy accounts for multi-day volume and queue depth.
The short strategy emphasizes recent activity. Early estimates blend into
observed trade rates as snapshots accumulate. Actual fills can differ.

## Local development

Use Node.js 24 and npm. The Express service uses the built-in `node:sqlite`
module. Start both Vite and Express from the project root.

```bash
npm ci
npm run dev
```

- Frontend at `http://localhost:5173`, with `/api` proxied to Express
- Backend at `http://127.0.0.1:3001`, with local history in `data/bdocrons.sqlite`
- Use `npm install` when intentionally updating the lockfile.
- Express starts with EU and previously synced regions, then polls active
  regions about every five minutes. Other tools can open during sync.

### Moving to Windows

Install Git and Node.js 24. In Command Prompt, run

```bat
git clone https://github.com/Ludwiguwo/chronicallycronline.git
cd chronicallycronline
npm ci
npm run dev
```

For the optional desktop reader, open another Command Prompt at the
repository root. Run `cd companion`, `npm ci`, `npm test` and `npm start`.
See `companion/README.md` before use. Native Windows capture is unverified.
Export a [private browser backup](#storage-regions-and-backup) before
switching machines. [Withdrawal keys](#optional-community-estimates) stay
in the original browser.

Gear has 18 editable slots. The PC equipment wheel has 15 outer slots
and the Alchemy stone alone at the center. Edit the Lightstone set and
Crystal preset outside the wheel. The Adventurer’s Tome appears as a
static reference. See the [Pearl Abyss slot reference](https://s1.pearlcdn.com/NAEU/Upload/WIKI/eab4fcf4e5820230309101758700.png)
and [equipment update](https://www.sa.playblackdesert.com/pt-BR/News/Notice/Detail?groupContentNo=8594).

### Verification and production build

```bash
npm run typecheck
npm test
npm run build
git diff --check
npm start
```

Type checking covers the React client, Node server and Cloudflare Worker.
Tests run with Node's test runner through `tsx`. The built Express service
serves `dist/` on the API port. Keep the `migrations/` directory beside
`dist-server/` for the shared SQLite schema. Vite loads tool screens on demand.
The interface uses Inter and Source Serif 4 from Fontsource and Lucide for
controls. [Artwork sources and usage](docs/artwork.md) lists the official
Black Desert backgrounds, boss portraits and in-game icons, with their
source URLs and fallback behavior.
See [integration checks](VALIDATION.md) for the browser and API scenarios,
observations and coverage limits.

### Cloudflare Workers and D1

- Worker `chronicallycronline` at [workers.dev](https://chronicallycronline.ludwigzeppin.workers.dev)
- D1 database `bdocrons-db` with migrations in `migrations/`
- Cron schedule `*/5 * * * *` selects the stalest active region each tick.
  The Worker also starts a refresh on visits to cold or stale regions.
  Each region's interval depends on activity and upstream availability.

Run against local D1 with Wrangler.

```bash
npm run cf:migrate:local
npm run cf:dev
```

For an authorized release, the deployment command builds the frontend,
applies remote D1 migrations and publishes the Worker.

```bash
npm run deploy
```

To auto-deploy every push to `main` via Cloudflare Workers Builds:

1. Open **Cloudflare Dashboard → Workers & Pages → `chronicallycronline` → Settings → Build**
2. Connect `Ludwiguwo/chronicallycronline` (`main` branch)
3. Set **Build command:** `npm run build:client` and **Deploy command:** `npx wrangler d1 migrations apply bdocrons-db --remote -y && npx wrangler deploy`
