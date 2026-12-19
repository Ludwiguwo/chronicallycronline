# PC monster loot

Checked December 19, 2026. All 114 listed spots have a drop table. The audit counted
448 distinct item IDs, 2,102 spot/item pairs and 266 additional enhanced variants.
Each primary NPC item has its own trash field. The web inventory has no 30-row
cutoff. The existing companion file limit still applies to an imported run.

## Scope and source conflicts

The [BDOGT directory](https://bdogt.com/spots) lists 105 entries. Keep 97
active land entries. The old Upper and Lower Sycraia entries predate the
revamp. Tooth Fairy Forest refers to Forest Ronaros. Winter Tree Fossil
(TBD) duplicates the normal listing. The four naval entries (Crocs,
Lekrashan, Lyngbakr Habitat and Magoria Pirate Fleet) have no comparable
sheet AP. Do not treat them as low-AP options.

The [BDO Database directory](https://bdodb.wiki/zones) adds 17 more
zones, including starter areas. Every one of its 112 locations is represented.
Vessel of Inquisition Pillars and the second Winter Tree Fossil difficulty
each share their base zone's database page and retain a distinct selection
and tracker source. Use Pearl Abyss's [normal and hard stats](https://www.sa.playblackdesert.com/pt-br/Wiki?wikiNo=436)
for Winter Tree and BDOGT's variant-specific DP for Pillars. Great Red Sea
is also searchable as Great Red Spot. Golden Pig Cave corresponds to
BDOGT's Unlucky variant. The Fortunate cave stays separate.

Use database sheet recommendations where BDOGT conflicts for additional
zones, especially [Dehkia Upper Gyfin](https://bdodb.wiki/zones/gyfin-rhasia-temple-upper-dehkias-lantern-variant-1).
Use the patch over both. All 28 adjustments in the December 17 AP table
were compared by variant. Four additional reworks have separate AP changes.

[North Kaia Mountain](https://www.sa.playblackdesert.com/es-mX/Wiki?wikiNo=69)
lists three drops and no primary junk. Its zero price represents an unknown
value. For additional database zones, follow the item's link from the zone
to its sale price, for example [Broken Shackles](https://bdodb.wiki/items/broken-shackles).
Canyon of Corruption shares the Elric enemies that drop
[Cultist's Token](https://bdodb.wiki/items/cultists-token). Distinguish the
[ordinary Sausan armor fragment](https://bdodb.wiki/items/armor-fragment-other-items-variant-1)
from Shultz Guard loot. Use the [Sausan Supplies Package item page](https://bdodb.wiki/items/sausan-supplies-package)
for 800 silver instead of the tracker quote of 1,000. The 17 database-only
zones and Erethea's Limbo have no verified species tag. Leave it empty.

## What is in a table

- [BDO Database](https://bdodb.wiki/zones) supplies the named obtainable items
  and their game IDs. Read the zone slug and species in [loot.ts](../src/grind/data/loot.ts).
  A shared image is insufficient to identify an item. Map, compass, telescope,
  ring and research box names include the ID to keep separate counts in saved logs.
- [BDOGT](https://bdogt.com/spots) supplies the species, extra drops, secondary
  vendor amounts and observed enhancement tiers. Find its exact slug in
  [rates.ts](../src/grind/rates.ts). Review tracker-only items when sources disagree.
  Generic artifact totals, boss or event counters, box contents (Great Marni's Stones),
  consumed lantern fuel and repeated placeholders for different treasure pieces
  do not create extra drops. Keep named artifacts, research boxes and actual parts.
  The [Scorching Sun Shard](https://bdodb.wiki/items/scorching-sun-shard) is item
  8428. [Hermesia](https://garmoth.com/grind-tracker/best-grind-spots/214/)
  also lists Sealed Black Magic Crystal. Omit unverified tracker placeholders,
  including [retired resistance items](https://garmoth.com/guides/post/combat-system-overhaul/).
- The [December 17 update](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
  supersedes lagging inventories. Add Essence of Dawn at Honglim and Jade,
  Jade's three crystals, Void Tainted Whispers at Underground Gyfin and both
  Crystallized Despair and Essence of Dawn at Aetherion, Nymphamare, Orbita,
  Tenebraum, Zephyros and the three Dark Energy Floodlands rotations.
  Orzekea gains Kabua's Artifact and Fragment, both Dehkia artifacts,
  Dehkia's Fragment and Ah'krad. Gyfin and Jade use the new junk names and
  values. All four reworks, including Honglim and Orzekea, omit pre-change rates.
- [Zephyros](https://bdodb.wiki/zones/zephyros-castle-variant-1) retains
  [BDOGT's Zephyrus spelling](https://bdogt.com/spots/zephyrus-castle) in old URLs
  and saved IDs. "Herald shard" finds Herald's Crystal (821250). Flawless Herald's
  Crystal (821251), Distorted Fragment of Origin (821317) and Silent Fragment of
  Origin (821318) stay distinct.
- The [EU market catalog](https://api.arsha.io/v2/eu/market?lang=en) supplies
  gross silver per base item. Keep the price region and date visible. A price
  is a comparison reference, independent of supply or the chance of selling.
  Check the selected region and tier for a live quote. Items outside this catalog
  get no automatic market value, even if a tracker gives a conversion value.
  NPC prices and loose silver are untaxed. Keep manual values available.

This is a union of public zone inventories with patch corrections. Unpublished
drops, time-limited events and conditional rewards may be missing. A zone listing
does not establish that every monster or every party member can receive the item.

## Hourly quantities

[averages.ts](../src/grind/data/averages.ts) records 1,259 positive item/hour entries
from 84 historical [Garmoth Average Tier](https://garmoth.com/grind-tracker/best-grind-spots)
tables. Each row gives the source path including published date filters, total
hours, trash/hour and observed hourly quantities keyed by item ID. Some public
tables are indexed on the dev subdomain. Dates on filtered windows describe
the sample, not the date of the price snapshot. A null end date denotes a
rolling table. The site can change its numbers or display empty rows while loading.
The five zones with benchmarks and no compatible item breakdown are
normal Hystria, Dehkia Pila Ku, Dark Energy Floodlands (Orbita), regular
Golden Pig Cave and standard Vessel of Inquisition. A further 25 zones
lack compatible figures for both. Never borrow a related variant's numbers. See [the benchmark notes](../src/grind/SOURCES.md).

Use one table at a time at the displayed +100% rate and Lv. 2 +100% amount
settings. Assume no additional Agris bonus at this reference point. This does
not establish each contributing player's buffs. For example, [Zephyros](https://garmoth.com/grind-tracker/best-grind-spots/194)
had 10,751 hours, 15,820 trash/h and 4.65 Herald's Crystals/h. BDOGT's Casual
16,187 trash/h and its all-run 18,244.60 trash/h have different bases.
Keep them separate. Accessory quantities published without a tier use a
base-price approximation. No second quantity or base price is assigned to an
enhanced variant. Leave absent, ambiguous and rounded-to-zero rates unknown.

The [item collection gauge](https://grumpygreen.cricket/loot/) distinguishes
chance drops from junk quantity. [Agris Fever](https://www.tr.playblackdesert.com/en-Us/Wiki?wikiNo=186)
increases ordinary junk. Use the [revamped Sycraia](https://dev.garmoth.com/guides/post/sycraia-underwater-ruins-revamp)
rules. The rate flag allows a proportional estimate for ordinary chance drops,
including rare accessories, crystals and the listed materials. It cannot
reproduce per-monster probability caps, rounding, event mechanics or mixed
guaranteed and random drops. Additional junk uses amount. Silver is fixed.
Unclassified rewards, boxes and special counters have no inferred multiplier.
Personal counts are independent of these forecasts.

## Refresh and audit

1. Review the latest PC patch and compare normal, Elvia, Dehkia and Upper or
   Underground variants. Update corrections in [loot.py](../scripts/loot.py).
2. With Python 3 and beautifulsoup4, run the commands below from the repository
   root. Use a fresh cache directory for new data. The generator only reads
   public pages. It compares both complete directory listings with the tracked
   mappings before emitting the client table and shared base-ID allowlist.
3. For each changed historical table, open the Garmoth path from averages.ts,
   check the settings, monster variant, date and primary trash, and transcribe
   the complete visible positive rows for that same sample. Update both the
   quantity and the sample metadata together. Skip generic rows and ambiguous
   same-name pieces. Drop incompatible samples after a rework.
4. Review the generated diff, names, market matches and dates. Run the tests
   again after changing any table.

```sh
cache=$(mktemp -d)
python3 scripts/loot.py "$cache"
python3 scripts/loot.py "$cache" --check
node_modules/.bin/tsx --test server/__tests__/{grind,monster-drops}.test.ts
```
