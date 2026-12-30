# Gear analysis

Open the [gear planner](gear.md) and choose an analysis page in the sidebar. The paths below start at `/character/default/`.

## Compare two builds

**Linked** means both wheels edit your saved library. Each side selects a build independently. Selecting the same build on both sides shows the same changes in both wheels. Use **Unlinked** to experiment on the right without modifying your saved builds. Choose a different save, a blank build, an example or a shared build for the right side. **Compare a shared build** accepts a ChronicallyCronline share key or a link with `?share=`. The planner requests the key from the app’s share service and validates a complete build before displaying it.

When you unlink, the [comparison workspace](../src/features/gear/ComparisonWorkspace.tsx) takes a snapshot of the library, then keeps temporary edits separately for each right-hand build. Switching between comparison pages preserves these drafts. **Revert comparison** resets the selected draft. **Save as copy** keeps a separate build. Relinking discards the drafts and returns to the saved library. Examples and imported comparisons open as temporary copies. Save any edits you want to keep before relinking, closing or reloading the planner.

The wheels support both combat and Lifeskill gear. Use **Comparison options** to show the selectors and the additional analysis controls.

- **Compare Stats** at `compare/stats` starts with different stat totals. A weapon can have a half point of AP even when both displayed totals are integers. The difference preserves the fraction. **Sources** compares the detailed Stats panel for both builds. Expand any row to trace each value to its equipment, buffs, skills and character effects. Search by an item name to see which totals it affects. Mixed Lifeskill and combat comparisons include stats unique to either side. **Equipment** lists slot and effect changes. Type a stat or item name, select **Differences only**, or exclude enabled buffs. The toggle affects this comparison only. **Compare an example** fills the right side from a template when the left side is blank.
- **Compare Silver** at `compare/silver` shows market links, prices by slot, known subtotals by category, stone counts and separate hourly consumable costs by group. Only enabled consumables contribute. A duration override changes the hourly rate. Price changes use the right cost minus the left. Hover a quote to see its source and full value. Equipment uses the [Silver estimate](gear-rail.md#silver), including exchange routes and the option to enhance from an earlier market stage. A saved item override takes precedence. A deliberate zero counts as priced. An empty slot contributes zero. A missing quote on equipped gear leaves the full difference unknown.
- **Compare PvE Damage** at `compare/pve-damage` compares both builds against the same zone. Set the DR debuff from the selector or use build add-ons. A positive additional debuff lowers target DR. Each side has its own critical chance, back attack share and additional AP. From two blank level 60 Warriors, choose **Try +1,000 vs +1,050 AP**. The example changes only additional AP. **Reset damage inputs** restores the starting rates and debuffs without changing the saved target or either build. With 100% critical, 0% back and the default −20 DR add-on, the Dehkia Aakman row shows a 27.9% gain on the right.
- **Compare PvP Damage** at `compare/pvp-damage` treats the left build as the attacker and the right as the defender. Change the skill, hit count, PvP coefficient, special attack, defensive stats and Super Armor to test a scenario. Edited combat inputs override the corresponding build stats until **Reset to build stats**. The result is estimated HP for the selected skill.

Both damage pages retain **Attack index** for comparing two attacking builds against one target. Switching tabs keeps the current damage inputs. The index subtracts flat DR after the AP limit, then multiplies by expected hit, critical, back attack, class and reduction factors. Bonuses already included in the active [build calculation](../src/features/gear/build.ts) enter once. This index also drives the optimizer’s attack objective. It has no DPS units.

## Monster zone AP caps

At `pve/caps`, switch the weapon column or enter additional AP without modifying the gear. Star favorite areas, search by name or region, select a readiness category and sort by cap, initial AP, sheet recommendation, gap or name. **Meet recommendations** requires a published AP and DP recommendation, sufficient sheet stats and the listed level when known. Readiness colors use the separate total AP bands. Below the initial threshold is **AP too low**. From the initial threshold through the softcap, including both endpoints, the status is **Doable**. Above the softcap the status is **Achieved**. For example, Protty Cave is Doable from 235 through 280 AP.

Select a zone to load its species, cap and overflow percentage. Change the cap to zero for an uncapped custom target. **Compare with this target** opens the PvE calculator. Direct links such as `pve/caps?zone=Event%20Horizon` preview a different target until you save or edit it. Changing a favorite during the preview leaves the saved target in place. **Exit preview** restores the previous scenario. PvE and PvP assumptions use separate `gear.target.pve` and `gear.target.pvp` records outside shared builds.

[Community AP bands](../src/features/gear/comparisonZones.ts) cover 105 zones and boss encounters. The [merged area list](../src/features/gear/combat.ts) retains 18 additional guide entries without a community band. Where both sources have a cap, the [grind tracker](../src/features/grind/catalog.ts) supplies the publisher’s cap and dated source. The UI distinguishes the publisher’s sheet recommendations, reported total caps and community estimates. An absent band leaves the damage change blank. The three regional Dark Energy Floodlands entries share the tracker’s general sheet recommendation.

## Upgrade path and brackets

- At `upgrade-path` choose Awakening, Succession or Both. Pick one of nine goals from Jordine at 350 AP and 427 DP through Aal at 420 AP and 505 DP, select a published zone recommendation or enter custom targets. Both uses the lower displayed AP for progress. Fractional weapon AP remains visible in each row.
- A blank wheel starts with a preview of the Hyperboost route. Eligible reward steps show zero silver. Check your eligibility or disable **Fill empty slots with starter gear**. The build remains unchanged until you apply a step or save the projection. Lifeskill builds have no combat route. Use Succession for Shai.
- The [guided route](../src/features/gear/progression.ts) follows [the observed equipment sequence](../src/features/gear/catalog/progression.json) for each milestone. At average cost it compares the spend for each useful gain against the remaining AP and DP gaps. Required intermediate stages are included even when they grant no immediate points. Both splits the attack weight between the two weapon columns. Redundant final changes are deferred to the next milestone if the character still meets the current goal.
- Milestones describe equipment sets. The total can fall short when the build lacks other bonuses. **Continue to the full AP and DP target** extends the route if possible. Direct links accept a milestone such as `upgrade-path?bracket=aal` or custom targets such as `upgrade-path?ap=350&dp=427`.
- [Custom targets](../src/features/gear/comparisonUpgrade.ts) search higher eligible stages to minimize the remaining shortfall and then the number of upgrades. **Allow equipment replacements** permits a change of family. The planner skips customized items during automatic replacements. The family reward suggestions leave journals unchanged. This search can miss a cheaper combination.
- **Average cost** compares enhancement, exchange and purchase routes. Set resale to 84.5% with Value Pack, 65% standard, or keep the old equipment. Hover a price to inspect the method and missing inputs. **One attempt** uses the [simulator’s materials](../src/features/gear/materialCosts.ts) with optional Cron protection. **Purchase price** shows an outright purchase quote where available. A dash means no complete price. **Apply through** includes earlier rows. **Save projected build** creates a new save. Enhancing an item clears its manual price and Caphras level.
- At `brackets` compare your current and goal AP, percentage DR or flat DR. **Show current bracket** jumps to your row. Select a range to use its lower endpoint as your goal. The AP table totals the upper endpoint plus its AP bonus. Monster-only AP stays separate. Moving from 260 to 270 AP adds 10 sheet AP and 54 bonus AP. The [published guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=456) stops at 450 AP. The public comparison’s 451–500 extension is marked with asterisks and applies only to this worksheet.

The [route checks](../tests/gear-progression.test.mjs) cover 6,926 steps across 50 Warrior builds with varying journal bonuses. The [observation register](sources/gear-progression-checks.json) records fingerprints of the ordered equipment, projected stats and milestones. Prices and the order of independent steps can change with regional quotes.

## Gear optimizer

At `gear-optimizer` choose a monster zone or PvP defender and an objective. **Complete preset** can start on a blank build with unlocked crystals and enabled consumable groups. Equip artifacts for lightstone sets and compatible weapons for reforges. Select the categories to search or keep occupied slots. Review every proposed change, estimate additions after reusing matching stones, and export a preset, apply it or save a separate copy. A changed build, target or setting invalidates the search.

**Keep sheet AP, total AP and DP** protects all three starting values in either search. Total AP includes the active weapon’s sheet AP, bracket and All AP bonuses before species adjustments and monster caps. For example, a JIN Dawn Crystal of Damage Reduction trades 60 All AP for 27 hidden DR and 150 HP. Its sheet AP and DP stay unchanged, but the guard rejects the loss of total AP.

The [preset search](../src/features/gear/optimizeLoadout.ts) evaluates up to two passes of legal swaps and selected set combinations. Separate life artifacts, dormant Flora stones, locked sockets and conflicting occupied buff groups are protected. The search starts with one consumable suggestion per family. Raise the limit to test combinations of up to eight. Existing manual selections can exceed the automatic search limit. **Individual changes** evaluates [one edit at a time](../src/features/gear/optimizer.ts), including equipment at a chosen stage, enhancement, Caphras, cups and artifacts. Neither search ranks by silver, stock or ownership. The [public optimizer](https://garmoth.com/character/default/gear-optimizer) requires a subscription. These searches are local implementations whose results have no verified equivalence to that service.

## Calculation evidence and limits

The signed-out public [upgrade path](https://garmoth.com/character/default/upgrade-path), [brackets](https://garmoth.com/character/default/brackets), [stats](https://garmoth.com/character/default/compare/stats), [silver](https://garmoth.com/character/default/compare/silver), [AP caps](https://garmoth.com/character/default/pve/caps), [PvE](https://garmoth.com/character/default/compare/pve-damage) and [PvP](https://garmoth.com/character/default/compare/pvp-damage) pages informed these controls and examples. Public display readings were checked on 29 and 30 December 2026. The damage estimates describe those observations. Actual game results can vary with class, skill, target mechanics, buff uptime and other unobserved values.

### PvE observations

The Monster Zone AP Caps table uses the same whole weapon contributions as Stats. Compare PvE Damage keeps the attacking weapon’s half point while rounding down the sub-weapon. The sheet selects the bracket for both screens. For example, with DUO Sovereign Longsword, NOV Sovereign Greatsword, Roaring Magical Shield and the equipment in the [weapon tests](../tests/gear-duel.test.mjs), the caps table reads 818 / 943 and the damage comparison reads 818.5 / 943.5.

The blank Warrior had 53 total monster AP. The [zone fixtures](../tests/gear-analysis-zones.test.mjs) cover 105 rows at each of four settings, including the low-AP warnings. Each set uses 100% critical, 0% back attacks and the −20 DR add-on.

| Extra AP left | Extra AP right | Additional DR debuff |
| ------------: | -------------: | -------------------: |
|         1,000 |          1,050 |                    0 |
|         2,400 |          2,450 |                    0 |
|           200 |            300 |                  −20 |
|           400 |            700 |                  +20 |

The [geared comparisons](sources/gear-pve-checks.json) cover 1,260 further results with Ranger and Striker. A Ranger with +10% All Special Attack Extra Damage and +2% Critical Hit Damage shows 12% critical and 10% back attack damage. The paired calculator uses each entered critical chance as a final percentage, even with a fully trained Striker’s +25% passive. The separate Attack Index starts with the entered chance before bonuses.

For a zone with a public band, the comparison adjusts species AP by −2 and applies the overflow rate above the cap. It subtracts the initial threshold and any additional target DR, then adds the chosen debuff. The lower bound is the integer part of 2% of the initial threshold. The expected damage factors apply to that result. Percentage change is `100 × (right / left − 1)`. The calculator shows a low-AP warning below the initial threshold and leaves an undefined percentage blank. This adjustment is specific to the paired PvE calculator.

### PvP observations

The [Warrior fixtures](../tests/gear-analysis.test.mjs) cover a blank build with 421 accuracy, 307 evasion, 37 DR and 1,372 HP. On opening, the public example uses 800 accuracy, 400 evasion, 15% critical damage, 100% critical chance, 4,000 HP and 37 DR. The 10,500% Awakening skill with three hits, a 30% PvP coefficient and Down Attack gives 164.26 estimated damage. **Reset to build stats** uses the equipped character instead. For this Warrior the hit rate becomes 95.5% and damage becomes 76.25. Clear a stat to restore the equipment value or clear a skill field to restore its default. Melee and Magic keep separate evasion and DR overrides. **Defensive modifiers** adds an optional DR rate override and Super Armor. The displayed skill total has a one HP minimum. A base Sovereign Longsword gave 212.5 PvP AP and 71 PvP AAP. With 800 accuracy against 400 evasion and no combat modifier, the displayed estimates were 603.47, 544.35, 89.59 and 38.59 HP at 37, 50, 150 and 175 DR respectively.

The [duel model](../src/features/gear/combat.ts) uses `67 + (accuracy − evasion) / 4` plus rate bonuses, clamped to 10–100%. For a hit rate `h` between 0 and 1 and net damage `d`, the expected value is `d × h + max(0.05 × attack, d × h) × (1 − h)`. Succession and Awakening use a 30% contribution from the other displayed weapon. Absolute uses main-hand AP. After a two-point adjustment, net AP has a floor of 5% of attack. The [PvP readings](sources/gear-pvp-checks.json) cover every one of the 58 selectable class and style combinations against each of the three defender roles. The [checks](../tests/gear-duel.test.mjs) reproduce the four readings per matchup, another eleven equipped examples and all 33 Sovereign Greatsword grades and variants. In the high-multiplier example with a TRI Sovereign Longsword, the comparison gave 1,360,659 damage for the neutral matchup and 1,436,852.25 for the favored matchup. The fitted scales are about 0.048123 and 0.050818 respectively, a 5.6% increase.

The public calculator credits matching typed AP and counts all typed accuracy artifacts once. Ranged attackers test Melee defense. Both Agent styles appear as Pulverizer in that calculator. The optimizer’s general attack index uses the [published class groups](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=225) and its separate 5% class bonus. Garmoth credits the calculator formulas to @gpw. These are estimates based on displayed examples.

### Artwork

Black Desert artwork belongs to Pearl Abyss. The [zone directory](../public/gear/zones/) contains 92 distinct WebP drop icons and five species emblems. Public drop image URLs used `https://assets.garmoth.com/img/new_icon/03_etc/04_dropitem/{stem}.webp` with the numeric stem padded to eight digits. The local filenames preserve the original `_d` and `_2` variants. The species emblems used `https://assets.garmoth.com/icons/mob-types/{species}.png`. The ten C8/C9/C10 encounters had no public drop image and use their species emblem. Equipment uses the shared class and variant artwork mapping independently of market price IDs.

## Focused checks

Run these commands from the repository root.

```sh
export PATH="$PWD/.runtime/bin:$PATH"
node --test tests/gear-duel.test.mjs tests/gear-analysis*.test.mjs tests/gear-optimizer.test.mjs tests/gear-upgrades.test.mjs tests/gear-progression.test.mjs
```

The [route checks](../tests/gear-analysis-render.test.mjs) use React’s server renderer with the real planner and a memory router. They cover direct zone previews, comparison controls, default values, gear illustrations and regional price overrides. The [zone checks](../tests/gear-analysis-zones.test.mjs) validate every local zone asset and all 420 sampled PvE results. The [model checks](../tests/gear-analysis.test.mjs) validate class-specific artwork and loadouts for all 32 classes on the first dual-weapon route and in equipment suggestions for a blank build.
