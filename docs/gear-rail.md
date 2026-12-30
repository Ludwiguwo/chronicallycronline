# Gear Builder details

The right column of [Gear Builder](gear.md) follows the selected build. Its tabs stay in view while the results scroll. Combat builds have **Stats**, **Silver** and **Caps**. Life builds have **Stats** and **Silver**. Switching builds preserves Silver. Switching from Caps to a life build returns to Stats.

## Stats

Search matches the visible stat names, ignoring letter case. Hover a row or focus it with the keyboard to see contributions. Select the row to pin or unpin it. Drag the grip to reorder favorites, or focus the grip and use Space, the arrow keys and Space again. The saved order uses `gear.rail.favorites` and applies across builds. Filtering also filters the favorites list.

The breakdown follows equipment slot order, even after importing or reordering a build. A cup contributes through its reformed accessory. A Caphras bonus follows the weapon or armor it upgrades. Lightstones appear beside their artifacts. The two Deboreka thresholds combine in one line, while **Compare Stats → Sources** retains the separate thresholds and journal chapters. With a mixed crystal set, the crystal that completes each threshold supplies that bonus's name and artwork.

Each of the eight skill buttons opens its mastery table. The highlighted row uses the current character's mastery for that skill. Opening Sailing while Gathering is selected includes the Sailing loadout and leaves Gathering selected. The eight tables contain 503 brackets. The [mastery display](../src/features/gear/railMastery.ts) uses the shared tables with the observed column order and precision. The first Processing row is labeled 2 and gives 10 materials.

[StatsRail](../src/features/gear/StatsRail.tsx) reads the selected build and summary through `usePlanner()`. [Contributions](../src/features/gear/railSources.ts) are split by item, crystal, reforge, Caphras level, skill, journal or buff only when they reconcile with the shared source. If a new source has no matching breakdown, its full total still appears. A multiplier on a contribution counts distinct bonuses from that name, including two identical rings or two bonuses from one weapon.

The [class tables](../src/features/gear/railBase.ts) supply the Class contribution to the shared calculation. Happy Black Spirit, level rewards, passives, fitness and equipment have separate sources. A fresh level 60 Warrior has 2 AP, 2 AAP, 2 DP, 53 total AP, 421 accuracy, 37 DR, 307 evasion, 1,372 HP and 464 LT. Equipment DR and evasion already include their hidden portions. The [display model](../src/features/gear/railModel.ts) separates those portions before presenting typed totals.

The sheet combines weapon midpoints before rounding down. Stats rounds down each weapon's contribution. Caps keeps the main or awakening half point and rounds down the sub-weapon. All three use the bracket reached on the sheet. For a level 60 Warrior, DUO Sovereign Longsword, Roaring Magical Shield and DEC Kharazad Ring give 184 sheet AP, 254 total AP in Stats and 272.5 attack AP in Caps. The public Stats display also assigns one less point to the 144–155, 146–157 and 148–159 Sovereign awakening ranges. The same adjustment appears in Caps and both damage comparisons. The sheet and Fiery weapons keep their normal values. Tuvala awakening weapons, including Shai’s Tuvala Sol, round their half point up for Stats, Caps and the damage comparisons. The sheet still rounds down. Shai’s score uses main AP plus DP, including when displaying total stats. Her three Sol Talent effects appear in Other. See the [grade and variant checks](../tests/gear-duel.test.mjs). All Accuracy counts each typed accuracy artifact once, including off-class types. Only matching typed AP adds to attack.

## Silver

Hover or focus an item to see its cost. Tap, click or press Enter to keep the breakdown open. Escape or a tap outside closes it. Long breakdowns scroll inside the window. Short hover previews let you click the gear or enhancement level beneath them. **MKT** uses its regional market listing, **ENH** is an enhancement estimate, **RFM** includes reform materials, **SET** uses a custom quote and **REF** marks a dated EU reference for an unlisted item. A build override of zero is valid. Use **Material prices** to update shared regional ingredient prices. The **All** filter includes earlier stages and stack materials.

The [valuation](../src/features/gear/railSilver.ts) groups gear by slot and nests lightstones under the corresponding artifact. Life builds count shared pieces once and include equipment from all populated skills. The allocation percentages use equipment alone. Select **Total Value** to see crystal presets and [lightstones planned for empty artifact slots](../src/features/gear/plannedStones.ts) separately. Both count toward the total. Planned stones add no stats or set bonuses until the artifact is equipped. Consumable sessions are excluded. Gear without a listing or a supported estimate contributes zero. Missing market or material prices are identified so a partial sum can be recognized.

In the public EU builder on 30 December 2026, Amplified The Wild: Edania cost 5.53 B. With Marsh’s Artifact in the first slot and the second empty, equipped stones contributed 2.38 B and +14 Edania AP. Adding a second Marsh’s Artifact moved the remaining 3.15 B into Artifacts and raised the bonus to +36. Total Value stayed at 5.53 B. The [regression checks](../tests/gear-planned-stones.test.mjs) also cover 8.68 B across Gathering and Cooking with four planned stones and two equipped, then two planned and four equipped.

