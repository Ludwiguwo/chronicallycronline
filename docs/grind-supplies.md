# Grind supply data and artwork

Checked 19 December 2026 for the [web grind log](grind-buffs.md).
The [catalog](../src/grind/catalog.ts) holds the names, keys, durations,
conflict groups, prices for fixed-cost items and source IDs. This is a
curated PvE list with 100 selectable items (86 market and 14 fixed-cost).
Use a custom line for event editions, unlisted Immortal variants,
exceptions such as Whale Tendon Elixir, and other unlisted items.

## Market and effect checks

All 86 market items matched the English item name, exact ID, SID 0 and a
positive base price in both [EU](https://api.arsha.io/v2/eu/item?id=9692,795,734&lang=en)
and [NA](https://api.arsha.io/v2/na/item?id=9692,795,734&lang=en).
Other regions were not sampled. The log uses a regional base price as an
estimate, with no deduction for sale tax. A missing listing needs a price
from the player. The checked prices are not bundled in the catalog.

For each market ID, check the effect duration at
`https://bdocodex.com/us/item/{id}/` and the name at
`https://api.arsha.io/v2/eu/item?id={id}&lang=en`.
The [Fairy guide](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=399)
explains the groups and preset behavior. The picker records choices for a
cost estimate. It does not check skill level, synchronize timers or apply
buffs in the game.

- [Blessing of Mystic Beasts - All AP](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=8591&countryType=en-US)
  grants +15 All AP for one hour and replaces a furniture buff. On 20 December
  2026, both the [EU](https://api.arsha.io/v2/eu/item?id=767969&lang=en)
  and [NA](https://api.arsha.io/v2/na/item?id=767969&lang=en) listings matched
  item 767969, SID 0.
- [Simple Cron Meal](https://bdoatlas.com/item/9692/simple-cron-meal/)
  lasts 120 minutes. Cron meals replace all other food. The ordinary meals
  allow a rotation. Adjust counts if those meals were staggered.
- [Frenzy](https://bdoatlas.com/item/795/frenzy-draught/),
  [Frenzy of Corruption](https://bdoatlas.com/item/1051/frenzy-draught-of-corruption/)
  and [Corruption](https://bdoatlas.com/item/1395/corruption-draught/)
  are distinct purchases. [Harmony](https://bdoatlas.com/item/1399/harmony-draught/)
  and its four species variants use one bottle per 20 minutes, regardless
  of how many Fairy slots the game assigns. Each catalog draught replaces
  other draughts and the listed elixir rotation.
- [Immortal Harmony](https://bdodb.wiki/items/immortal-harmony-draught) (1400)
  and its party variants [Human](https://bdodb.wiki/items/party-immortal-harmony-draught-human) (1402),
  [Demihuman](https://bdodb.wiki/items/party-immortal-harmony-draught-demihuman) (1404),
  [Kamasylvia](https://bdodb.wiki/items/party-immortal-harmony-draught-kamasylvia) (1406)
  and [Edania](https://bdodb.wiki/items/party-immortal-harmony-draught-edania) (1408)
  each last 20 minutes. Each has its own market price. A 60-minute run
  costs three bottles, with a fourth counted as soon as the next interval
  starts. Presets and Use last recalculate counts and request fresh market
  quotes. Saved sessions keep the price recorded at the time.
- [Detection](https://bdocodex.com/us/item/698/) and
  [Sharp Detection](https://bdocodex.com/us/item/699/) illustrate the
  10-minute and 15-minute grades. Selecting a grade replaces the other.
  A rotation can combine distinct effects. The picker treats Fury and
  Frenzy as one AP choice and species damage as one target choice.
  These two groupings are planning assumptions based on
  [player observations](https://www.reddit.com/r/blackdesertonline/comments/165pv4i/)
  and [rotation examples](https://www.reddit.com/r/blackdesertonline/comments/17q3git/).
  The official guide does not confirm every pair. Use a separate custom
  line to record actual expenditures across target changes.
- [Perfume of Courage](https://bdoatlas.com/item/734/perfume-of-courage/)
  can accompany either a draught or a rotation. Use one perfume at a time.
  The English market calls the former Spirit Perfume Elixir
  [Perfume of Spirits](https://bdocodex.com/us/item/781/).

## Costs outside the market

The [Pearl Abyss campsite guide](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=120)
lists 60-minute scroll prices. Its [shop screenshot](https://s1.pearlcdn.com/NAEU/Upload/News/7843b30999f20251231111133880.png)
also confirms longer Boon purchases. The
[villa price table](https://www.blackdesertfoundry.com/campsite-tent-guide/)
covers other Body Enhancement durations. The older
[villa guide](https://www.sa.playblackdesert.com/Pt-BR/Wiki?wikiNo=104)
confirms 90 and 180 minute prices. The separate Skill & Experience option
was removed in the campsite update.

| Buff | Minutes | Silver per use, in duration or tier order |
| --- | --- | --- |
| Adventurer's Luck I to V | 60 | 10M, 20M, 30M, 40M, 50M |
| Body Enhancement | 60, 90, 120, 180, 300 | 1M, 1.5M, 2.25M, 4.5M, 10M |
| Turning Gates scroll | 60 | 200,000 |
| Adventure's Boon | 60, 120, 300 | 1.75M, 3.5M, 12M |

Use one Luck tier, [one villa buff](https://www.invenglobal.com/articles/3016/changes-in-villa-buffs-combined-villa-buffs-and-buying-villa-buffs-from-campsite)
and one Boon duration together. A change of Luck tier edits the estimate.
In game a [higher active tier](https://bdocodex.com/us/item/761899/) can
prevent a lower one from applying. Access costs for invitations and the
Secret Book of Old Moon are excluded.

Four historical potion entries remain readable in saved data and backups.
The picker excludes them from new selections, presets applied to new runs
and Use last.

[HP 524](https://bdoatlas.com/item/524/hp-potion-extra-large/) and
[MP 526](https://bdoatlas.com/item/526/mp-potion-extra-large/) are each
1,250 silver from a general goods vendor.
[Ornette 40770](https://bdocodex.com/us/item/40770/) and
[Odore 40771](https://bdocodex.com/us/item/40771/) are reusable.
Their purchase price is excluded from session costs.

## Artwork register

All [local PNGs](../public/bdo/supplies/) are original, byte-for-byte
Pearl Abyss files. For the 86 market entries and four potions the filename
is the item ID above or in the catalog, with the original URL
`https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/{id}.png`.
For example, [795.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/795.png)
is Frenzy Draught. Each is 44 by 44 pixels.

Three images come from the campsite guide. The same buff image serves
each duration or tier, with the exact choice in text.

| File | Source and display |
| --- | --- |
| body.png | [Body Enhancement](https://s1.pearlcdn.com/KR/Upload/News/7ff199c641120251226132259822.png), 32 by 32 |
| boon.png | [Adventure's Boon](https://s1.pearlcdn.com/KR/Upload/News/906e432cdbc20251226132305772.png), 44 by 44 |
| camp.png | [NPC Shop](https://s1.pearlcdn.com/NAEU/Upload/News/7843b30999f20251231111133880.png), 748 by 536. CSS shows the 32-pixel scroll icons at (18, 271) for Luck and (18, 438) for Turning Gates. |

Black Desert is a trademark of Pearl Abyss Corp. Game imagery copyright
Pearl Abyss Corp. All rights reserved. This independent noncommercial fan
site follows the [artwork register and reuse conditions](artwork.md).
