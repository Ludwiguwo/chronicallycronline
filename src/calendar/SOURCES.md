# Calendar data

Checked 19 December 2026. These are recurring schedules, subject to patch changes, maintenance and special events. They do not indicate whether a boss is alive. Review the following tables and update `timetables.ts` when a schedule changes.

- [Pearl Abyss NA/EU schedule](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=482) is published as region-specific images. The working transcription comes from [SenseOS](https://senseos.gg/wiki/black-desert/boss-timer/), checked against BDO Atlas [EU](https://bdoatlas.com/boss-timer/eu/) and [NA](https://bdoatlas.com/boss-timer/na/). Regular slots use Europe/Berlin and America/Los_Angeles civil time. The browser's timezone database handles seasonal changes. A repeated hour uses the earlier instant and a skipped hour moves forward by the gap. Temporary maintenance-week exceptions are excluded. [Rawr-Rawr](https://garmoth.com/guides/post/rawr-rawr-world-boss) uses 17:00 UTC EU and 00:00 UTC NA, independent of DST. Excluded Black Shadow following the [Garmoth changelog](https://garmoth.com/changelog/).
- BDO Atlas regional tables for [SEA/TH](https://bdoatlas.com/boss-timer/asia/), [KR](https://bdoatlas.com/boss-timer/kr/), [SA](https://bdoatlas.com/boss-timer/sa/), [console EU](https://bdoatlas.com/boss-timer/console-eu/) and [console NA](https://bdoatlas.com/boss-timer/console-na/). Console coverage is partial, excluding Garmoth, Vell and Rawr-Rawr. [RPGdon](https://rpgdon.com/games/black-desert/boss-timer/) supplies the Moscow-time RU table.
- Rawr-Rawr regional updates from Pearl Abyss for [SEA and Thailand](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=19985), [Korea](https://www.kr.playblackdesert.com/ko-KR/News/Detail?countryType=ko-KR&groupContentNo=16379), [South America](https://www.sa.playblackdesert.com/Pt-BR/News/Detail?countryType=Pt-BR&groupContentNo=8786) and [Russia](https://www.ru.playblackdesert.com/News/Notice/Detail?boardNo=13123).
- [NA/EU quest reset times](https://senseos.gg/guides/black-desert/bdo-maintenance-and-resets/) use midnight UTC and Thursday midnight UTC. The personal checklist follows these boundaries for NA/EU PC and console. Elsewhere it assumes midnight and Thursday midnight on each schedule's fixed server clock (SEA/TH UTC+8, KR UTC+9, RU UTC+3, SA UTC-3). These are reminder defaults, not verified per-activity limits. [SA seasonal quests](https://www.sa.playblackdesert.com/pt-br/Wiki?wikiNo=225) and [RU Garmoth rewards](https://www.ru.playblackdesert.com/Wiki/Default?wikiNo=172) document Thursday boundaries.
- The estimated in-game clock uses the [bdo-clock](https://npm.io/package/bdo-clock) dawn reference and [BDOGT](https://bdogt.com/timers) day/night durations. All countdowns depend on the device clock.

## Completion rules

Rechecked on 19 December 2026. A spawn is a scheduled opportunity. The
tracker only records what the player enters, per region on this device.
None of these actions submit claims to Pearl Abyss.

- NA/EU PC uses Thursday 00:00 UTC for three Garmoth bundles and one
  regional quest reward from each of Golden Pig King, Sangoon, Bulgasal
  and Uturi. These four do not require finishing the Morning Light story.
  See [World bosses](https://senseos.gg/guides/black-desert/bdo-world-bosses/)
  and [the publisher's reference](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=482).
  Rawr-Rawr has a weekly quest but its exact reset hour was not confirmed
  in the [reset reference](https://senseos.gg/guides/black-desert/bdo-maintenance-and-resets/).
  We show its spawns and leave the reminder optional via Add task.
- The [Throne of Edana](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=457)
  entry tracks the PvE weekly boss quest. One eligible castle across
  Inner and Outer Edania counts, with a Thursday 00:00 UTC reset.
  Eligibility varies by gear and castle. This is separate from the PvP
  contest and hunting zone quests. Direct retrieval of the publisher page
  was limited, so we used [BDFoundry's boss requirements](https://www.blackdesertfoundry.com/edania-weekly-bosses-guide/),
  the [Inner Edania update](https://www.blackdesertfoundry.com/global-lab-updates-11th-september-2026/)
  and the reset reference above.
- [Donghae and Hwanghae](https://senseos.gg/guides/black-desert/bdo-black-shrine/)
  have separate five-clear budgets per Family at Sunday 00:00 server time.
  The implementation uses **Sunday 00:00 UTC** for both NA/EU PC modes.
  [BDFoundry's party limits](https://www.blackdesertfoundry.com/black-shrine-party-guide/)
  explicitly give that UTC time. Donghae uses the same server midnight
  based on the shared Sunday rule and NA/EU's daily reset. Neither
  Europe/Berlin nor America/Los_Angeles civil midnight is used. Log only
  successful clears that consume an attempt. For instance, a repeat on
  the same solo character and difficulty for a better ranking is free.
- The previous daily and guild entries remain personal reminders. Feeding
  workers is an example of a routine with no automatic in-game deadline.
  [Player priorities](https://www.reddit.com/r/blackdesertonline/comments/1snt71g/dailyweeklies_list/)
  informed activity selection only. Regions outside NA/EU PC keep their
  existing personal lists and clocks. We do not project PC limits there.

When patch notes change, check the exact UTC boundary, eligibility and
whether progress is shared, then update the defaults in `checklist.ts`,
reserved IDs in `validation.ts`, and reset tests in
`server/__tests__/calendar.test.ts`. Preserve existing IDs. Older
`tasks.<region>` arrays had a single completion timestamp. A checked
legacy Garmoth row stays complete (3/3 for NA/EU PC) until its boundary,
and a player can subtract claims. Removed legacy defaults stay hidden.
Hiding retains progress. Up to 200 personal tasks fit alongside defaults.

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
