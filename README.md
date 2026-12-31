<img src="assets/icon.svg" width="64" height="64" alt="">

# ChronicallyCronline

[Open the live site](https://chronicallycronline.ludwigzeppin.workers.dev) · [Automatic publishing](docs/cloudflare.md#automatic-publishing) · [Deployment status](https://github.com/Ludwiguwo/chronicallycronline/actions/workflows/production.yml)

A desktop-first Black Desert Online companion built with React, TypeScript, Node.js and SQLite. A new browser starts on **PC Europe**. The header offers ten PC regions. Press **Ctrl K** or **⌘ K** to find a tool, guide or market listing.

[31-tool feature map](docs/coverage.md) · [Source register](docs/sources.md) · [Public reference URLs](docs/sources/public-pages.json) · [Integration guide](docs/integration.md) · [Design](DESIGN.md)

## Run locally

Install **Node.js 22.18 or newer** with npm. Node 24 is the tested runtime. SQLite is included in Node. No external database, API keys or game account are required for local use.

```sh
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). One process serves both Vite and the API. On a Unix-like system, `./cronline dev` also installs dependencies on first use and can find an existing workspace runtime under `.runtime/bin`.

For the built site, run the following and open [http://localhost:4173](http://localhost:4173).

```sh
npm run build
npm start
```

For local development or self-hosting, keep the Node server running. The app uses it for market data, cached item icons, publisher news, account sync, public contributions, shared links, OCR assets and the optional OBS browser source. The build directory alone cannot serve these features.

## What to try

| Workspace | First actions | Details |
| --- | --- | --- |
| [Central Market](http://localhost:5173/market) | Look up Black Stone, inspect bids and history, save a favorite or create an alert. The [item directory](http://localhost:5173/market/directory) also works without regional quotes. Check Pearl activity, Imperial Delivery and exchanges. | [Market data and formulas](docs/market.md) |
| [Grind Tracker](http://localhost:5173/grind-tracker/user/summary) | Log Grinding and Lifeskill sessions, compare [94 zones](http://localhost:5173/grind-tracker/best-grind-spots) and inspect loot. Find previous activities and tools in the [archive](http://localhost:5173/tools?view=archive). | [Tracker guide](docs/grind.md) · [Data sources](docs/sources/grind-tracker.json) |
| [Gear Planner](http://localhost:5173/character/default) | Equip gear, price your [upgrade path](http://localhost:5173/character/default/upgrade-path), rank [silver per AP](http://localhost:5173/character/default/gear-optimizer) and optimize for a high-end grind spot. The bottom menu contains comparisons and brackets. | [Equipment and calculations](docs/gear.md) |
| [Enhancing](http://localhost:5173/enhancing-simulator/workshop) | Log real attempts, [review item costs](http://localhost:5173/enhancing-simulator/costs), simulate rolls, build failstacks and compare alchemy stone materials. | [Rates and evidence](docs/enhance.md) |
| [Boss Timer](http://localhost:5173/boss-timer) | Pick bosses, export a calendar, set alerts, review community reports and track recurring tasks. | [Schedules and report windows](docs/boss.md) |
| [Classes and looks](http://localhost:5173/dressing-room) | Style a 3D character, publish a look, rank classes or read class and zone patches. | [Dressing room and tier lists](docs/looks.md) |
| [Guides](http://localhost:5173/guides) | Read and bookmark a guide, search the official wiki index, or draft a community walkthrough. Check the [coupon list](http://localhost:5173/coupons) and [event calendar](http://localhost:5173/events). | [Editorial sources](docs/sources.md#guides-coupons-and-updates) |
| [Companion](http://localhost:5173/app) | Pick an activity, start the shared timer, review loot and buff expenses, set drop alerts, [save a run for later](docs/companion.md#unfinished-runs) or arrange an overlay for a second monitor. | [Desktop companion](docs/companion.md) |

## Language and offline use

In **Settings → Preferences**, choose a site accent or enter a custom color. Dark selections are lightened to maintain readable text. **Keep screen awake** optionally requests a browser wake lock during an active, visible session.

The language menu beside the timer bar has 13 choices. It changes navigation, tool names, search, homepage labels and Central Market names. Item search also accepts English names and numeric IDs. It leaves the market region and the separate language for official news, events and video listings unchanged. Calculators, the site’s original guides and screenshot recognition use English.

Choose **Desktop app** in [Companion](http://localhost:5173/app#window-mirror) or [Settings → Account & data](http://localhost:5173/settings) to [set up a separate browser window](docs/companion.md#desktop-app). An installed app starts in Companion by default. Choose a different start page on this device at any time.

With the **production build** running, use **Settings → Account & data → Download tools** to keep the application and its public reference tables available on this device. A cold start offline opens a guest workspace. The [item directory](docs/market.md#item-directory) includes 12,693 English item names, IDs, categories and grades. Translated item labels and item icons need a connection. Reconnect for account records, community features, market and news requests, OCR and shared links. Remove the download in the same section.

[Desktop diagnostics](http://localhost:5173/settings?tab=diagnostics) checks whether the browser supports window capture, alerts, clipboard, offline storage and overlay features. The optional English reader test uses a generated image. [See what goes in the report](docs/companion.md#desktop-diagnostics).

## Returning from the previous site

On the same browser and production origin, open [Settings → Account & data](https://chronicallycronline.ludwigzeppin.workers.dev/settings?tab=account). **Previous site** appears when earlier saves or sample receipts are present. Download the old JSON separately or withdraw an anonymous sample with its original receipt. Old records use a different format and stay on this device. They are never automatically synced into an account.

## Saves and privacy

Guest progress stays in this browser. Use **Settings → Account & data** to export or review a backup. A local site account can synchronize progress across devices. If edits overlap, open **Settings → Account & data → Review changes** to compare and download both copies. Linked session entries sync together. Use a unique site password. Never enter your game password.

Use [Settings → Public profile](http://localhost:5173/settings?tab=profile) to choose a unique address and feature up to 12 of your published guides, looks, tier lists or custom spots. Review the page before publishing. Unpublishing the profile releases its address and leaves the posts intact.

Shares create public snapshots accessible by link. Save the original separately. Use **Settings → Sharing & posts** to revoke links or remove contributions. A guest needs the original ownership cookie to revoke a link. Imported and downloaded copies remain with their recipients. Account backups exclude credentials and publishing permissions. The [community poll](http://localhost:5173/tools#community-survey) shows aggregate totals. Signed-in players can change or withdraw their own answers.

Window reading, notifications, publishing and streaming require explicit action. Desktop notifications need an open tab and browser permission. [Market alerts](docs/market.md#market-notifications) can repeat a recorded match at a chosen time. Optional Discord delivery requires separate server configuration and explicit consent per PC region. A browser can throttle timers. Picture-in-Picture and screen sharing depend on support and usually require HTTPS or localhost. The regular compact window and file reader work without a screen-share grant. Alert clips stay in this browser’s IndexedDB and are excluded from backups. Screenshots used to position widgets are temporary. An OBS link lets its holder read every metric selected when sharing began, including when a single widget is displayed.

## Configuration and hosting

An optional untracked `.env` follows [.env.example](.env.example). Existing process environment variables take precedence.

| Name | Use |
| --- | --- |
| `HOST`, `PORT` | Defaults are loopback and 5173 in development or 4173 in production. |
| `DATA_DIR` | Private, writable persistent storage. Defaults to `.data`. Contains `cronline.sqlite`, its WAL and the item icon cache. Keep outside served directories. |
| `PUBLIC_ORIGIN` | Public origin with protocol and host, such as `https://companion.example.org`. HTTPS enables secure session cookies. |
| `TRUST_PROXY` | Set to `1` only behind one trusted reverse proxy with direct access to the Node process restricted. |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Optional sign-in. Set both with `PUBLIC_ORIGIN` and register `/api/auth/discord/return` on that exact origin as a redirect. Keep the secret on the server. |
| `DISCORD_MARKET_BOT_TOKEN` | Optional [market direct messages](docs/market.md#market-notifications) for Discord accounts. Requires the OAuth settings and a strict HTTPS origin without a trailing slash. Leave empty to disable. |

When self-hosting, run one Node process with a persistent local volume. Use a TLS reverse proxy for public traffic and forward the host and protocol. Use SQLite’s online backup facility, or stop the process before copying the database and associated files. Verify a restore before relying on backups. Broadcasts, rate limits and some response caches are process-local. Review community moderation, privacy, retention, third-party terms and the [Pearl Abyss fan content policy](https://www.naeu.playblackdesert.com/en-US/Policy?policyNo=84) before deployment. Keep `docs/reference` private and outside the public web root. For Cloudflare, follow the [Worker release guide](docs/cloudflare.md).

## Verify

```sh
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:desktop
```

The Node suite exercises the API, imports, catalogs, scheduling, probabilities, financial calculations and public source URLs. Desktop tests build the application and start a temporary server at `127.0.0.1:4289`. They use isolated SQLite storage, synthetic test records and saved data for repeatability. They exercise keyboard navigation, account boundaries, public links and a range of player workflows at desktop sizes from 1280 × 800 to 1920 × 1080. Set `CHROMIUM_EXECUTABLE_PATH` to use an existing compatible Chromium binary.

[Health](http://localhost:5173/api/health) checks that the process is up. [Data sources](http://localhost:5173/sources) shows the current region’s market and news retrieval status. A successful health response says nothing about upstream freshness.

## Scope

This unofficial noncommercial fan project implements the public tool categories independently. Garmoth’s account database, paid services, native game integration, private formulas and historical player data are unavailable. Published tables are incomplete. Check dates, source labels and manual fields before using a projection. The community boards start empty. Navigation and item labels are localized. Official NA/EU publisher feeds are available in English, German, French and Spanish. Seven PC markets have dated fallback catalogs. JP, TW and MENA depend on upstream availability for prices. The item directory, Imperial quantities and [exchange planner](http://localhost:5173/exchanges?mode=quantities) can work without a quote. The [source register](docs/sources.md) explains the differences in detail.

Black Desert Online and its game artwork belong to Pearl Abyss. ChronicallyCronline is unaffiliated with Pearl Abyss and Garmoth. See [artwork and credits](docs/sources.md#artwork-and-credits).
