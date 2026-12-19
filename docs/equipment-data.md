# Equipment reference

Checked 19 December 2026 for PC. The catalog is a local snapshot. Class
availability, balance and trade restrictions may differ on console and on
other patch schedules. No prices or user data are included.

The snapshot contains 4,142 items and 48,063 item tiers across 32 classes.
It includes Caphras tables for 1,459 items and 5,740 exact market tiers
across 1,061 IDs. BDO Database grades run from white (0), green (1), blue
(2), yellow (3), red (4) through purple (5), verified against the
[frame colors](https://bdodb.wiki/_next/static/chunks/15-maxvuly4kk.css).

## Rebuild and check

Run from the project root with Python 3.10 or later, lxml and curl. Give each new
snapshot an empty directory outside the repository. Reuse that directory
to resume interrupted downloads. The cache holds the downloaded public
pages and the Arsha ID check. The initial fetch uses several thousand
pages, with at most four concurrent requests.

```sh
python3 scripts/gear-catalog.py /tmp/chronically-cronline-equipment-2026-12-19
node src/gear/build-index.mjs
node_modules/.bin/tsx --test server/__tests__/equipment-data.test.ts server/__tests__/gear*.test.ts
```

Review the printed census and the generated diff before accepting an
update. The site reads `src/gear/data/equipment.json` and the compact
`src/gear/identity.json` index. Except for the Agent supplement below,
records link back to a BDO Database item page. Append
`?level=N` to inspect the specific raw level. The generator reads the
English [main and awakening weapons](https://bdodb.wiki/items/main-weapon),
[sub-weapons](https://bdodb.wiki/items/sub-weapon),
[armor](https://bdodb.wiki/items/armor),
[accessories](https://bdodb.wiki/items/accessories) and the
[item sitemap](https://bdodb.wiki/sitemap.xml) for artifacts and alchemy
stones. The UI can use the [official item CDN](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/719897.png)
via the existing `itemIconUrl` helper. No third-party artwork is imported.

## Market cross-check

The generator compares item IDs, English names and slots with
[Arsha EU](https://api.arsha.io/v2/eu/market?lang=en) and prints any missing
IDs. The reference census covers these categories.

| EU categories | Items | IDs with an exact tier |
| --- | ---: | ---: |
| 1 Main weapon | 372 | 372 |
| 5 Sub-weapon | 192 | 192 |
| 10 Awakening | 179 | 179 |
| 15/1-5 Armor and life clothing | 96 | 92 |
| 20 Accessories | 182 | 182 |
| 45 Alchemy and spirit stones | 25 | 25 |
| 85/6 Artifacts | 4 | 4 |

The 427 costume listings under 15/6 are outside equipment slots. Other
market categories include materials, collectibles, tools and mounts. They
are outside this comparison. The census measures market coverage only.
Untradeable and special-purpose equipment can also appear in the catalog.
It excludes timed rentals, costumes, many obsolete or event variants,
exchange tokens, and entries without a verified playable slot. Shai has
distinct [Sol stats](https://bdodb.wiki/items/tuvala-sol?level=25).

A tier gets a price lookup only when the detail endpoint returns the
same ID and name, a positive base price and
`sid == minEnhance == maxEnhance`. For example,
[Blackstar Longsword](https://api.arsha.io/v2/eu/item?id=715001&lang=en)
groups early levels and has exact listings for +13 through PEN. The
[four Dobart pieces](https://api.arsha.io/v2/eu/item?id=10889,10890,10891,10892&lang=en)
only trade in groups covering +0 through +5. The detail endpoint can also
return items absent from the general market index. Availability and price
still need a regional lookup. A selected reform has its own ID.

## Agent Awakening on PC

The [December 17 Pearl Abyss update](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
removed Marni's Pocket Watch and introduced Wraith Scythes. The generator
matches 31 distinct Agent items by ID and English name against the
[BDX item changes for client 3554](https://bdx.gg/items/changes/).
Tuvala 695193 is a changed item. The others are additions. Trial, event,
temporary, rented and duplicate reward IDs are excluded. This list was
the current client page on December 19. If it advances before individual
item pages become available, check the client 3554 archive and update
the source. The generator checks the client number.

The individual [DVG item tables](https://bd.dvg.cn/item_info.php?id=747431)
supply all 391 awakening AP ranges and accuracy entries. The sheet value
is the midpoint rounded half up. The last two columns on each DVG row
are the costs to reach the *next* tier. For example, the
[OCT row](https://bd.dvg.cn/item_info.php?id=747431&level=8) says
144-155 AP and 22 accuracy at OCT, plus 2,760 Crons and 165 failures
for NOV. The [NOV row](https://bd.dvg.cn/item_info.php?id=747431&level=9)
says 146-157 AP and 23 accuracy at NOV, plus 3,920 Crons and 330 failures
for DEC. [Fiery NOV](https://bd.dvg.cn/item_info.php?id=747631&level=9)
includes +3 in the AP range. [Storm Devoured NOV](https://bd.dvg.cn/item_info.php?id=747831&level=9)
keeps the ordinary range. All 360 enhancement transitions match the
corresponding awakening series, including PEN [Blackstar](https://bd.dvg.cn/item_info.php?id=731131&level=20)
and [Dandelion](https://bd.dvg.cn/item_info.php?id=933202&level=20).
DVG displays CN data by default. These checks do not establish parity
on other patch schedules.

The monster AP effect appears only on the selected level's panel.
The generator reads 139 panels, including Base and the highest level for all variants and
every intermediate level for all three Sovereign variants, Blackstar,
Tuvala and Dandelion. The other 252 intermediate monster AP entries carry
`monsterSeries` and use the matching family. Keep DVG requests sequential
and reuse the cached pages if the site is busy. DVG links use
`&level=N` after the item ID.

DVG's table does not give a base enhancement chance. **Rates, soft caps,
Caphras, grades and reform descriptions use family estimates.** The
generator checks two matching awakening series before using these inputs.
For example, [Sovereign Purgatum](https://bdodb.wiki/items/sovereign-purgatum)
and [Sovereign Lil' Devil](https://bdodb.wiki/items/sovereign-lil-devil)
agree. Wailing follows the blue Vindictae and Tormente series. Whispering
follows the green Maeroris and Mueri series. These names are class-specific.
Every Wraith Scythe retains its own Agent identity and a link to its
reference series.

The regional detail endpoints for
[EU](https://api.arsha.io/v2/eu/item?id=731131,933202,933201,933203,933210,933211,747431&lang=en),
[NA](https://api.arsha.io/v2/na/item?id=731131,933202,933201,933203,933210,933211,747431&lang=en)
and [KR](https://api.arsha.io/v2/kr/item?id=731131,933202,933201,933203,933210,933211,747431&lang=en)
agree on 27 exact mappings absent from the general EU index. Blackstar,
Dandelion and Wailing list +13 through PEN individually. Whispering,
Dragon Slayer and Hughol's list only Base with a positive reference price
and no observed trades. Sovereign's zero price is excluded.

## Stat conventions

- Direct item pages supply AP and DP previews and the target level table.
  The single AP value is the database's rounded sheet value. Awakening AP
  is separate. Off-hand and accessory AP count toward both hands in the
  planner. Negative DP on [Black Distortion Earring](https://bdodb.wiki/items/black-distortion-earring?level=5)
  is intentional.
- Secondary stats come from level-specific pages. For class variants
  sharing a weapon family the generator checks the entire AP, DP and
  chance progression, base accuracy, evasion, reduction and relevant base
  effects before using one representative. Other shared series require
  matching slot, grade, preview series, base stats and relevant effects.
  These matches are an assumption for secondary stats. Identical final
  series share storage. The separate `all`, `monster` and `dr` fields
  count passive All AP, Extra AP Against Monsters, and bonus All Damage
  Reduction plus Monster Damage Reduction. Sheet reduction is separate.
  They exclude set combinations, activated stone buffs, species bonuses,
  crystals, lightstones and conditional effects.
- [Caphras tables](https://bdodb.wiki/items/griffons-helmet?level=20)
  report incremental stone cost and cumulative stats. DP is the sum of
  added evasion and damage reduction. A PEN Griffon's Helmet has 80 DP
  and gains 10 DP at C10 for 7,224 stones. The step is applied once.
- [Garmoth's Heart](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=401)
  has distinct effects per hand. The current [main](https://bdodb.wiki/items/fiery-sovereign-longsword?level=10)
  and [awakening](https://bdodb.wiki/items/fiery-sovereign-greatsword?level=10)
  tables both include +3 in their own sheet value, matching the
  [Sovereign buff](https://garmoth.com/guides/post/free-garmoth-heart).
  The generic wiki omits the awakening AP change. The
  [off-hand](https://bdodb.wiki/items/fiery-sovereign-shield?level=10)
  gains HP and stamina. Reforms and [cup variants](https://bdodb.wiki/items/duskborne-kharazad-belt?level=10)
  replace an item. Never add their displayed bonuses twice.

## Enhancement inputs

Raw PEN is 20 on ordinary weapons and 5 on many accessories. [Tuvala](https://bdodb.wiki/items/tuvala-longsword?level=25)
extends through 25. [Ekleta](https://bdodb.wiki/items/ekleta-necklace),
[Apeiron](https://bdodb.wiki/items/apeiron-necklace),
[Edana](https://bdodb.wiki/items/edana-oathgrip),
[Kharazad](https://bdodb.wiki/items/kharazad-ring) and
[Sovereign](https://bdodb.wiki/items/sovereign-longsword?level=9)
use levels 0 through 10. Base chances are the numeric selector fractions
multiplied by 100. NOV Sovereign uses 0.0485 percent, 2,760 Crons and a
165-failure guarantee. Cron counts, soft caps and Agris limits refer to
the target level. Missing cells remain unspecified. The catalog alone
does not determine available enhancement materials, downgrade behavior,
stack rules or whether an item can still be obtained.