| Equipment                | Starting quote                                             |
| ------------------------ | ---------------------------------------------------------- |
| Sovereign                | Twice the lowest regional PEN Blackstar price for that hand|
| Edana                    | TET Labreska, Fallen God, Dahn or Ator armor for that slot |
| PEN through OCT Kharazad | TET Deboreka accessory                                     |
| NOV or DEC Kharazad      | Cheaper complete route through TET or PEN Deboreka         |
| Ekleta                   | NOV Kharazad gives Base Ekleta. DEC Kharazad gives TET Ekleta. Compare both routes from TET and PEN Deboreka for TET or higher |

The [Sovereign checks](sources/gear-sovereign-checks.json) cover every class in the EU, NA and KR guest builders. The 285 base estimates were identical within each region and weapon type, even where individual Blackstar prices differed. They matched twice the lowest displayed price in each group. This is an inferred estimate. The Silver tooltip names the listing used. The purchase price of a directly equipped Blackstar still uses its own listing. Agent’s Wraith Scythe has 42 additional checks across all EU and NA levels, plus 24 tests of stack and repair costs at +12. See the [regression tests](../tests/gear-sovereign.test.mjs).

**Material prices** uses the guest builder’s 19 fields and four groups. The [Valks’ Cry](https://bdocodex.com/us/item/17643/) and [Clear Blackstar Crystal](https://bdocodex.com/us/item/44405/) amounts are editable planner references. Public Silver estimates stayed unchanged across tested builds when these amounts or Dim Origin changed. The separate stack calculator can use Dim Origin. To edit additional materials and recipes, open **All materials**. Reset affects the 19 planner fields in the default view and all 40 in the expanded view. Undo restores the previous overrides while keeping any new entries.

The [material price checks](sources/gear-material-checks.json) cover nine items on an EU Agent. All 225 displayed values matched across the baseline and 24 price edits. All 408 Kharazad and Ekleta quotes also matched at six different Cron Stone prices. The [tests](../tests/gear-materials.test.mjs) keep the original readings and verify that a DEC Kharazad exchange cannot buy an Ekleta grade below TET.

The [market comparison](../src/features/gear/marketEnhancement.ts) considers buying a lower grade and enhancing from there. It compares each complete route against the next listed grade and prefers a direct purchase on ties. A grouped listing such as +8 through +10 covers entry at +8. The calculator prices the extra taps to reach +9 or +10. For ordinary accessories it includes another copy of the previous grade after a destructive failure and compares raw and protected attempts. Hover a row to see the starting grade, stack choices, missing costs and any listed alternative.

The [enhancement estimator](../src/features/gear/railEnhancement.ts) uses the [stack planner](../src/features/enhance/stack.ts) to price every attainable starting stack through 350. For Silver, it first compares zero, the exchange grades and every ten stacks above the last exchange. A sample uses the price of reaching at least that many stacks and the chance at the sampled grade. It then compares actual attainable stacks within ten of either of the two cheapest samples. Fixed-rate steps use no stacks. [Compare Silver](gear-analysis.md) and [Screenshot it](gear-screenshot.md) use the same estimates. The separate shopping list reports direct quotes and purchases.

This two-stage search is inferred from [1,178 guest price readings](sources/gear-stack-checks.json) across 227 price settings, including repeated controls. All matched at the displayed precision. With the recorded EU Warrior inputs and Memory Fragments at 2,720,000, changing the Primordial Black Stone price from 37,839,400 to 37,839,500 moved the estimate for PEN Edana – Heavensmite from 128.39 B to 128.44 B. The inferred final stack changed from 156 to 140. This search reproduces the observed jumps and can skip a cheaper stack outside both ranges. Treat the result as a replacement estimate.

The public EU builder still displays values for older Godr-Ayed weapons and seven Silver Embroidered outfits absent from the EU market list. A **REF** figure records that December 2026 observation. Reference values never enter another region, purchase-only quotes or market API requests. A custom item price takes priority. An absent quote stays missing.

The estimate charges materials on paid attempts before the guaranteed tap and repairs on paid failures. Unprotected attempts keep a constant starting stack in this calculation. Protected failures can increase the stack. The [hands-on simulator](enhance.md) tracks failstack gains. Edana uses its own observed Silver rates. A missing Edana, Dawn, Flawless or Flawless Chaotic Black Stone cost is excluded unless the material or a supported ingredient has an explicit override. The item breakdown labels these exclusions.

## Caps

Select Nodewar or Siege and a tier. Changing war type selects Tier 1. The count compares each row's current value against its requirement. The extra AP against adventurers detail is already included in both AP values. The [four presets](../src/features/gear/railCaps.ts) leave the separate Node War planning scenarios unchanged.

| Mode           | AP and AAP | Evasion |  DR | DR rate | Accuracy |     HP | Rows |
| -------------- | ---------: | ------: | --: | ------: | -------: | -----: | ---: |
| Nodewar Tier 1 |        395 |     738 | 335 |     20% |      650 |  6,500 |   20 |
| Nodewar Tier 2 |        680 |     908 | 530 |     30% |      820 | 11,000 |   11 |
| Siege Tier 1   |        560 |     768 | 410 |     20% |      680 |      — |   10 |
| Siege Tier 2   |        680 |     908 | 530 |     30% |      820 |      — |   10 |

## Verification and limits

Public readings on 29–30 December 2026 used the [anonymous Gear Builder](https://garmoth.com/character/default). The [public simulator](https://garmoth.com/enhancing-simulator) supplied additional stage, material and Cron observations.

- The [source checks](sources/gear-stat-sources.json) cover 3,222 contributions across 292 stat hovers and 52 set-bonus rows across 25 families. The [tests](../tests/gear-stat-sources.test.mjs) compare labels, order, counts, rarity and formatted values. The local hover also shows the relevant guild skill and mastery icons for generic rank labels.
- The [Caps checks](sources/gear-war-checks.json) cover 336 tables. Both tiers of each war type were checked on a level 60 Warrior with an empty slot and each of the 25 combat artifacts, then on all 58 class and specialization combinations at level 75 with eligible class passives enabled. Each check includes the cap count, stat names, units, thresholds and displayed values.
- The [socket checks](sources/gear-socket-checks.json) and [tests](../tests/gear-sockets.test.mjs) cover 128 Arena of Solare edits and 150 Sovereign edits. They compare the available choices, effects, occupied positions and Stats. Defensive reforge stones contribute to hidden damage reduction or evasion. Three 0.6% recovery stones showed 1.79% in the public Stats tab and 1.7999999999999998% in Caps. Both tabs here show the sum as 1.8%. The original readings are retained in the checks.
- The [equipment checks](sources/gear-stage-results.json) pair each grade with the full ordered Stats panel, including 7,167 individual grade observations and 2,100 Caphras cases across 35 items. The same file records 5,481 enhancement and 540 Caphras hover comparisons.
- The [combat set checks](sources/gear-set-checks.json) cover 318 selections across 175 items. They check all 51 thresholds for 25 set families, including changing variants, reaching multiple thresholds at once and unequipping in reverse order. The guest picker excludes the base Grunil Helmet from the Grunil set and counts the Ultimate Grunil Helmet.
- The [level checks](sources/gear-level-checks.json) cover all 2,400 combinations of 32 classes and levels 1 through 75. Each check records the class emblem, HP, resource, weight, hidden AP, accuracy, stamina, PvP melee and magic damage reduction, and evasion. Matching progressions share tables. The displayed zero contributions to weight for Hashashin, Corsair, Woosa and Maegu, the missing class resource on Woosa and Maegu, and the HP change at level 68 follow those readings.
- The [endgame comparison](../tests/gear-rail-sequence.test.mjs) follows 13 states of a single Warrior, from a blank level 60 through journals, passives, fitness, channel bonuses, equipment, artifacts and lightstones. The equipped level 62 build has 335 AP, 332 AAP, 449 DP and 782 gear score. The four inventory slots are itemized by Bartali chapter. Jump Height in meters stays separate from the Up bonus, even when both are pinned.
- The [level 75 example](examples/Sovereign-and-Edana.json) matched all 189 headings, labels and values in Stats. At the [recorded EU inputs](sources/gear-stack-checks.json), the Silver total was 1.49 T. Weapons cost 637.08 B, armor 842.99 B, equipped artifact stones 2.38 B and planned stones 3.15 B. The live regional feed subsequently gave 19.3 B and 25.3 B for the relevant PEN Blackstar weapons, up from 19.1 B and 24.9 B. Two copies of each account for the full 1.2 B increase.
- The [Stats checks](sources/gear-rail-checks.json) also record all 83 amplified combat sets and 82 original Lifeskill sets on that Warrior. The [passive checks](sources/gear-passives-checks.json) cover every available class and style at level 75. Each fingerprint covers a complete ordered list of labels, values and units, or a list of passive artwork keys, names and ranks. The eight mastery tables matched 503 displayed rows.
- [Replacement checks](../tests/gear-replacement.test.mjs) compare 422 combat and 236 Lifeskill observations with the [recorded guest readings](sources/gear-silver-checks.json), plus 564 EU reference cases. The checks include grouped market grades, changes to Cron prices and the 79 accessory protection profiles. A grade is a separate observation. These are sample cases, not a price feed.
- At matching sample inputs, NOV Sovereign Greatsword displayed 961.19 B on both sites. The [endgame comparisons](../tests/gear-rail-silver.test.mjs) check all recorded Edana, Sovereign, Kharazad and Ekleta grades to the hundredth of a billion. Market prices vary by region and time. The public source’s internal pricing code is unavailable.

Run the scoped checks from the project root.

```sh
export PATH="$PWD/.runtime/bin:$PATH"
node --test tests/gear-rail*.test.mjs tests/gear-replacement.test.mjs
```
