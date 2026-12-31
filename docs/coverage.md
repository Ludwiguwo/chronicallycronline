# Public feature map

Use the first column to open ChronicallyCronline with the [local development server](../README.md#run-locally) running. The last column links to the public source pages. The [source list](sources/public-pages.json) includes review dates for all 75 observations. The screenshots are kept privately.

The tables cover 31 primary tools, archived views and supporting pages. Open [Archived tools](http://localhost:5173/tools?view=archive) for all ten retired Grind Tracker entries. Each row describes a workflow you can try and a boundary to keep in mind. The [source register](sources.md) separates direct evidence about Garmoth from the independent data and calculations used here. Signed-in and subscriber parity cannot be verified from these captures.

## Market

[Prices, formulas and upstream endpoints](market.md) · Arsha v2, Pearl Abyss, GrumpyG and player overrides.

| Open a tool | Try this | Coverage limit | Reference |
| --- | --- | --- | --- |
| [Central Market](http://localhost:5173/market) | Search by name or ID in the [item directory](http://localhost:5173/market/directory), open a level, compare orders and history, save a favorite or check registrations. | The upstream cache can lag. History depends on actual samples. The offline directory has no prices or stock. | [Overview](https://garmoth.com/market), [item](https://garmoth.com/market/item/16001/0), [favorites](https://garmoth.com/market/favorites), [queue](https://garmoth.com/market/in-registration-queue), [recents](https://garmoth.com/market/most-recent-items) |
| [Pearl Items](http://localhost:5173/pearl-items) | Rank premium goods by lifetime sales or change over an observed period. | Counter differences cannot identify individual trades. The historical view grows as the market is checked. | [Pearl Items](https://garmoth.com/pearl-items) |
| [Imperial Delivery](http://localhost:5173/imperial-crates) | Compare cooking and alchemy boxes, change mastery and plan purchases against stock. | Community quantities can be excluded. Enter unverified quantities manually or review a screenshot. | [Imperial](https://garmoth.com/imperial-crates) |
| [Market Alerts](http://localhost:5173/market-alerts) | Monitor a price, sale, stock or queue condition. Review the last sale and [set a reminder](market.md#market-notifications). | New matches require fresh regional data. Browser delivery needs an open tab. Optional Discord direct messages need server credentials and a linked account. | [Alerts](https://garmoth.com/market/alerts) |
| [Exchanges Library](http://localhost:5173/exchanges) | Compare direct rewards, conversions and Heating costs using available prices. | The [quantity planner](http://localhost:5173/exchanges?mode=quantities) uses documented recipes and manual prices when quotes are unavailable. | [Exchanges](https://garmoth.com/exchanges) |

## Grinding and life skills

[Journal, zones, experience and league](grind.md) · [Companion and recognition](companion.md) · Publisher zone information, private sessions and voluntary public reports.

| Open a tool | Try this | Coverage limit | Reference |
| --- | --- | --- | --- |
| [Grind Tracker](http://localhost:5173/grind-tracker/user/summary) | Log a run with a Gear Planner build, loot, expenses, effects and a video. Compare dates, sessions and classes. Create life spots, save presets and export CSV or a PNG receipt. | Five activities and 219 locations. The signed-in layouts follow supplied images. Grind Goals, App Sessions and Upload are excluded. | [Journal](https://garmoth.com/grind-tracker/user/summary), [life](https://garmoth.com/grind-tracker/user/life/summary), [zone](https://garmoth.com/grind-tracker/user/spot/208) |
| [Grind League](http://localhost:5173/grind-tracker/league) | Inspect weekly standings, follow a player, review the season or share a result. | Opt-in regional results or a labeled anonymous public snapshot. The local eight-week competition accepts self-reported runs. | [League](https://garmoth.com/grind-tracker/league), [leaderboard](https://garmoth.com/grind-tracker/leaderboard) |
| [Best Grind Spots](http://localhost:5173/grind-tracker/best-grind-spots) | Filter by gear and territory, compare session tiers, check loot prices, [estimate Agris](grind.md#agris-fever-and-loot) and preview your build. | 94 public benchmarks, 410 item views and [105 AP cap rows](http://localhost:5173/grind-tracker/monster-ap-caps). Unrecorded dates can show personal history. | [Spots](https://garmoth.com/grind-tracker/best-grind-spots) |
| [Combat EXP](http://localhost:5173/grind-tracker/combat-exp) | Compare 74 zones, expand monster figures and project remaining time from personal kills or a sampled median. | Recorded requirements and caps cover 23 levels. The extended calculator accepts manual samples. | [EXP](https://garmoth.com/grind-tracker/combat-exp) |
| [Grind Timer](http://localhost:5173/grind-timer) | Time a spot, reorder reminders, choose alert sounds and log the exact elapsed time. | The clock is shared across tabs. Notifications depend on browser scheduling. Separate drafts stay separate. | [Timer](https://garmoth.com/grind-timer) |

## Character planning

[Equipment, effects, skill references and assumptions](gear.md) · Publisher equipment rules, dated class updates, player tooltips and regional prices.

| Open a tool | Try this | Coverage limit | Reference |
| --- | --- | --- | --- |
| [Gear Planner](http://localhost:5173/character/default) | Build combat or Lifeskill gear, compare stats and costs, check caps, plan upgrades and export an image or share a build. | The optimizer is local. Damage estimates use observed scenarios. Market coverage and regional prices vary. | [Gear](https://garmoth.com/character/default), [character](https://garmoth.com/character/default/character-info), [skills](https://garmoth.com/character/default/skill-passives), [treasures](https://garmoth.com/character/default/treasures), [optimizer](https://garmoth.com/character/default/gear-optimizer), [PvE](https://garmoth.com/character/default/compare/pve-damage), [PvP](https://garmoth.com/character/default/compare/pvp-damage), [caps](https://garmoth.com/character/default/pve/caps) |
| [Artifacts & Lightstones](http://localhost:5173/artifacts/combat/lightstone/sets) | Browse combat and life recipes, equip stones and compare active effects. | The builder offers 165 sets. The optional guide view lists 164. Only equipped artifacts activate their sockets. | [Sets](https://garmoth.com/artifacts/combat/lightstone/sets) |
| [Consumable Planner](http://localhost:5173/consumable-planner/user) | Plan food, draughts and buffs for the session, then review cost in Companion. | Actual doses and their cost require player selection. | [Buffs](https://garmoth.com/consumable-planner/user) |
| [Crystal Planner](http://localhost:5173/crystal-planner/user) | Unlock sockets, choose crystals and inspect group or equipment restrictions. | Each Kharazad, Ekleta or Apeiron accessory opens one Dawn socket from left to right. Locked crystals stay saved and inactive. | [Crystals](https://garmoth.com/crystal-planner/user) |
| [Skill Add-ons](http://localhost:5173/skill-addon-planner/user) | Search by class and specialization, assign up to six skills and record effects, tiers and timing. | The picker covers 1,381 rows across 32 classes. The historical search includes 753 names with partial cooldown evidence. | [Add-ons](https://garmoth.com/skill-addon-planner/user) |

## Enhancing

[Rules, tables and known estimates](enhance.md) · Publisher tables, regional quotes, player prices and manual parameters.

| Open a tool | Try this | Coverage limit | Reference |
| --- | --- | --- | --- |
| [Enhancement Workshop](http://localhost:5173/enhancing-simulator/workshop) | Log attempts, archive items, compare results, share selected records and set up an [OBS overlay](http://localhost:5173/enhancing-simulator/workshop/overlay). | Manual records only. Signed-in features use ChronicallyCronline accounts. | [BDO Workshop journal](https://bdoworkshop.com/enhancement-workshop) |
| [Upgrade path](http://localhost:5173/character/default/upgrade-path) | Inspect price, stack, probability, attempts, protection and pity for equipped and projected grades. Edit a grade to reprice the route. | Costs are estimates. Market coverage varies. The [standalone view](http://localhost:5173/enhancing-simulator/costs) still supports workshop items. | [Upgrade](https://garmoth.com/character/default/upgrade-path), [Enhancement](https://bdoworkshop.com/enhancement) |
| [Failstack Cost](http://localhost:5173/enhancing-simulator/failstack-optimizer) | Compare direct exchanges, Origins, event stock and Blackstar attempts up to 520. | The high stack route prices expected rebuilds and sales. It cannot predict an individual outcome. | [FS cost](https://bdoworkshop.com/fs-cost) |
| [Alchemy Stones](http://localhost:5173/enhancing-simulator/alchemy-stones) | Compare growth, essence sources and polishing materials at five stages. | Missing prices give partial totals. Time assumes a steady supply of essence. | [Alchemy stones](https://bdoworkshop.com/alchemy-stones) |
| [Enhancing Simulator](http://localhost:5173/enhancing-simulator) | Roll attempts, keep pieces, plan stacks, compare upgrade methods and share a plan. | Local simulations use modeled rates including some interpolated stages. Inventory is separate from the game. | [Simulator](https://garmoth.com/enhancing-simulator), [failstacks](https://garmoth.com/enhancing-simulator/failstack-optimizer), [Dark Hunger](https://garmoth.com/enhancing-simulator/dark-hunger) |
| [Caphras Calculator](http://localhost:5173/caphras-calculator) | Compare invested and required stones, costs and stat gains. | Table coverage depends on the equipment type and stage. | [Caphras](https://garmoth.com/caphras-calculator) |
| [Cron Stone Cost](http://localhost:5173/cron-stones-cost) | Compare protection costs and budget for purchases. | Unknown requirements and missing prices require input. | [Crons](https://garmoth.com/cron-stones-cost) |
| [AP & DP Brackets](http://localhost:5173/brackets) | Enter displayed stats and find the next combat bonus. | Sheet brackets are only one part of combat damage. | [Brackets](https://garmoth.com/brackets) |
| [Mastery Brackets](http://localhost:5173/mastery-brackets/gathering) | Compare bonuses between mastery values across eight life skills. | Check the selected activity and date of its source table. | [Mastery](https://garmoth.com/mastery-brackets/gathering) |

## Bosses and dailies

[Timing and reporting rules](boss.md) · Region-specific publisher schedules, current time and player reports.

| Open a tool | Try this | Coverage limit | Reference |
| --- | --- | --- | --- |
| [Boss Timer](http://localhost:5173/boss-timer) | Check spawns, set alerts, export a week and review HP or field sightings. | Maintenance can alter schedules. Banner recognition is experimental. Players must verify sightings. | [Timer](https://garmoth.com/boss-timer), [week](https://garmoth.com/boss-timer), [alerts](https://garmoth.com/boss-timer), [custom](https://garmoth.com/boss-timer) |
| [Greater Bosses](http://localhost:5173/greater-world-bosses) | Report a greater variant and inspect previous appearances. | No direct game telemetry or guaranteed spawn prediction. | [Greater bosses](https://garmoth.com/greater-world-bosses) |
| [Golden Pig Tracker](http://localhost:5173/golden-pig-cave-tracker) | Inspect active cave reports, submit an observation and set alerts. | A quiet board can mean no one has reported. | [Golden Pig](https://garmoth.com/golden-pig-cave-tracker) |
| [Server Buffs](http://localhost:5173/server-buffs) | Compare channels, review the Edana ledger and record a ruler. | The history is based on posted reports. Temporary channel bonuses stay separate from saved builds. | [Buffs](https://garmoth.com/server-buffs) |
| [Checklist](http://localhost:5173/checklist) | Create recurring tasks, count attempts and reorder daily or weekly groups. | Completion is manual. Reset times use the selected PC region. | [Checklist](https://garmoth.com/checklist) |

## Classes and looks

[Class roster, publishing and visual tools](looks.md) · Publisher class references, official updates, original models and this site's contributions.

| Open a tool | Try this | Coverage limit | Reference |
| --- | --- | --- | --- |
| [Class Tier Lists](http://localhost:5173/tier-list) | Rank classes or specializations, add notes and export, share or publish a list. | Other sites’ rankings, votes and creator accounts are unavailable. | [Browse](https://garmoth.com/tier-list), [detail](https://garmoth.com/tier-list/netherax-bugcat-endgame-pve), [edit](https://garmoth.com/tier-list/create) |
| [Grind Tier Lists](http://localhost:5173/grind-tracker/tier-list) | Inspect eight featured PvE rankings or use the 19-list directory. Copy a ranking or turn measured results into a draft. | Source lists and likes are dated. Drafts are independent. | [Grind tiers](https://garmoth.com/grind-tracker/tier-list) |
| [Class Popularity](http://localhost:5173/grind-tracker/class-popularity) | Compare weekly and monthly rankings and inspect the 52-week trend for 58 class and specialization combinations. | Charts use dated public samples. Journal and regional comparisons remain separate. | [Classes](https://garmoth.com/grind-tracker/class-popularity) |
| [Patch Notes](http://localhost:5173/patch-notes) | Read official updates and filter indexed changes by class or zone. | Manually indexed changes are selective. Follow the source for full notes. | [Classes](https://garmoth.com/patch-notes), [zones](https://garmoth.com/patch-notes/spots) |
| [Beauty Album](http://localhost:5173/beauty-album/most-popular) | Browse looks, comment, save favorites and swap regions of a compatible preset. | The album uses this community and the local preset format. | [Album](https://garmoth.com/beauty-album/most-popular), [look](https://garmoth.com/beauty-album/preset/1130420) |
| [Dressing Room](http://localhost:5173/dressing-room) | Dress, dye, pose and light a 3D mannequin and save an editable look. | Original models provide a preview. Native game appearance files and precise in-game rendering are unavailable. | [Room](https://garmoth.com/dressing-room), [editor](https://garmoth.com/dressing-room/create?class=sorceress) |

## Site pages and desktop companion

| Open a page | Scope and source | Reference |
| --- | --- | --- |
| [Home](http://localhost:5173/) and [All Tools](http://localhost:5173/tools) | Featured guides, upcoming bosses, quick links, language menu, search, regional shortcuts and an [account poll](http://localhost:5173/tools#community-survey). Desktop is the primary layout. | [Home](https://garmoth.com/), [directory](https://garmoth.com/tools), [languages](https://garmoth.com/), [small viewport](https://garmoth.com/) |
| [Guides](http://localhost:5173/guides) and [editor](http://localhost:5173/guides/write) | Original walkthroughs, a searchable official wiki index, bookmarks, comments and player-authored guides. | [Guides](https://garmoth.com/guides), [article](https://garmoth.com/guides/post/garmoth-coupon-guide) |
| [Coupon Codes](http://localhost:5173/coupons) | Check sources and expiration, copy codes, record claims, suggest a code and use official redemption links. | [Coupons](https://garmoth.com/coupons) |
| [Events](http://localhost:5173/events), [News](http://localhost:5173/news) and [Videos](http://localhost:5173/videos) | [Publisher listings](sources.md#guides-coupons-and-updates) in four languages, calendar export and community video links. The official feed covers NA/EU. | [Events](https://garmoth.com/events), [news](https://garmoth.com/news), [videos](https://garmoth.com/videos) |
| [Companion](http://localhost:5173/app) | [Set up a desktop window](companion.md#desktop-app). Timed activities, [unfinished runs](companion.md#unfinished-runs), [icon uptime](companion.md#buff-and-loot-gauge-uptime), recognition, alerts, [floating widgets and OBS readings](companion.md#second-screen-and-obs). Window selection and capture are explicit. Native game hooks and a separate OS client are outside this web application. | [App](https://garmoth.com/app), [app updates](https://garmoth.com/changelog) |
| [Settings](http://localhost:5173/settings), [Privacy](http://localhost:5173/privacy) and [Data sources](http://localhost:5173/sources) | Site accounts, optional Discord OAuth, local backups, offline download, [desktop diagnostics](companion.md#desktop-diagnostics), sharing controls and [service boundaries](integration.md). | [Settings](https://garmoth.com/settings), [privacy](https://garmoth.com/privacy), [terms](https://garmoth.com/terms-of-service), [Discord data](https://garmoth.com/discord-bot-privacy), [bot permissions](https://garmoth.com/discord-bot-terms) |
| [Public profile](http://localhost:5173/settings?tab=profile) | Choose a profile address, portrait, channel and ordered selection of your published guides, looks, tier lists and spots. Only an explicit publication makes a profile visible. | [Website changes](https://garmoth.com/changelog) |
| [Changelog](http://localhost:5173/changelog) | Implementation notes for ChronicallyCronline. The reference product's public change history helped identify workflows. | [Changelog](https://garmoth.com/changelog) |
