# Calendar data

Checked 19 December 2026. These are recurring schedules, subject to patch changes, maintenance and special events. They do not indicate whether a boss is alive. Review the following tables and update `timetables.ts` when a schedule changes.

- [Pearl Abyss NA/EU schedule](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=482) is published as region-specific images. The working transcription comes from [SenseOS](https://senseos.gg/wiki/black-desert/boss-timer/), checked against BDO Atlas [EU](https://bdoatlas.com/boss-timer/eu/) and [NA](https://bdoatlas.com/boss-timer/na/). Regular slots use Europe/Berlin and America/Los_Angeles civil time. The browser's timezone database handles seasonal changes. A repeated hour uses the earlier instant and a skipped hour moves forward by the gap. Temporary maintenance-week exceptions are excluded. [Rawr-Rawr](https://garmoth.com/guides/post/rawr-rawr-world-boss) uses 17:00 UTC EU and 00:00 UTC NA, independent of DST. Excluded Black Shadow following the [Garmoth changelog](https://garmoth.com/changelog/).
- BDO Atlas regional tables for [SEA/TH](https://bdoatlas.com/boss-timer/asia/), [KR](https://bdoatlas.com/boss-timer/kr/), [SA](https://bdoatlas.com/boss-timer/sa/), [console EU](https://bdoatlas.com/boss-timer/console-eu/) and [console NA](https://bdoatlas.com/boss-timer/console-na/). Console coverage is partial, excluding Garmoth, Vell and Rawr-Rawr. [RPGdon](https://rpgdon.com/games/black-desert/boss-timer/) supplies the Moscow-time RU table.
- Rawr-Rawr regional updates from Pearl Abyss for [SEA and Thailand](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=19985), [Korea](https://www.kr.playblackdesert.com/ko-KR/News/Detail?countryType=ko-KR&groupContentNo=16379), [South America](https://www.sa.playblackdesert.com/Pt-BR/News/Detail?countryType=Pt-BR&groupContentNo=8786) and [Russia](https://www.ru.playblackdesert.com/News/Notice/Detail?boardNo=13123).
- [NA/EU quest reset times](https://senseos.gg/guides/black-desert/bdo-maintenance-and-resets/) use midnight UTC and Thursday midnight UTC. The personal checklist follows these boundaries for NA/EU PC and console. Elsewhere it assumes midnight and Thursday midnight on each schedule's fixed server clock (SEA/TH UTC+8, KR UTC+9, RU UTC+3, SA UTC-3). These are reminder defaults, not verified per-activity limits. [SA seasonal quests](https://www.sa.playblackdesert.com/pt-br/Wiki?wikiNo=225) and [RU Garmoth rewards](https://www.ru.playblackdesert.com/Wiki/Default?wikiNo=172) document Thursday boundaries.
- The estimated in-game clock uses the [bdo-clock](https://npm.io/package/bdo-clock) dawn reference and [BDOGT](https://bdogt.com/timers) day/night durations. All countdowns depend on the device clock.

## Limited-time schedule

NA/EU PC only. The [17 December Pearl Abyss bulletin](https://store.steampowered.com/news/app/582660/view/1852363463733220)
and [Holiday Spirit in Velia](https://www.naeu.playblackdesert.com/en-US/News/Detail?groupContentNo=10986)
give EU 07:30, 16:30 and 21:30 UTC and NA 08:30, 15:30 and 21:45 Pacific.
The promotion stays in PST. Sunday's late NA spawn is Monday 05:45 UTC,
00:45 New York and 06:45 Vienna. `timedEvents` translates the publisher
schedule to UTC slots. The week and Today query the same grouped instants.
Every browser date is computed from the instant before grouping. The clock
in a repeated hour can show the same time twice. Open a slot for its UTC offset.

The publisher specifies after 17 December maintenance until before 31 December
maintenance. We estimate the bounds as 13:00 and 09:00 UTC respectively, using
the [normal winter slot](https://senseos.gg/guides/black-desert/bdo-maintenance-and-resets/).
This includes the provisional NA 05:45 and EU 07:30 UTC on 31 December.
Check that week's notice and update the window if maintenance moves. The
cake quest expires separately after 30 December 23:59 UTC and renews on
Thursday at 00:00 UTC. No boss entry implies a quest completion.

## Checklist coverage

Rechecked 19 December 2026. NA/EU PC has 93 selectable rows including
personal routines and 14 event tasks. There are 37 daily, 51 weekly and
5 one-time goals. Progress comes only from the player, stored per region.
Console and other PC regions retain their six reminder defaults, custom
tasks and clocks without assuming NA/EU PC eligibility. This is a selection
of activities. Individual account eligibility and other quests remain manual.

Use the sources on each row in `catalog.ts` to recheck changed objectives.

- [Garmoth](https://senseos.gg/guides/black-desert/bdo-world-bosses/)
  gives three weekly bundles. [Rawr-Rawr](https://garmoth.com/guides/post/rawr-rawr-world-boss)
  has a weekly quest for its box. The optional reminder uses Thursday
  00:00 UTC as an assumption because the update did not confirm the hour.
- [Morning Light](https://garmoth.com/guides/post/loml-world-bosses/)
  moved former quest rewards to drops. The older reset reference still
  mentions regional quests. The [December 2025 exchange table](https://www.kr.playblackdesert.com/ko-KR/News/Detail?countryType=ko-KR&groupContentNo=14989)
  gives one Ember or eight Primordial Crystals for one shared token.
  The [6 August 2026 patch](https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=19666)
  raised the Crystal limit from four to eight trades per week (64 Crystals).
  The Ember limit remains four. Also checked the [SA patch](https://www.sa.playblackdesert.com/pt-BR/News/Detail?groupContentNo=8394).
  These publisher updates take precedence over the older four-trade
  figure still shown in [BDFoundry's exchange table](https://www.blackdesertfoundry.com/world-bosses-loml-guide/).
  A saved 4/4 becomes 4/8 until reset. Dark Bonghwang can replace
  Sangoon, Uturi, Bulgasal or Golden Pig King at their scheduled time
  and location. There is no separate spawn to count down. The unlimited
  gold exchange has no counter. Thursday 00:00 UTC is assumed for exchanges.
  Existing pig, sangoon, bulgasal and uturi rows remain in backups as
  inactive history. They cannot establish how many tokens were traded.
- [Throne of Edana](https://www.blackdesertfoundry.com/edania-weekly-bosses-guide/)
  tracks one eligible PvE boss quest across castles per Thursday week.
  See the [Inner Edania changes](https://www.blackdesertfoundry.com/global-lab-updates-11th-september-2026/).
  [Donghae and Hwanghae](https://senseos.gg/guides/black-desert/bdo-black-shrine/)
  have independent five-clear budgets per Family. Log only successful
  clears consuming attempts. Use Sunday server midnight interpreted as
  [00:00 UTC](https://www.blackdesertfoundry.com/black-shrine-party-guide/).
  [Altar of Blood](https://www.sa.playblackdesert.com/Pt-BR/Wiki?wikiNo=435)
  pays for the best stage. Entries are unlimited.
- Each [Outer](https://www.blackdesertfoundry.com/edania-monster-zones-guide/)
  and [Inner](https://www.blackdesertfoundry.com/edania-inner-monster-zones-guide/)
  Edania zone quest has an independent weekly completion. Both tables
  confirm five eligible quests each, with Thursday 00:00 UTC renewal.
  Each row links to the current BDO Database quest and its list of qualifying
  For the Throne quests. For example, [Purify Zephyros](https://bdodb.wiki/quests/weekly-purify-zephyros)
  accepts Tenebraum, Zephyros or any of four Inner Thrones.
  [Distortion in Voidekaia](https://bdodb.wiki/quests/weekly-distortion-in-voidekaia)
  requires Aresion. Mark the zone only when its kill quest is complete.
  This does not mark the separate weekly Throne boss quest. Eligibility
  is checked by the player. The link to the grind tool uses its saved
  Zephyrus Castle spelling.
- [Pearl Abyss's 17 December patch](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
  and [Garmoth's HYPERBOOST notes](https://garmoth.com/guides/post/hyperboost-olvia-academy-changes)
  distinguish Cliff's reward after Emma Bartali's Journal from four successive
  2,000-monster quests. Track one step at a time starting at I. Each completion
  unlocks the following step on the next Thursday at 00:00 UTC for NA/EU.
  A stored steps field persists through missed weeks. IV finishes the series.
  Cliff's two Distorted Black Stones of Origin guarantee II to III or heat
  individually into 1,000 Crons. The Silent Crystal protects III to IV.
- [Olvia Academy Class 5](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
  has a separate weekly quest acceptance window. The [global PC schedule](https://www.blackdesertfoundry.com/global-lab-updates-12th-december-2026/)
  agrees on 17 December 2026 after maintenance (estimated 13:00 UTC)
  through 30 June 2027 at 23:59 UTC. Both opt-in rows disappear on
  1 July at 00:00 UTC. Only enrolled students can participate before
  graduating. See [Pearl Abyss section 7](https://www.sa.playblackdesert.com/PT-BR/Wiki?wikiNo=482)
  and [Foundry's weekly table](https://www.blackdesertfoundry.com/olvia-academy-guide/).
  Count up to three bulletin board completions each Thursday week starting
  at 00:00 UTC. Players check unfinished assignments in game because
  each one uses a slot after reset. Cliff's one separate weekly requires
  A Faint Presence under the December patch. The 100-kill update applies
  only to the similarly named Combat Course quest.
- [Liana's rank tables](https://grumpygreen.cricket/liana/) give one
  assigned objective each for cooking and alchemy. Preserve the existing
  vinegar and reagent row IDs across ranks. Checked the [Guru delivery](https://bdodb.wiki/quests/daily-cooking-striving-towards-imperial-delivery-variant-6)
  and [Master+ oil](https://bdodb.wiki/quests/daily-alchemy-striving-towards-imperial-delivery-variant-12)
  records and the other cooking and alchemy variants. Search includes
  the objectives under each rank.
- [Serendia Elvia](https://www.blackdesertfoundry.com/elvias-realm-hadum-server-guide/)
  and [Calpheon Elvia](https://www.blackdesertfoundry.com/calpheon-elvias-realm-guide/)
  have a selection of one level 60+ PvE daily per zone. The former needs
  Obsidian Ashes. [Red Battlefield](https://www.blackdesertfoundry.com/red-battlefield-guide/)
  uses the current weekly token exchanges and an optional daily personal
  match reminder. The [2025 rework](https://www.blackdesertfoundry.com/global-lab-updates-21st-march-2025/)
  removed the older token quests. The daily and weekly additions discussed
  at [Calpheon Ball](https://www.blackdesertfoundry.com/calpheon-ball-2026-notes/)
  are excluded pending a confirmed live schedule.
- The [Atlas checklist](https://bdoatlas.com/trackers/checklist/) provides
  the weekly Atoraxxion chests and Pit of the Undying. Also checked
  [Gladios](https://www.sa.playblackdesert.com/PT-BR/Wiki?wikiNo=433).
  [Infinite potion quests](https://www.blackdesertfoundry.com/infinite-potions-guide/)
  use separate counters. The [permanent September 2024 change](https://garmoth.com/guides/post/the-infinite-hp-potion)
  in section 12 permits all six, superseding the earlier one-choice rule.
- [Training quests](https://www.blackdesertfoundry.com/dreamy-horses-tier-10/)
  give separate daily and weekly Royal Fern Root opportunities. Wapra
  and Liana are alternatives. [Horse racing](https://www.blackdesertfoundry.com/horse-racing-guide/)
  tracks the three sequential Rider of Honor quests separately from Become the Best.
- For Oquilla, [current sailing objectives](https://bdoguide.com/en/sailing/sailing-quests/)
  supersede older BDFoundry adult/young pairs. We list the three adult
  dailies and the separate adult weeklies. Choosing Young Sea Monster Hunter
  instead precludes those adult dailies. [Chowder](https://bdoatlas.com/quest/3704/13/weekly-how-to-recover-sailors/)
  is now 20 per Thursday week. [Barter refresh](https://senseos.gg/guides/black-desert/bdo-sailing-and-bartering/)
  resets at 06:00 UTC.
- The BDO quest records for 9039/1 and 3704/12 list a level 100 requirement.
  Their availability was unclear. Use the newer Gathering 9039/31-35 and
  Lively Iliya Island entries instead. Cooking, alchemy and hunting show
  the requirements for specific variants. Custom targets can cover others.
- The [event register](../events/SOURCES.md) supplies reviewed IDs and
  bounds for all event tasks except the Academy, cake, Trial claim and second Red Battlefield
  round. That round runs [between 17 and 24 December maintenance](https://store.steampowered.com/news/app/582660/view/1851729137116175).
  [Twitch campaigns](https://twitch-drops.fenrisapps.com/games/black-desert)
  change daily at 12:00 UTC. One-time rows retain completion until their
  deadline, including the personal goal of collecting and trading Trial
  seals. This goal does not assert an exchange limit. Eligibility checks
  and amendments after the reviewed event list require manual review.
- The [17 December Steam announcement](https://store.steampowered.com/news/app/582660/view/1852363463733220)
  gives the cake quest's General chat phrase and five reward boxes. It
  links to [Grim Reaper's Trial](https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=10982)
  but only describes the outer event between maintenance windows.
  The NA/EU page showed an interstitial during review. The [17 December
  NA/EU recap](https://bdopatch.migdelta.com/en/recap) gives the shorter
  claim period from 18 December 2026 00:00 through 13 January 2027
  23:59 UTC. The [English publisher notice](https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=34950)
  and [SA notice](https://www.sa.playblackdesert.com/Pt-BR/News/Detail?countryType=Pt-BR&groupContentNo=9059)
  agree on the mechanics. Claim in Y daily, choose one of eight trials
  for 250 seals, with a chance of immediate completion. Use one checkbox
  per claim day. The seal exchange goal keeps its original ID, deadline
  and progress. The two regional notices describe their own clocks.
- [Join Guild, Get Gift](https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=34955)
  unlocks daily 300-Cron claims during a personal seven-day buff.
  Its start depends on activation, so the checklist explains the claim
  on the guild goal and leaves daily progress to the player.
- The [17 December patch](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
  and the NA/EU recap above add VI-X to One Who Defies the End after
  Inner Edania's For the Throne. Track up to 15 sequential trades at
  the chosen throne each Thursday week. The free AP gift is separate.

## Review new event activities

Activities uses [live Steam notices](../events/SOURCES.md#recurring-quest-notices)
in Customize. A roundup can omit the daily objective or show only the
exchange window, as it did for Grim Reaper's Trial. These quest mentions
can appear as notice links with unknown frequency until a reviewed task
covers that notice. Review the full details before adding trackable tasks.

Run these commands from the repository root. The first checks the
[current Steam roundup](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=582660&count=30).
The second accepts a recent saved response. The third checks plain text
supplied from a public NA/EU detail notice, using its numeric notice ID.

```sh
node_modules/.bin/tsx scripts/review-event-tasks.ts
node_modules/.bin/tsx scripts/review-event-tasks.ts --steam feed.json
node_modules/.bin/tsx scripts/review-event-tasks.ts --notice 10982 < notice.txt
```

The report lists existing task IDs, explicit cadence phrases and valid
UTC or maintenance windows in publication order. It never writes tasks
or requests the linked pages. Check the [event board](https://www.naeu.playblackdesert.com/en-US/News/Notice?boardType=3)
for omitted notices. Compare each linked notice with the report,
especially when a summary lacks cadence or a separate quest window.
Verify which dates apply to claims, turn-ins and exchanges, any shared
choices or account restrictions, and the regional reset. Keep unclear
cases out of the checklist. Add confirmed rows to `catalog.ts` with
stable IDs, source, short hint and independent deadlines where needed.
Check saved progress across reset and expiry in `calendar.test.ts`
and review discovery fixtures in `events.test.ts`.

When patches change, review both schedules and event tasks. Retain reserved
IDs, including expired events, for old backups. `tasks.<region>` keeps the
existing format with an additional `once` period restricted to event IDs.
Up to 200 custom reminders fit alongside defaults. A checked legacy Garmoth
row counts as 3/3 for NA/EU PC until the old boundary. Hiding keeps counts.
Run `node_modules/.bin/tsx --test server/__tests__/calendar.test.ts` and
check a UTC rollover, past and future weeks, and local daylight changes.

## Activity artwork

The new 44 x 44 PNGs in `public/bdo/calendar/` are original, unchanged
Pearl Abyss NA/EU Central Market CDN files. IDs and English names match
the [Arsha EU catalog](https://api.arsha.io/v2/eu/market?lang=en) checked
19 December 2026. The icons identify activities and associated equipment,
without guaranteeing specific loot.

| Activity | Subject | Official source |
| --- | --- | --- |
| Donghae | Dahn's Gloves | [719899.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/719899.png) |
| Hwanghae | Deboreka Ring | [12094.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/12094.png) |
| Throne of Edana | Violet Primordial Luster - Edana | [821343.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/821343.png) |

Daily login, challenges, Imperial delivery, workers and guild reminders
reuse the [tool icons](../../docs/tool-art.md) for Enhancement Help Kit V,
Cron Stone, Valencia Meal, Beer and Scroll Written in Ancient Language.
Missing icons and custom reminders display a clipboard next to the name.
[Boss portraits](../../docs/boss-art.md) retain their matching names and
initial fallback. Follow the [fan-site conditions](../../docs/artwork.md).

The Holiday Gift Box uses the [official Steam bulletin screenshot](https://clan.akamai.steamstatic.com/images/28674304/79524d5e5a3a2d76313daa1b4400cf07988e4275.jpg)
published directly below the named boss objective. The 880 x 355 JPEG at
`public/bdo/calendar/gift.jpg` is unchanged. The portrait uses CSS framing.
Event rows reuse the [publisher thumbnails](../../docs/event-art.md), and
other activity icons reuse the [registered tool icons](../../docs/tool-art.md).
Black Desert artwork (c) Pearl Abyss Corp. All rights reserved. Unofficial,
noncommercial fan use under the conditions linked above.
