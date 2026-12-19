# Enhancement and Cron decisions

PC reference checked 19 December 2026. Other patch schedules, especially
console, may differ. Use the in-game chance and the manual calculator for
exceptions. The original [manual presets, outfits and Caphras
calculator](../src/enhance/SOURCES.md) keep their own saved values.

## What can be selected

Both tools search the [equipment snapshot](equipment-data.md) by item ID,
name, target label, slot or class. A selection keeps the actual raw level.
PEN Blackstar is 20 and PEN Apeiron is 5. The level selector shows the
immediately preceding tier on the left. Base and fixed items have no
attempt forecast. The local snapshot contains 4,142 items and 48,063 rows
across 32 classes, including fixed items and bases. Of these, 2,529 items
have 43,921 steps above base, including 8,233 with listed Cron costs.
The [Agent patch](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
and [BDX changes](https://bdx.gg/items/changes/) identify the Wraith
Scythes. The [DVG CN tables](https://bd.dvg.cn/item_info.php?id=747431) supply
391 Wraith Scythe AP ranges and accuracy entries and 360 Cron and pity
transitions. Monster AP comes from 139 individual panels and 252 matching
family values marked `monsterSeries`. Rates, soft caps, Caphras, grades and
reform descriptions use family estimates. See the [Agent data checks](equipment-data.md#agent-awakening-on-pc)
for patch and region limits.

Icons reuse the [Gear register](gear-grind-art.md),
[existing Cron art](enhance-art.md) and [Pearl Abyss item URLs](../shared/itemIcon.ts)
under the [site artwork conditions](artwork.md).

| Forecast basis | Target steps |
| --- | ---: |
| 100% in the snapshot | 15,114 |
| Stack calculation, including documented family examples | 24,943 |
| Fixed life gear rates on uncertain attempts | 412 |
| Base chance only, missing stack rules | 3,452 |

These counts describe the snapshot, including legacy and special-purpose
gear. They do not establish acquisition or protection eligibility. A missing
Cron cell leaves protection out. A missing rule for level loss, a manual
ingredient or a missing price keeps the total partial. Only a documented
stack calculation, a fixed chance or a guarantee with all costs set can
supply an upgrade estimate to Gear.

## Calculation

- Use the **current** stack, including bonuses. Enter prior failures
  separately as Agris Essence. They shorten the sequence without adding
  the same stacks twice. Each failure advances [Ancient Anvil](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=395).
  After the last failure the next attempt succeeds, charging regular materials
  and zero Crons. The odds table is cumulative, including this final attempt.
- The [published percentages](https://www.blackdesertfoundry.com/enchanting-and-sockets-guide/)
  add one tenth of the base per stack through the target's soft cap,
  then one fiftieth per additional stack, up to 90%. The model preserves the
  full numeric chance until display. When a verified stack family has no
  published soft cap, estimates stop above 70%. The example stacks for
  Sovereign, Kharazad, Edana, Ekleta and Apeiron come from the family
  tables below. Other stackable items start at zero.
- [Pearl Abyss](https://www.kr.playblackdesert.com/ko-KR/Wiki?wikiNo=235)
  specifies +1 on a Cron-protected failure. For unprotected ordinary weapons,
  armor and Blackstar, the [PRI to PEN examples](https://blackdesertonline.github.io/supporter/enhancementpart2.html)
  supply +2 through +6. Other unprotected stackable attempts assume +1.
  The actual unprotected gain is editable. Fixed life gear ignores stacks.
- For attempt i, its weight is the probability that all earlier attempts
  failed. Sum the weights for material attempts, and only the weights of
  uncertain Cron-protected attempts for Cron use. The expected number of
  failures is expected attempts less one. Charge repairs on failures and
  restoration on losses. The maximum assumes every possible failure causes
  the applicable loss. This models one step, with recovery to its original
  tier on a separate stack before retrying. It excludes stack purchases,
  other tiers' Crons, resale, hammers and force enhancement.
- At [Sovereign](https://www.blackdesertfoundry.com/sovereign-weapons-guide/)
  OCT to NOV with 300 FS and zero pity, the next chance is 1.5035%.
  From the second attempt it is 1.50835%, then higher on each failure.
  There are 55.5330 expected paid attempts and 55.5751 material attempts.
  That gives about 153,271 Crons, up to 455,400. At 165 essence the next
  attempt uses one Primordial Black Stone.

## Family costs and failure rules

| Family | Material per attempt | Failure and protection |
| --- | --- | --- |
| [Sovereign](https://bdodb.wiki/items/primordial-black-stone) | One Primordial Black Stone | 20 durability, Crons preserve level |
| [Edana](https://www.blackdesertfoundry.com/edanas-defense-gear-guide/) | [Edana's Black Stone](https://bdodb.wiki/items/edanas-black-stone) from a Piece of Edana, three Sharp Black Crystal Shards and 20 Caphras Stones | 20 durability, Crons preserve level. Enter full material cost when the Piece has no quote |
| [Kharazad](https://www.blackdesertfoundry.com/kharazad-accessories-guide/) | 1, 2, 3, 4, 6, 8, 10, 12 or 15 Essence of Dawn through NOV. DEC uses one [Dawn Black Stone](https://bdodb.wiki/items/dawn-black-stone), priced as 20 Essence | [20 durability](https://orbit-games.com/en/black-desert-en/equipment-bdo-en/accessories-bdo-en/kharazad-accessory-guide/), Crons preserve level |
| [Ekleta](https://www.sa.playblackdesert.com/pt-BR/News/Detail?countryType=pt-BR&groupContentNo=8438) | One matching [Causality Shardstone](https://bdodb.wiki/items/causality-shardstone-ring) from five matching Twilight of the End, ten each of Caphras Stone, Magical Shard and Essence of Dawn | 20 durability, Crons preserve level |
| [Apeiron](https://www.sa.playblackdesert.com/pt-BR/News/Detail?countryType=pt-BR&groupContentNo=8438) | One base Apeiron of the same type | 20 durability, Crons preserve level. See the [two families' examples](https://www.blackdesertfoundry.com/ekleta-apeiron-accessories-guide/) |
| [Ordinary weapons and armor](https://www.blackdesertfoundry.com/enchanting-and-sockets-guide/) | [Black Stone](https://bdodb.wiki/items/black-stone) then [Concentrated Magical Black Stone](https://bdodb.wiki/items/concentrated-magical-black-stone) from PRI | Standard repair estimate of 5 then 10 durability. Check unusual legacy items |
| [Blackstar](https://www.blackdesertfoundry.com/blackstar-gear-guide/) | Concentrated through +15. [Flawless Magical Black Stone](https://bdodb.wiki/items/flawless-magical-black-stone) from PRI | Standard 10 then 20 durability. Current catalog supplies Agris values |
| [Slumbering Origin](https://bdodb.wiki/items/flawless-chaotic-black-stone) | Flawless Chaotic Black Stone | 30 durability. See quest options below |
| [Ordinary accessories](https://garmoth.com/guides/post/cron-stones) | Matching base accessory | Unprotected loss destroys the item. On protected failure above base, model 40% downgrade risk. Enter the cost per lost tier |
| [Manos](https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=1170) and [Preonne](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=403) accessories | Concentrated Magical Black Gems. Manos uses 10, 11, 13, 16, 20. Preonne uses 15 through 24 | Fixed chances. Manos retains downgrade risk with Crons, [Preonne](https://www.blackdesertfoundry.com/preonne-accessories-guide/) keeps its level. Unverified repair costs stay manual |

Other life gear, [Tuvala weapons](https://bdodb.wiki/items/tuvala-longsword),
[Tuvala accessories](https://bdodb.wiki/items/tuvala-ring) and unusual
legacy gear can require manual totals. Black Gems and [Concentrated Magical
Black Gems](https://bdodb.wiki/items/concentrated-magical-black-gem)
use fixed life enhancement chances. [Memory Fragment](https://bdodb.wiki/items/memory-fragment)
repairs use 10, 5, 2, 1, 1 or 1 points per fragment by grade from white
to purple, rounded up per failure, without Artisan's Memory.

The [Dec 17 Asia update](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
added the HYPERBOOST options for Slumbering Origin. Check regional eligibility.
Cliff gives two Distorted Black Stones of Origin after Emma Bartali's Journal.
One guarantees II to III in place of a regular attempt. Heating one or both
adds 1,000 Crons each to the purchase comparison only. Keep them out of
owned inventory. The III to IV option consumes one [Silent Crystal](https://bdodb.wiki/items/silent-crystal-of-origin)
per protected attempt before switching to Crons. It assumes the same stack
gain as Cron protection. The sequential four quests award four crystals per
step, with the next step unlocking Thursday at 00:00. No later quest is
assumed claimed. No NPC resale credit or guaranteed IV is included.

## Prices, links and validation

The material table covers 38,120 steps with component counts, including
37,030 with market IDs for every ingredient. These are potential lookups
only. [Arsha](https://api.arsha.io/v2/eu/market?lang=en) base price, stock,
region and refresh time use the Gear price service. Name, ID, SID and both
tier bounds must match. A base price with zero stock is still an estimate.
Enter a full override for unlisted or missing ingredients. Entering zero
explicitly treats that expense as owned. Clearing the override restores the
lookup. Partial funding requires acknowledgement.

Enhancement values each consumed Cron at the replacement rate. The Crons
tool uses the selected next, average (nearest whole stone) or maximum
quantity and minimizes whole outfits and vendor top-ups after inventory.
It can send the rate back. The target, stacks, pity and overrides travel in
the hash and save locally by region after editing. The Gear return rounds
expected silver up and retains the draft revision, slot and destination.
Gear checks that the current item is the matching preceding tier before
offering an alternative. The grind goal carries the exact item and raw tier.

Run the following checks after catalog or rule changes.

```sh
node_modules/.bin/tsx --test server/__tests__/enhance.test.ts server/__tests__/enhancement-decisions.test.ts
```

In a fresh local browser on EU, open
`#/enhance?equipment=747201&level=9&region=eu`. Verify the reference
above and set essence to 164. Record one failure, reload and confirm zero
Crons. With a 300 AP build including the OCT weapon, block market lookups,
enter 40M per material and 50M per repair, then apply a 2.5B premium set
rate. The expected 390,830,855,955 silver returns to Gear. Previewing
302 AP leaves the 300 AP build intact.

Checked picker, budget and return flows at 320, 390, 981 and 1280 pixels.
At 390 and 1280 the [BDO Atlas Cron tables](https://bdoatlas.com/enhancement/cron-stones/)
displayed an extraction-pending notice for individual requirements. Its
outfit and Valks' Cry tables are useful for browsing. Here the Gear link
preselects the item and tier, with stack and pity inputs beside the result.
[Garmoth's Cron cost page](https://garmoth.com/cron-stones-cost) blocked
the comparison browser, so no direct interaction comparison is claimed.
