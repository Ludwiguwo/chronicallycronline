# Gear Builder details

The right column of [Gear Builder](gear.md) follows the selected build. Its tabs stay in view while the results scroll. Combat builds have **Stats**, **Silver** and **Caps**. Life builds have **Stats** and **Silver**. Switching builds preserves Silver. Switching from Caps to a life build returns to Stats.

## Stats

Search matches the visible stat names, ignoring letter case. Hover a row or focus it with the keyboard to see contributions. Select the row to pin or unpin it. Drag the grip to reorder favorites, or focus the grip and use Space, the arrow keys and Space again. The saved order uses `gear.rail.favorites` and applies across builds. Filtering also filters the favorites list.

Each of the eight skill buttons opens its mastery table. The highlighted row uses the current character's mastery for that skill. Opening Sailing while Gathering is selected includes the Sailing loadout and leaves Gathering selected. The eight tables contain 503 brackets. The [mastery display](../src/features/gear/railMastery.ts) uses the shared tables with the observed column order and precision. The first Processing row is labeled 2 and gives 10 materials.

[StatsRail](../src/features/gear/StatsRail.tsx) reads the selected build and summary through `usePlanner()`. [Contributions](../src/features/gear/railSources.ts) are split by item, crystal, reforge, Caphras level, skill, journal or buff only when they reconcile with the shared source. If a new source has no matching breakdown, its full total still appears. A multiplier on a contribution counts distinct bonuses from that name, including two identical rings or two bonuses from one weapon.

The [class tables](../src/features/gear/railBase.ts) supply the Class contribution to the shared calculation. Happy Black Spirit, level rewards, passives, fitness and equipment have separate sources. A fresh level 60 Warrior has 2 AP, 2 AAP, 2 DP, 53 total AP, 421 accuracy, 37 DR, 307 evasion, 1,372 HP and 464 LT. Equipment DR and evasion already include their hidden portions. The [display model](../src/features/gear/railModel.ts) separates those portions before presenting typed totals.

The sheet combines weapon midpoints before rounding down. Stats rounds down each weapon's contribution. Caps keeps the main or awakening half point and rounds down the sub-weapon. All three use the bracket reached on the sheet. For a level 60 Warrior, DUO Sovereign Longsword, Roaring Magical Shield and DEC Kharazad Ring give 184 sheet AP, 254 total AP in Stats and 272.5 attack AP in Caps. The public Stats display also assigns one less point to the 144–155, 146–157 and 148–159 Sovereign awakening ranges. That adjustment only affects Stats.

## Silver

Hover or focus an item to see its cost. **MKT** uses its regional market listing, **ENH** is an enhancement estimate, **RFM** includes reform materials and **SET** uses a custom quote. A build override of zero is valid. Use **Material prices** to update shared regional ingredient prices. The **All** filter includes earlier stages and stack materials.

The [valuation](../src/features/gear/railSilver.ts) groups gear by slot and nests lightstones under the corresponding artifact. Life builds count shared pieces once and include equipment from all populated skills. Crystal presets contribute to Total Value. The allocation percentages use equipment alone. The Total Value tooltip lists the separate crystal cost. Consumable sessions are excluded. Gear without a listing or a supported estimate contributes zero. Missing market or material prices are identified so a partial sum can be recognized.

| Equipment                | Starting quote                                             |
| ------------------------ | ---------------------------------------------------------- |
| Sovereign                | Two matching PEN Blackstar weapons                         |
| Edana                    | TET Labreska, Fallen God, Dahn or Ator armor for that slot |
| PEN through OCT Kharazad | TET Deboreka accessory                                     |
| NOV or DEC Kharazad      | Cheaper complete route through TET or PEN Deboreka         |
| Ekleta                   | Compare PEN Deboreka with TET Deboreka through NOV Kharazad |

The [enhancement estimator](../src/features/gear/railEnhancement.ts) uses the project's stack planner and forecast. It compares attainable stacks through 350 for each upgrade, includes repairs and the Ancient Anvil, and uses Cron Stones when supported. Each stage and stack search is reused within one valuation. The [comparison](gear-analysis.md) and [image export](gear-screenshot.md) use the same estimate. The separate shopping list reports direct quotes and purchases.

The estimate charges materials on paid attempts before the guaranteed tap and repairs on paid failures. Stages without Cron protection keep a constant starting stack in this calculation. The [hands-on simulator](enhance.md) tracks failstack gains. Edana uses its own observed Silver rates. A missing Edana, Dawn or Chaotic Black Stone cost is excluded unless the material or a supported ingredient has an explicit override. The item breakdown labels these exclusions.

## Caps

Select Nodewar or Siege and a tier. Changing war type selects Tier 1. The count compares each row's current value against its requirement. The extra AP against adventurers detail is already included in both AP values. The [four presets](../src/features/gear/railCaps.ts) leave the separate Node War planning scenarios unchanged.

| Mode           | AP and AAP | Evasion |  DR | DR rate | Accuracy |     HP | Rows |
| -------------- | ---------: | ------: | --: | ------: | -------: | -----: | ---: |
| Nodewar Tier 1 |        395 |     738 | 335 |     20% |      650 |  6,500 |   20 |
| Nodewar Tier 2 |        680 |     908 | 530 |     30% |      820 | 11,000 |   11 |
| Siege Tier 1   |        560 |     768 | 410 |     20% |      680 |      — |   10 |
| Siege Tier 2   |        680 |     908 | 530 |     30% |      820 |      — |   10 |

## Verification and limits

Public readings on 29 December 2026 used the [anonymous Gear Builder](https://garmoth.com/character/default). The [default screenshot](https://garmoth.com/character/default) supplied the initial visual reference.

- The [level checks](sources/gear-level-checks.json) cover all 2,400 combinations of 32 classes and levels 1 through 75. Each check records the class emblem, HP, resource, weight, hidden AP, accuracy, stamina, PvP melee and magic damage reduction, and evasion. Matching progressions share tables. The displayed zero contributions to weight for Hashashin, Corsair, Woosa and Maegu, the missing class resource on Woosa and Maegu, and the HP change at level 68 follow those readings.
- The [endgame comparison](../tests/gear-rail-sequence.test.mjs) follows 13 states of a single Warrior, from a blank level 60 through journals, passives, fitness, channel bonuses, equipment, artifacts and lightstones. The equipped level 62 build has 335 AP, 332 AAP, 449 DP and 782 gear score. The four inventory slots are itemized by Bartali chapter. Jump Height in meters stays separate from the Up bonus, even when both are pinned.
- The [Stats checks](sources/gear-rail-checks.json) also record all 83 amplified combat sets and 82 original Lifeskill sets on that Warrior. The [passive checks](sources/gear-passives-checks.json) cover every available class and style at level 75. Each fingerprint covers a complete ordered list of labels, values and units, or a list of passive artwork keys, names and ranks. The eight mastery tables matched 503 displayed rows.
- Silver estimates use the project's enhancement costs and region-specific quotes. The public source can also choose self-enhancement for market-listed equipment. The rail keeps the direct market or custom quote for those pieces. At matching sample prices, NOV Sovereign Greatsword displayed 961.19 B on both sites. Other tested stage estimates differed by less than 0.09 B with matching inputs. Two PEN Blackstar Greatswords matched the public base of 36.20 B. The same calculation gave 38.80 B for the Longsword and 50.20 B for the Shield, compared with public values of 37.80 B and 49.80 B. The public price feed and its update times are not available to this project.

Run the scoped checks from the project root.

```sh
export PATH="$PWD/.runtime/bin:$PATH"
node --test tests/gear-rail*.test.mjs
```
